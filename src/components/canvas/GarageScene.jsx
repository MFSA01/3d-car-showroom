import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import {
  Environment,
  MeshReflectorMaterial,
  OrbitControls,
} from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import { useGarageStore } from '../../store/useGarageStore'
import CarModel from './CarModel'
import CameraRig from './CameraRig'
import ModelErrorBoundary from './ModelErrorBoundary'

/** Lampu garasi: ambient tipis + key light + dua rim light berwarna. */
function GarageLights({ night }) {
  return (
    <>
      <ambientLight intensity={night ? 0.1 : 0.18} />
      <hemisphereLight args={[night ? '#2a3b5a' : '#9db7d6', '#0a0a0c', night ? 0.22 : 0.35]} />
      <directionalLight
        castShadow
        position={[5, 8, 4]}
        intensity={night ? 0.7 : 1.3}
        color={night ? '#b9d4ff' : '#ffffff'}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0005}
      />
      <spotLight
        position={[-6, 6, -3]}
        angle={0.5}
        penumbra={1}
        intensity={night ? 24 : 18}
        color="#9fd8ff"
        distance={25}
        castShadow
      />
      <spotLight
        position={[6, 5, 4]}
        angle={0.5}
        penumbra={1}
        intensity={night ? 14 : 14}
        color={night ? '#7d8fff' : '#ffd9a0'}
        distance={25}
      />
    </>
  )
}

/**
 * Scene 3D utama: canvas, lighting garasi, HDR environment (opsional/online),
 * lantai reflektif, dan bloom agar lampu mobil + neon menyala.
 */
export default function GarageScene() {
  const environmentPreset = useGarageStore((s) => s.environmentPreset)
  const night = environmentPreset === 'night'

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ position: [6.4, 2.8, 7.8], fov: 38, near: 0.1, far: 100 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
    >
      <color attach="background" args={[night ? '#05060a' : '#09090b']} />
      <fog attach="fog" args={[night ? '#05060a' : '#09090b', 14, 30]} />

      {/* HDR hanya untuk pantulan; tidak jadi background. Tetap jalan saat offline. */}
      <ModelErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <Environment
            key={environmentPreset}
            preset={environmentPreset}
            background={false}
            environmentIntensity={night ? 0.3 : 0.6}
          />
        </Suspense>
      </ModelErrorBoundary>

      <GarageLights night={night} />

      {/* Lantai reflektif */}
      <mesh rotation-x={-Math.PI / 2} position-y={0} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <MeshReflectorMaterial
          blur={[300, 80]}
          resolution={1024}
          mixBlur={1}
          mixStrength={40}
          roughness={0.9}
          depthScale={1.2}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color={night ? '#06060a' : '#0a0a0c'}
          metalness={0.5}
          mirror={night ? 0.6 : 0.4}
        />
      </mesh>

      <CarModel />

      <OrbitControls
        makeDefault
        enableDamping
        enablePan={false}
        target={[0, 0.6, 0]}
        minDistance={4}
        maxDistance={16}
        maxPolarAngle={Math.PI / 2.05}
      />
      <CameraRig />

      <EffectComposer>
        <Bloom
          mipmapBlur
          luminanceThreshold={0.92}
          luminanceSmoothing={0.25}
          intensity={night ? 1.35 : 1.0}
          radius={0.62}
        />
      </EffectComposer>
    </Canvas>
  )
}
