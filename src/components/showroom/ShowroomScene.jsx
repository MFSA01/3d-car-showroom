import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  Environment,
  Lightformer,
  OrbitControls,
  useGLTF,
} from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { Vector3 } from 'three'
import { easing } from 'maath'
import carCatalog from '../../data/carCatalog.json'
import { getCarById, getCarShowcase, useGarageStore } from '../../store/useGarageStore'
import { useShowroomStore } from '../../showroom/useShowroomStore'
import { scrollState } from '../../showroom/scrollState'
import { cameraPoseAt, roomCenterZ, HERO_POSE } from '../../showroom/cameraPlan'
import { ROOMS } from '../../showroom/showroomCopy'
import { quality } from '../../showroom/quality'
import { usePerfTier } from '../../showroom/perfTier'
import { configureGltfLoader } from '../../config/gltf'
import { setCapture } from '../../showroom/captureApi'
import CarModel from '../canvas/CarModel'
import Room from './Room'
import Ornaments from './Ornaments'
import PerfGovernor from './PerfGovernor'
import FrameGovernor from './FrameGovernor'
import FrozenReflectorMaterial from './FrozenReflectorMaterial'
import { makeShadowTexture, makeWallTexture } from './textures'

// Decoder Draco disiapkan di chunk 3D (bukan entry), supaya three/drei tidak
// ikut ke bundle utama.
configureGltfLoader()

const CAR_NAMES = Object.fromEntries(carCatalog.map((c) => [c.id, c.name]))

// Konstanta modul: dpr dikendalikan PerfGovernor via setDpr, prop Canvas
// tidak boleh dibuat ulang tiap render (akan menimpa setDpr governor).
const DPR_PROPS = [1, quality.dprMax]

/* Posisi kamera workshop per kategori, relatif ke tengah ruang. */
const WORKSHOP_FOCUS = {
  default: { pos: [4.7, 1.85, 5.4], target: [0, 0.62, 0] },
  paint: { pos: [3.9, 1.75, 5.1], target: [0, 0.7, 0] },
  frontBumper: { pos: [2.2, 1.45, 5.4], target: [0, 0.5, 1.5] },
  rearBumper: { pos: [2.2, 1.5, -5.4], target: [0, 0.5, -1.5] },
  sideSkirt: { pos: [5.3, 1.4, 1.9], target: [0.2, 0.42, 0] },
  spoiler: { pos: [3.3, 2.05, -5.3], target: [0, 0.9, -1.5] },
  mirrors: { pos: [4.3, 1.75, 3.3], target: [0.2, 0.72, -0.1] },
  wheels: { pos: [5.1, 1.3, 2.4], target: [0.2, 0.4, 0.2] },
  lights: { pos: [2.2, 1.45, 5.4], target: [0, 0.6, 1.6] },
}

/** Mobil pameran: nilai dari katalog, tidak menyentuh store. */
function ShowcaseCar({ car, z }) {
  const overrides = useMemo(() => getCarShowcase(car), [car])
  return (
    <CarModel
      carId={car.id}
      overrides={overrides}
      position={[0, 0, z]}
      spinWheels={false}
      underglowContour={false}
    />
  )
}

function ContactBlob({ z, texture }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.009, z]}>
      <planeGeometry args={[6.6, 4.0]} />
      <meshBasicMaterial map={texture} transparent opacity={0.62} depthWrite={false} />
    </mesh>
  )
}

function Turntable({ z }) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, z]}>
        <circleGeometry args={[3.0, 96]} />
        <meshStandardMaterial color="#100e0c" roughness={0.24} metalness={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, z]}>
        <ringGeometry args={[2.96, 3.01, 96]} />
        <meshBasicMaterial color="#b9ad9a" transparent opacity={0.22} toneMapped={false} />
      </mesh>
    </>
  )
}

