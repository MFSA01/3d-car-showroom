import * as React from 'react'
import {
  Plane,
  Vector3,
  Quaternion,
  Matrix4,
  Vector4,
  PerspectiveCamera,
  WebGLRenderTarget,
  DepthTexture,
  DepthFormat,
  UnsignedShortType,
  LinearFilter,
  HalfFloatType,
} from 'three'
import { extend, useThree, useFrame } from '@react-three/fiber'
import { BlurPass } from '@react-three/drei/materials/BlurPass.js'
import { MeshReflectorMaterial as MeshReflectorMaterialImpl } from '@react-three/drei/materials/MeshReflectorMaterial.js'
import { isScrollActive } from '../../showroom/scrollState'

extend({ MeshReflectorMaterialImpl })

/* Penanda diagnostik ?diag=1: kapan pantulan terakhir dirender ulang. */
const DIAG = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('diag')

/* Ambang "kamera dianggap diam" saat reflektor dibekukan: ~1.6 cm atau
 * ~0.3°. Di bawah itu pantulan tidak di-render ulang (biaya steady-state
 * nol), hanya disegarkan berkala lewat refreshMs agar tetap akurat. */
const MOVE_EPS2 = 0.000256
const ROT_EPS = 0.0052

/* Objek kerja tiga.js satu komponen. Semua mutasi terjadi di fungsi modul
 * di bawah, bukan di badan komponen (pola imperatif three.js). */
function createReflectorState() {
  return {
    reflectorPlane: new Plane(),
    normal: new Vector3(),
    reflectorWorldPosition: new Vector3(),
    cameraWorldPosition: new Vector3(),
    rotationMatrix: new Matrix4(),
    lookAtPosition: new Vector3(0, 0, -1),
    clipPlane: new Vector4(),
    view: new Vector3(),
    target: new Vector3(),
    q: new Vector4(),
    textureMatrix: new Matrix4(),
    virtualCamera: new PerspectiveCamera(),
    // Pelacak gerak kamera untuk mode beku.
    camPos: new Vector3(),
    camQuat: new Quaternion(),
    lastPos: new Vector3(1e9, 1e9, 1e9),
    lastQuat: new Quaternion(),
    hasRendered: false,
    lastRender: -Infinity,
  }
}

/* Salin matriks pantulan (kamera virtual + texture matrix + proyeksi
 * miring) — matematika sama seperti Reflector.js dari three.js. */
