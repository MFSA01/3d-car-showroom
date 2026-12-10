import {
  AdditiveBlending,
  Box3,
  CanvasTexture,
  Color,
  DoubleSide,
  LinearFilter,
  MeshBasicMaterial,
  OrthographicCamera,
  SRGBColorSpace,
  Vector3,
  WebGLRenderTarget,
} from 'three'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { easing } from 'maath'
import { useGarageStore } from '../../store/useGarageStore'

const ON_INTENSITY = 0.85
const ON_OPACITY = 1
const FADE = 0.35
const FLOOR_Y = 0.014

/* Siluet diambil dari geometri mobil yang sedang tampil, bukan aset tambahan. */
const MASK_LAYER = 7
/* Bidang glow di layer terpisah agar tidak ikut kamera refleksi lantai. */
const GLOW_LAYER = 3
const LONG_SIDE = 960 // resolusi tekstur glow (sisi terpanjang)
const MAX_MASK_SIDE = 480 // resolusi render target siluet
const LOW_CUT = 2.6 // meter: proyeksi seluruh bodi (termasuk spion, wing, bumper)

/** Fallback lembut bila siluet belum siap (mis. saat model masih dimuat). */
function makeGlowTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  g.addColorStop(0.7, 'rgba(255,255,255,0.16)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const texture = new CanvasTexture(canvas)
  // Sama seperti glow kontur: mipmap membuat gradiennya merata ke seluruh
  // bidang dan memunculkan kotak samar.
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

function blurLayer(mask, width, height, blur) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = true
  ctx.filter = `blur(${blur}px)`
  ctx.drawImage(mask, 0, 0, width, height)
  ctx.filter = 'none'
  return canvas
}

function punchInterior(canvas, mask) {
  const ctx = canvas.getContext('2d')
  ctx.globalCompositeOperation = 'destination-out'
  ctx.drawImage(mask, 0, 0, canvas.width, canvas.height)
  ctx.globalCompositeOperation = 'source-over'
}

/**
 * Render siluet mobil dari atas (hanya bagian bawah bodi) ke render target kecil,
 * lalu bentuk tekstur glow: halo di luar garis bodi + rim tipis yang mengikuti
 * lis bodi. Dijalankan sekali per perubahan mobil/part, bukan per frame.
 */