/** Kamera galeri: mengikuti scroll, atau fokus ke mobil saat workshop. */
function ShowroomCamera() {
  const workshopOpen = useShowroomStore((s) => s.workshopOpen)
  const selectedCarId = useGarageStore((s) => s.selectedCarId)
  const activeCategory = useGarageStore((s) => s.activeCategory)
  const controls = useThree((s) => s.controls)
  const camera = useThree((s) => s.camera)

  const look = useMemo(() => new Vector3(...HERO_POSE.target), [])
  const goal = useMemo(() => new Vector3(), [])
  const goalTarget = useMemo(() => new Vector3(), [])
  const lastWorkshopFocus = useRef(null)
  const workshopFocusAnimating = useRef(false)

  const roomForCar = useMemo(() => {
    const index = ROOMS.findIndex((r) => r.carId === selectedCarId)
    return index === -1 ? 0 : index
  }, [selectedCarId])

  // Drag langsung membatalkan gerakan fokus agar OrbitControls memegang kamera.
  useEffect(() => {
    if (!controls) return undefined
    const stopWorkshopFocus = () => {
      workshopFocusAnimating.current = false
    }
    controls.addEventListener('start', stopWorkshopFocus)
    return () => controls.removeEventListener('start', stopWorkshopFocus)
  }, [controls])

  useFrame((_, delta) => {
    if (workshopOpen) {
      const z = roomCenterZ(roomForCar)
      const focus = WORKSHOP_FOCUS[activeCategory] ?? WORKSHOP_FOCUS.default
      const focusKey = `${selectedCarId}:${activeCategory ?? 'default'}`
      goal.set(focus.pos[0], focus.pos[1], z + focus.pos[2])
      goalTarget.set(focus.target[0], focus.target[1], z + focus.target[2])

      if (lastWorkshopFocus.current !== focusKey) {
        lastWorkshopFocus.current = focusKey
        workshopFocusAnimating.current = true
      }

      if (!workshopFocusAnimating.current) return

      easing.damp3(camera.position, goal, 0.5, delta)
      if (controls) {
        easing.damp3(controls.target, goalTarget, 0.5, delta)
        controls.update()
        if (camera.position.distanceToSquared(goal) < 0.0009 && controls.target.distanceToSquared(goalTarget) < 0.0009) {
          workshopFocusAnimating.current = false
        }
      } else {
        look.lerp(goalTarget, 1 - Math.exp(-delta * 6))
        camera.lookAt(look)
        if (camera.position.distanceToSquared(goal) < 0.0009) workshopFocusAnimating.current = false
      }
      return
    }

    lastWorkshopFocus.current = null
    workshopFocusAnimating.current = false

    const pose = cameraPoseAt(scrollState.progress)
    goal.set(pose.pos[0], pose.pos[1], pose.pos[2])
    goalTarget.set(pose.target[0], pose.target[1], pose.target[2])

    easing.damp3(camera.position, goal, 0.42, delta)
    easing.damp3(look, goalTarget, 0.42, delta)
    camera.lookAt(look)
    if (controls) controls.target.copy(look)
  })

  return null
}

/**
 * Mendaftarkan capture frame untuk tombol Screenshot. Dirender segar saat
 * diminta (composer bila bloom aktif, agar hasilnya sama dengan layar)
 * karena canvas tidak lagi memakai preserveDrawingBuffer.
 */
function CaptureBridge({ composerRef }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)

  const capture = useCallback(() => {
    const composer = composerRef.current
    try {
      if (composer) composer.render(0.016)
      else gl.render(scene, camera)
    } catch (err) {
      // Composer bisa ditolak di luar loop R3F; frame polos tetap berguna.
      document.documentElement.dataset.captureErr = String(err?.message ?? err)
      gl.render(scene, camera)
    }
    const url = gl.domElement.toDataURL('image/png')
    // Penanda diagnostik: PNG frame kosong hanya beberapa ratus byte.
    document.documentElement.dataset.captureLen = String(url.length)
    return url
  }, [gl, scene, camera, composerRef])

  useEffect(() => {
    setCapture(capture)
    return () => setCapture(null)
  }, [capture])

  return null
}

/** Menunggu bodi mobil yang benar-benar tampil, bukan progres semua model. */
function ReadyProbe({ url, onReady }) {
  const { scene } = useGLTF(url)
  useEffect(() => {
    if (scene) onReady()
  }, [scene, onReady])
  return null
}