function updateVirtualCamera(rs, camera, parent, reflectorOffset) {
  rs.reflectorWorldPosition.setFromMatrixPosition(parent.matrixWorld)
  rs.cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld)
  rs.rotationMatrix.extractRotation(parent.matrixWorld)
  rs.normal.set(0, 0, 1)
  rs.normal.applyMatrix4(rs.rotationMatrix)
  rs.reflectorWorldPosition.addScaledVector(rs.normal, reflectorOffset)
  rs.view.subVectors(rs.reflectorWorldPosition, rs.cameraWorldPosition)
  // Hindari merender saat reflector membelakangi kamera.
  if (rs.view.dot(rs.normal) > 0) return false
  rs.view.reflect(rs.normal).negate()
  rs.view.add(rs.reflectorWorldPosition)
  rs.rotationMatrix.extractRotation(camera.matrixWorld)
  rs.lookAtPosition.set(0, 0, -1)
  rs.lookAtPosition.applyMatrix4(rs.rotationMatrix)
  rs.lookAtPosition.add(rs.cameraWorldPosition)
  rs.target.subVectors(rs.reflectorWorldPosition, rs.lookAtPosition)
  rs.target.reflect(rs.normal).negate()
  rs.target.add(rs.reflectorWorldPosition)
  rs.virtualCamera.position.copy(rs.view)
  rs.virtualCamera.up.set(0, 1, 0)
  rs.virtualCamera.up.applyMatrix4(rs.rotationMatrix)
  rs.virtualCamera.up.reflect(rs.normal)
  rs.virtualCamera.lookAt(rs.target)
  rs.virtualCamera.far = camera.far
  rs.virtualCamera.updateMatrixWorld()
  rs.virtualCamera.projectionMatrix.copy(camera.projectionMatrix)
  rs.textureMatrix.set(0.5, 0.0, 0.0, 0.5, 0.0, 0.5, 0.0, 0.5, 0.0, 0.0, 0.5, 0.5, 0.0, 0.0, 0.0, 1.0)
  rs.textureMatrix.multiply(rs.virtualCamera.projectionMatrix)
  rs.textureMatrix.multiply(rs.virtualCamera.matrixWorldInverse)
  rs.textureMatrix.multiply(parent.matrixWorld)
  rs.reflectorPlane.setFromNormalAndCoplanarPoint(rs.normal, rs.reflectorWorldPosition)
  rs.reflectorPlane.applyMatrix4(rs.virtualCamera.matrixWorldInverse)
  rs.clipPlane.set(rs.reflectorPlane.normal.x, rs.reflectorPlane.normal.y, rs.reflectorPlane.normal.z, rs.reflectorPlane.constant)
  const projectionMatrix = rs.virtualCamera.projectionMatrix
  rs.q.x = (Math.sign(rs.clipPlane.x) + projectionMatrix.elements[8]) / projectionMatrix.elements[0]
  rs.q.y = (Math.sign(rs.clipPlane.y) + projectionMatrix.elements[9]) / projectionMatrix.elements[5]
  rs.q.z = -1.0
  rs.q.w = (1.0 + projectionMatrix.elements[10]) / projectionMatrix.elements[14]
  rs.clipPlane.multiplyScalar(2.0 / rs.clipPlane.dot(rs.q))
  projectionMatrix.elements[2] = rs.clipPlane.x
  projectionMatrix.elements[6] = rs.clipPlane.y
  projectionMatrix.elements[10] = rs.clipPlane.z + 1.0
  projectionMatrix.elements[14] = rs.clipPlane.w
  return true
}

/* Kamera bergerak signifikan sejak render pantulan terakhir? Sekalian
 * mencatat posisi/rotasi baru bila iya. */
function shouldRenderFrozen(rs, camera, refreshMs) {
  camera.getWorldPosition(rs.camPos)
  camera.getWorldQuaternion(rs.camQuat)
  const now = performance.now()
  const moved =
    rs.camPos.distanceToSquared(rs.lastPos) > MOVE_EPS2 ||
    rs.camQuat.angleTo(rs.lastQuat) > ROT_EPS
  if (rs.hasRendered && !moved && now - rs.lastRender < refreshMs) return false
  rs.lastPos.copy(rs.camPos)
  rs.lastQuat.copy(rs.camQuat)
  rs.lastRender = now
  rs.hasRendered = true
  return true
}

/* Render seluruh scene dari kamera virtual ke FBO pantulan (dan blur bila
 * aktif). Inilah pass berat yang tidak boleh berjalan tiap frame. */
function renderReflection(rs, gl, scene, parent, camera, reflectorOffset, fbo1, fbo2, blurpass, hasBlur) {
  parent.visible = false
  const currentXrEnabled = gl.xr.enabled
  const currentShadowAutoUpdate = gl.shadowMap.autoUpdate
  const facingAway = !updateVirtualCamera(rs, camera, parent, reflectorOffset)
  if (facingAway) {
    parent.visible = true
    return
  }
  gl.xr.enabled = false
  gl.shadowMap.autoUpdate = false
  gl.setRenderTarget(fbo1)
  gl.state.buffers.depth.setMask(true)
  if (!gl.autoClear) gl.clear()
  gl.render(scene, rs.virtualCamera)
  if (hasBlur) blurpass.render(gl, fbo1, fbo2)
  gl.xr.enabled = currentXrEnabled
  gl.shadowMap.autoUpdate = currentShadowAutoUpdate
  parent.visible = true
  gl.setRenderTarget(null)
}

/**
 * Salinan MeshReflectorMaterial dari drei dengan satu tambahan: prop
 * `frozen`. Saat aktif, render pantulan hanya berjalan bila kamera
 * benar-benar berpindah (atau tiap refreshMs sebagai penyegaran), bukan
 * dua kali per frame selamanya. Tampilan identik dengan mode biasa karena
 * kelas materi dan BlurPass diimpor dari paket drei sendiri.
 */