function buildContourGlow(gl, scene, root, maskLayer = MASK_LAYER) {
  if (!root) return null
  scene.updateMatrixWorld(true)

  const box = new Box3()
  let meshes = 0
  root.traverse((object) => {
    if (!object.isMesh) return
    meshes += 1
    object.layers.enable(maskLayer)
    if (object.visible) box.expandByObject(object)
  })
  if (!meshes || box.isEmpty()) return null

  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  const margin = Math.max(0.8, Math.max(size.x, size.z) * 0.4)
  const worldW = size.x + margin * 2
  const worldD = size.z + margin * 2
  const aspect = worldW / worldD

  const glowW = aspect >= 1 ? LONG_SIDE : Math.max(96, Math.round(LONG_SIDE * aspect))
  const glowH = aspect >= 1 ? Math.max(96, Math.round(LONG_SIDE / aspect)) : LONG_SIDE
  const scale = MAX_MASK_SIDE / LONG_SIDE
  const maskW = Math.max(64, Math.round(glowW * scale))
  const maskH = Math.max(64, Math.round(glowH * scale))

  const camera = new OrthographicCamera(
    -worldW / 2,
    worldW / 2,
    worldD / 2,
    -worldD / 2,
    0.01,
    50
  )
  const height = box.max.y + 4
  camera.position.set(center.x, height, center.z)
  camera.up.set(0, 0, -1)
  camera.lookAt(center.x, 0, center.z)
  camera.near = height - LOW_CUT
  camera.far = height + 4
  camera.updateProjectionMatrix()
  camera.layers.set(maskLayer)

  const target = new WebGLRenderTarget(maskW, maskH, { depthBuffer: true })
  target.texture.minFilter = LinearFilter
  target.texture.magFilter = LinearFilter
  target.texture.generateMipmaps = false

  const maskMaterial = new MeshBasicMaterial({
    color: 0xffffff,
    side: DoubleSide,
    toneMapped: false,
  })

  const prevTarget = gl.getRenderTarget()
  const prevOverride = scene.overrideMaterial
  const prevBackground = scene.background
  const prevClear = gl.getClearColor(new Color())
  const prevAlpha = gl.getClearAlpha()

  scene.overrideMaterial = maskMaterial
  scene.background = null
  gl.setRenderTarget(target)
  gl.setClearColor(0x000000, 0)
  gl.clear(true, true, true)
  gl.render(scene, camera)

  const buffer = new Uint8Array(maskW * maskH * 4)
  gl.readRenderTargetPixels(target, 0, 0, maskW, maskH, buffer)

  gl.setRenderTarget(prevTarget)
  gl.setClearColor(prevClear, prevAlpha)
  scene.overrideMaterial = prevOverride
  scene.background = prevBackground
  maskMaterial.dispose()
  target.dispose()

  // Salin siluet ke canvas sambil membalik sumbu Y (readback WebGL dari bawah).
  const mask = document.createElement('canvas')
  mask.width = maskW
  mask.height = maskH
  const maskCtx = mask.getContext('2d')
  const image = maskCtx.createImageData(maskW, maskH)
  for (let y = 0; y < maskH; y += 1) {
    const srcRow = (maskH - 1 - y) * maskW * 4
    const dstRow = y * maskW * 4
    for (let x = 0; x < maskW; x += 1) {
      const src = srcRow + x * 4
      const dst = dstRow + x * 4
      image.data[dst] = 255
      image.data[dst + 1] = 255
      image.data[dst + 2] = 255
      image.data[dst + 3] = buffer[src]
    }
  }
  maskCtx.putImageData(image, 0, 0)

  // Halo lebar (pendar), halo utama, dan rim tipis di tepi bodi.
  // Rim dibuat dari selisih siluet vs siluet yang digeser sedikit, supaya
  // garisnya mengikuti bentuk bodi (bumper, spion, skirt) dan tetap tajam.
  const blurWide = Math.max(14, Math.round(glowW * 0.055))
  const blurHalo = Math.max(5, Math.round(glowW * 0.02))
  const ambient = blurLayer(mask, glowW, glowH, blurWide)
  // Pendar hanya di luar siluet; bagian dalam bodi dikosongkan agar tidak
  // tampak seperti bidang penuh yang menyala.
  punchInterior(ambient, mask)
  const halo = blurLayer(mask, glowW, glowH, blurHalo)
  punchInterior(halo, mask)

  // Rim: siluet diperkecil (dipotong) dari siluet asli -> cincin yang mengikuti
  // tepi bodi (bumper, skirt, spion, wing).
  const rim = document.createElement('canvas')
  rim.width = glowW
  rim.height = glowH
  const rctx = rim.getContext('2d')
  rctx.drawImage(mask, 0, 0, glowW, glowH)
  const shrink = Math.max(3, Math.round(glowW * 0.011))
  rctx.globalCompositeOperation = 'destination-out'
  rctx.drawImage(
    mask,
    shrink,
    shrink,
    glowW - shrink * 2,
    glowH - shrink * 2
  )
  rctx.globalCompositeOperation = 'source-over'

  const out = document.createElement('canvas')
  out.width = glowW
  out.height = glowH
  // Bentuk akhir: kontur bodi yang menyala, bukan bidang penuh.
  //  - ambient: pendar sangat lebar di luar bodi
  //  - halo: pendar utama yang hanya keluar dari garis bodi (dipotong isinya)
  //  - rim: garis tipis terang tepat di tepi bodi
  const ctx = out.getContext('2d')
  ctx.globalAlpha = 0.5
  ctx.drawImage(ambient, 0, 0)
  ctx.globalAlpha = 0.9
  ctx.drawImage(halo, 0, 0)
  ctx.globalAlpha = 1
  ctx.drawImage(rim, 0, 0)
  ctx.globalAlpha = 1

  // Fade tepi supaya batas bidang tidak terlihat sebagai kotak.
  // Buat canvas mask: putih di tengah, transparan di pinggir, lalu potong.
  const fadeMask = document.createElement('canvas')
  fadeMask.width = glowW
  fadeMask.height = glowH
  const fctx = fadeMask.getContext('2d')
  const border = Math.max(10, Math.round(Math.min(glowW, glowH) * 0.22))
  const edgeFade = fctx.createLinearGradient(0, 0, 0, glowH)
  edgeFade.addColorStop(0, 'rgba(255,255,255,0)')
  edgeFade.addColorStop(Math.min(0.45, border / glowH), 'rgba(255,255,255,1)')
  edgeFade.addColorStop(Math.max(0.55, 1 - border / glowH), 'rgba(255,255,255,1)')
  edgeFade.addColorStop(1, 'rgba(255,255,255,0)')
  fctx.fillStyle = edgeFade
  fctx.fillRect(0, 0, glowW, glowH)

  const sideFade = fctx.createLinearGradient(0, 0, glowW, 0)
  sideFade.addColorStop(0, 'rgba(255,255,255,0)')
  sideFade.addColorStop(Math.min(0.45, border / glowW), 'rgba(255,255,255,1)')
  sideFade.addColorStop(Math.max(0.55, 1 - border / glowW), 'rgba(255,255,255,1)')
  sideFade.addColorStop(1, 'rgba(255,255,255,0)')
  fctx.globalCompositeOperation = 'destination-in'
  fctx.fillStyle = sideFade
  fctx.fillRect(0, 0, glowW, glowH)

  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(fadeMask, 0, 0)
  ctx.globalCompositeOperation = 'source-over'

  const texture = new CanvasTexture(out)
  texture.colorSpace = SRGBColorSpace
  // Tanpa mipmap: mip yang mengecil merata-ratakan kontur ke seluruh bidang
  // dan memunculkan kotak samar di tepi. Glow ini lembut, jadi aman.
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = false
  texture.anisotropy = 8
  texture.needsUpdate = true

  return { texture, width: worldW, depth: worldD, x: center.x, z: center.z }
}