/** Memberi tahu DOM saat mobil aktif siap agar poster bisa memudar. */
function SceneReady({ carUrl, onReady }) {
  const fired = useRef(false)
  const finish = useCallback(() => {
    if (fired.current) return
    fired.current = true
    onReady?.()
  }, [onReady])

  useEffect(() => {
    const timer = window.setTimeout(finish, 8000)
    return () => window.clearTimeout(timer)
  }, [finish])

  if (!carUrl) return null

  return (
    <Suspense fallback={null}>
      <ReadyProbe url={carUrl} onReady={finish} />
    </Suspense>
  )
}

export default function ShowroomScene({ onReady }) {
  const workshopOpen = useShowroomStore((s) => s.workshopOpen)
  const selectedCarId = useGarageStore((s) => s.selectedCarId)
  const activeRoom = useShowroomStore((s) => s.activeRoom)
  const activeSection = useShowroomStore((s) => s.activeSection)
  const tier = usePerfTier((s) => s.tier)

  const composerRef = useRef(null)
  const [warm, setWarm] = useState(false)
  const shadow = useMemo(() => makeShadowTexture(), [])
  const wallTexture = useMemo(() => makeWallTexture(), [])

  const handleSceneReady = useCallback(() => {
    setWarm(true)
    onReady?.()
  }, [onReady])

  const roomForCar = Math.max(0, ROOMS.findIndex((r) => r.carId === selectedCarId))

  // Kamera tetap berada di ruang mobil saat melewati terms/builds/CTA,
  // walau activeRoom null karena section itu bukan section room.
  const sceneRoom = activeRoom != null && activeRoom >= 0
    ? activeRoom
    : activeSection === 's-terms'
      ? 1
      : ['s-builds', 's-cta'].includes(activeSection)
        ? ROOMS.length - 1
        : 0

  // Mobil yang terlihat dimuat lebih dulu; mobil ruang berikutnya menyusul
  // setelah poster memudar dan thread sedang idle. Jangan pernah mempreload
  // ketiga bodi sekaligus — Porsche sendiri 7 MB dan parse-nya memblok scroll
  // pertama di GPU terintegrasi.
  const sceneCar = getCarById(ROOMS[sceneRoom]?.carId)
  const nextCar = getCarById(ROOMS[sceneRoom + 1]?.carId)

  useEffect(() => {
    if (sceneCar?.baseModel) useGLTF.preload(sceneCar.baseModel)
  }, [sceneCar?.baseModel])

  useEffect(() => {
    if (!warm || !nextCar?.baseModel) return undefined
    const idle = typeof window.requestIdleCallback === 'function'
      ? window.requestIdleCallback
      : (cb) => window.setTimeout(cb, 300)
    const id = idle(() => useGLTF.preload(nextCar.baseModel), { timeout: 2500 })
    return () => {
      if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(id)
      else window.clearTimeout(id)
    }
  }, [warm, nextCar?.baseModel])

  // Hanya mobil ruang kamera + ruang berikutnya. Mobil ruang sebelumnya tidak
  // pernah masuk frame karena kamera galeri selalu bergerak maju; melepasnya
  // memangkas puncak 3 mobil (Porsche + Wedge + R34) menjadi 2.
  const shouldMount = (index) => {
    if (workshopOpen) return index === roomForCar
    if (activeSection === 's-hero') return index === sceneRoom
    if (activeSection === 's-terms') return index === 1 || index === 2
    if (activeSection === 's-builds' || activeSection === 's-cta') return index === 2
    return index === sceneRoom || index === sceneRoom + 1
  }

  return (
    <Canvas
      shadows={quality.shadows}
      dpr={DPR_PROPS}
      performance={{ min: 0.5 }}
      camera={{ position: HERO_POSE.pos, fov: 44, near: 0.08, far: 90 }}
      gl={{ antialias: quality.antialias, preserveDrawingBuffer: false, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#0b0a09']} />
      <fog attach="fog" args={['#0b0a09', 14, 56]} />

      <ambientLight intensity={0.2} />
      <hemisphereLight args={['#6a5c49', '#0b0a08', 0.4]} />
      <SceneReady carUrl={sceneCar?.baseModel} onReady={handleSceneReady} />
      <CaptureBridge composerRef={composerRef} />
      <PerfGovernor />
      <FrameGovernor />

      {/* Studio environment dari lightformer: tanpa unduhan HDR. IBL biaya
          per-frame-nya nyaris nol (frames={1}) sehingga tetap menyala di
          semua tier — hanya resolusinya yang disetel saat tier terendah. */}
      {quality.environment && (
      <Environment resolution={tier >= 4 ? 64 : quality.envRes} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#ffd9ab"
          scale={[7, 3, 1]}
          position={[0, 6, -4]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#ffb877"
          scale={[6, 2, 1]}
          position={[-7, 3, 2]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.5}
          color="#7f9fc8"
          scale={[6, 2, 1]}
          position={[7, 3, -2]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        <Lightformer
          form="circle"
          intensity={0.9}
          color="#fff1dc"
          scale={[3, 3, 1]}
          position={[0, 8, 6]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>
      )}

      {/* Satu lantai reflektif menerus untuk seluruh koridor. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -27]} receiveShadow>
        <planeGeometry args={[20, 66]} />
        {quality.reflector ? (
          <FrozenReflectorMaterial
            frozen={tier >= 2}
            refreshMs={2000}
            blur={quality.reflectorBlur}
            resolution={quality.reflectorRes}
            mixBlur={1}
            mixStrength={16}
            roughness={0.82}
            depthScale={1.1}
            minDepthThreshold={0.35}
            maxDepthThreshold={1.35}
            color="#0c0b09"
            metalness={0.4}
            mirror={0.42}
          />
        ) : (
          <meshStandardMaterial color="#0c0b09" roughness={0.7} metalness={0.35} envMapIntensity={0.5} />
        )}
      </mesh>

      {ROOMS.map((room, index) => (
        <Room
          key={`room-${room.carId}`}
          centerZ={roomCenterZ(index)}
          wallColor={WALL_TINTS[index]}
          wallTexture={wallTexture}
          number={room.number}
          name={CAR_NAMES[room.carId] ?? room.origin}
        />
      ))}

      {/* Ornamen statis per ruang. Dimatikan total di tier terakhir agar
          jalur paling hemat tetap persis seperti sebelumnya. */}
      {quality.props && tier < 4 && <Ornaments tier={tier} />}

      {ROOMS.map((room, index) => {
        const car = getCarById(room.carId)
        if (!car) return null
        if (!shouldMount(index)) return null

        const z = roomCenterZ(index)
        const isActive = car.id === selectedCarId

        return (
          <group key={`car-${room.carId}`}>
            <Turntable z={z} />
            {isActive ? (
              <CarModel
                position={[0, 0, z]}
                spinWheels={false}
                underglowContour={quality.underglowContour}
              />
            ) : (
              <>
                <ContactBlob z={z} texture={shadow} />
                <ShowcaseCar car={car} z={z} />
              </>
            )}
          </group>
        )
      })}

      <OrbitControls
        makeDefault
        enabled={workshopOpen}
        enableDamping
        enablePan={false}
        target={[0, 0.6, roomCenterZ(roomForCar)]}
        minDistance={3.5}
        maxDistance={14}
        maxPolarAngle={Math.PI / 2.05}
      />

      <ShowroomCamera />

      {quality.bloom && tier < 4 && (
        <EffectComposer ref={composerRef}>
          <Bloom
            mipmapBlur
            levels={quality.weakGpu ? 4 : undefined}
            resolutionScale={quality.weakGpu ? 0.5 : undefined}
            luminanceThreshold={0.82}
            luminanceSmoothing={0.32}
            intensity={0.85}
            radius={0.6}
          />
          <Vignette eskil={false} offset={0.24} darkness={0.72} />
        </EffectComposer>
      )}
    </Canvas>
  )
}

const WALL_TINTS = ['#3a332c', '#2a2c30', '#322620']