export default function FrozenReflectorMaterial({
  frozen = false,
  refreshMs = 2000,
  mixBlur = 0,
  mixStrength = 1,
  resolution = 256,
  blur = [0, 0],
  minDepthThreshold = 0.9,
  maxDepthThreshold = 1,
  depthScale = 0,
  depthToBlurRatioBias = 0.25,
  mirror = 0,
  distortion = 1,
  mixContrast = 1,
  distortionMap,
  reflectorOffset = 0,
  ...props
}) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)

  blur = Array.isArray(blur) ? blur : [blur, blur]
  const hasBlur = blur[0] + blur[1] > 0
  const blurX = blur[0]
  const blurY = blur[1]

  const materialRef = React.useRef(null)
  const rs = React.useState(createReflectorState)[0]

  const [fbo1, fbo2, blurpass, reflectorProps] = React.useMemo(() => {
    const parameters = { minFilter: LinearFilter, magFilter: LinearFilter, type: HalfFloatType }
    const fbo1 = new WebGLRenderTarget(resolution, resolution, parameters)
    fbo1.depthBuffer = true
    fbo1.depthTexture = new DepthTexture(resolution, resolution)
    fbo1.depthTexture.format = DepthFormat
    fbo1.depthTexture.type = UnsignedShortType
    const fbo2 = new WebGLRenderTarget(resolution, resolution, parameters)
    const blurpass = new BlurPass({
      gl,
      resolution,
      width: blurX,
      height: blurY,
      minDepthThreshold,
      maxDepthThreshold,
      depthScale,
      depthToBlurRatioBias,
    })
    const reflectorProps = {
      mirror,
      textureMatrix: rs.textureMatrix,
      mixBlur,
      tDiffuse: fbo1.texture,
      tDepth: fbo1.depthTexture,
      tDiffuseBlur: fbo2.texture,
      hasBlur,
      mixStrength,
      minDepthThreshold,
      maxDepthThreshold,
      depthScale,
      depthToBlurRatioBias,
      distortion,
      distortionMap,
      mixContrast,
      'defines-USE_BLUR': hasBlur ? '' : undefined,
      'defines-USE_DEPTH': depthScale > 0 ? '' : undefined,
      'defines-USE_DISTORTION': distortionMap ? '' : undefined,
    }
    return [fbo1, fbo2, blurpass, reflectorProps]
  }, [gl, blurX, blurY, rs.textureMatrix, resolution, mirror, hasBlur, mixBlur, mixStrength, minDepthThreshold, maxDepthThreshold, depthScale, depthToBlurRatioBias, distortion, distortionMap, mixContrast])

  React.useEffect(() => () => {
    fbo1.dispose()
    fbo2.dispose()
    blurpass.dispose?.()
  }, [fbo1, fbo2, blurpass])

  useFrame(() => {
    const mesh = materialRef.current
    const parent = mesh?.parent || mesh?.__r3f?.parent?.object
    if (!parent) return
    if (frozen) {
      // Saat pengguna menggulir, kamera bergerak tiap frame — pantulan
      // dibiarkan beku dulu. Pass ini merender seluruh scene lagi dan
      // selama gerakan cepat selisihnya tidak terlihat; sesudah berhenti
      // pemeriksaan gerak di shouldRenderFrozen langsung menyegarkannya.
      if (isScrollActive()) return
      if (!shouldRenderFrozen(rs, camera, refreshMs)) return
    }
    renderReflection(rs, gl, scene, parent, camera, reflectorOffset, fbo1, fbo2, blurpass, hasBlur)
    if (DIAG && frozen) document.documentElement.dataset.reflectAt = String(Math.round(performance.now() % 1e7))
  })

  return (
    <meshReflectorMaterialImpl
      attach="material"
      key={`key${reflectorProps['defines-USE_BLUR']}${reflectorProps['defines-USE_DEPTH']}${reflectorProps['defines-USE_DISTORTION']}`}
      ref={materialRef}
      {...reflectorProps}
      {...props}
    />
  )
}