/**
 * Neon kolong: point light berwarna + tekstur glow yang mengikuti siluet bodi.
 * Siluet dirender sekali dari geometri mobil aktif (tanpa aset/unduhan baru),
 * jadi bentuknya detail per mobil tapi tidak menambah beban per frame.
 */
export default function Underglow({
  targetRef,
  signature = '',
  enabled,
  color,
  maskLayer = MASK_LAYER,
  contour: buildContour = true,
}) {
  const storeUnderglowOn = useGarageStore((s) => s.underglowOn)
  const storeUnderglowColor = useGarageStore((s) => s.underglowColor)
  const underglowOn = enabled ?? storeUnderglowOn
  const underglowColor = color ?? storeUnderglowColor
  const group = useRef(null)
  const light = useRef(null)
  const material = useRef(null)
  const textureRef = useRef(null)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const glowMesh = useRef(null)
  const fallbackTexture = useMemo(() => makeGlowTexture(), [])
  const [contour, setContour] = useState(null)
  const [activeTexture, setActiveTexture] = useState(null)

  // Bidang glow dipisah ke layer sendiri: kamera utama melihatnya, kamera
  // refleksi lantai (hanya layer 0) tidak. Tanpa ini pantulannya muncul
  // sebagai kotak samar di lantai.
  useEffect(() => {
    camera.layers.enable(GLOW_LAYER)
    return () => camera.layers.disable(GLOW_LAYER)
  }, [camera])

  // Terapkan layer langsung saat mesh terpasang (aman bila komponen remount).
  const attachGlowMesh = useCallback((node) => {
    glowMesh.current = node
    if (node) node.layers.set(GLOW_LAYER)
  }, [])
  // Kontur dihitung dari matriks dunia mobil, jadi bidang glow memakai
  // koordinat dunia apa adanya (tidak ada grup induk yang menggesernya).
  const plane = contour
    ? { width: contour.width, depth: contour.depth, x: contour.x, z: contour.z }
    : { width: 3.5, depth: 5.5, x: 0, z: 0 }

  // Bangun ulang tekstur saat mobil/part berganti. Retry singkat menunggu GLB
  // bodi benar-benar terpasang, lalu berhenti setelah jumlah mesh stabil.
  useEffect(() => {
    // Mobil showcase memakai tekstur radial murah; hanya mobil aktif yang
    // menghitung siluet (readback GPU + loop piksel).
    if (!buildContour) return undefined

    let alive = true
    let timer
    let tries = 0
    let lastCount = -1
    let lastBuilt = -1
    let stable = 0

    const step = () => {
      if (!alive) return
      const root = targetRef?.current
      let count = 0
      root?.traverse((object) => {
        if (object.isMesh && object.visible) count += 1
      })

      if (count !== lastCount) {
        lastCount = count
        stable = 0
      } else {
        stable += 1
      }

      // Tunggu tiga cek stabil supaya body/part yang menyusul tidak memicu
      // readback berulang-ulang. Bila jumlah mesh berubah lagi (part telat
      // termuat), kontur dibangun ulang setelah stabil kembali.
      if (count > 0 && stable >= 3 && count !== lastBuilt) {
        try {
          const result = buildContourGlow(gl, scene, root, maskLayer)
          if (result) {
            textureRef.current?.dispose()
            textureRef.current = result.texture
            setContour(result)
            setActiveTexture(result.texture)
            lastBuilt = count
          }
        } catch (error) {
          console.error('[underglow] contour failed', error)
        }
      }

      tries += 1
      if (tries < 80 && stable < 8) timer = setTimeout(step, 150)
    }

    timer = setTimeout(step, 80)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [gl, scene, targetRef, signature, maskLayer, buildContour])

  useEffect(
    () => () => {
      textureRef.current?.dispose()
      fallbackTexture.dispose()
    },
    [fallbackTexture]
  )

  // Terapkan tekstur baru langsung ke material (tanpa re-render mesh).
  useEffect(() => {
    if (!activeTexture) return
    const materialCurrent = material.current
    if (materialCurrent) {
      materialCurrent.map = activeTexture
      materialCurrent.needsUpdate = true
    }
  }, [activeTexture])

  useFrame(({ clock }, delta) => {
    // Denyut halus hanya saat menyala.
    const pulse = underglowOn ? Math.sin(clock.elapsedTime * 3) * 0.18 : 0
    const targetIntensity = underglowOn ? ON_INTENSITY + pulse : 0
    const targetOpacity = underglowOn ? ON_OPACITY : 0

    if (light.current) {
      easing.damp(light.current, 'intensity', targetIntensity, FADE, delta)
    }
    if (material.current) {
      easing.damp(material.current, 'opacity', targetOpacity, FADE, delta)
    }

    // Sembunyikan setelah redup total agar hemat render.
    if (group.current) {
      group.current.visible = (light.current?.intensity ?? 0) > 0.02
    }
  })

  return (
    <group ref={group} position={[plane.x, 0, plane.z]}>
      <pointLight
        ref={light}
        position={[0, 0.12, 0]}
        color={underglowColor}
        intensity={underglowOn ? ON_INTENSITY : 0}
        distance={Math.max(3.4, plane.width * 0.9)}
        decay={2}
      />
      <mesh
        ref={attachGlowMesh}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, FLOOR_Y, 0]}
      >
        <planeGeometry args={[plane.width, plane.depth]} />
        <meshBasicMaterial
          ref={material}
          map={activeTexture ?? fallbackTexture}
          color={underglowColor}
          transparent
          opacity={underglowOn ? ON_OPACITY : 0}
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}
