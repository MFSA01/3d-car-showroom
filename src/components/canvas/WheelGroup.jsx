import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import {
  useGarageStore,
  getEquippedPart,
  resolveTransform,
} from '../../store/useGarageStore'
import { useAssetAvailable } from './useAssetAvailable'
import { applyCarMaterials } from './carMaterials'
import ModelErrorBoundary from './ModelErrorBoundary'
import { usePartHelper } from './usePartHelper'

function GltfWheel({ url, highlight, overrides }) {
  const { scene } = useGLTF(url)
  const clone = useMemo(() => scene.clone(true), [scene])
  const storeWheelColor = useGarageStore((s) => s.wheelColor)
  const wheelColor = overrides?.wheelColor ?? storeWheelColor

  useEffect(() => {
    applyCarMaterials(
      clone,
      {
        bodyColor: '#ffffff',
        paintType: 'glossy',
        windowTint: 0.35,
        headlightsOn: false,
        wheelColor,
      },
      'wheel'
    )
  }, [clone, wheelColor])

  const helper = usePartHelper(clone, highlight)

  return (
    <>
      <primitive object={clone} />
      {helper && <primitive object={helper} />}
    </>
  )
}

function GltfBrake({ url }) {
  const { scene } = useGLTF(url)
  const clone = useMemo(() => scene.clone(true), [scene])

  useEffect(() => {
    applyCarMaterials(clone, {}, 'brake')
  }, [clone])

  return <primitive object={clone} />
}

/**
 * Satu roda: posisi dari katalog, orientasi dari transform part, lalu
 * berputar pada sumbu X (as roda) lewat useFrame — tanpa re-render React.
 * Brake kit statis (tidak ikut berputar) dirender di belakang velg.
 */
function WheelInstance({ position, offset, mountRotation, scale, flipped, url, brakeUrl, highlight, overrides, spin = true }) {
  const spinRef = useRef(null)

  useFrame((_, delta) => {
    // Hentikan putaran saat kalibrasi supaya bounding-box tetap sejajar roda.
    if (spinRef.current && !highlight && spin) spinRef.current.rotation.x += delta * 1.4
  })

  // Saat masuk mode kalibrasi, luruskan dulu supaya box tidak miring.
  useEffect(() => {
    if (highlight && spinRef.current) spinRef.current.rotation.x = 0
  }, [highlight])

  return (
    <group
      position={[
        position[0] + (offset?.[0] ?? 0),
        position[1] + (offset?.[1] ?? 0),
        position[2] + (offset?.[2] ?? 0),
      ]}
      scale={scale}
    >
      {brakeUrl && (
        <group rotation={mountRotation}>
          <group rotation={flipped ? [0, Math.PI, 0] : [0, 0, 0]}>
            <ModelErrorBoundary resetKey={brakeUrl} fallback={null}>
              <Suspense fallback={null}>
                <GltfBrake url={brakeUrl} />
              </Suspense>
            </ModelErrorBoundary>
          </group>
        </group>
      )}

      {/* Sumbu putar (rolling) */}
      <group ref={spinRef}>
        {/* Orientasi model: alloy-wheel.glb berporos Z -> diputar ke X */}
        <group rotation={mountRotation}>
          {/* Cermin sisi kanan agar muka velg menghadap keluar */}
          <group rotation={flipped ? [0, Math.PI, 0] : [0, 0, 0]}>
            <ModelErrorBoundary resetKey={url} fallback={null}>
              <Suspense fallback={null}>
                <GltfWheel url={url} highlight={highlight} overrides={overrides} />
              </Suspense>
            </ModelErrorBoundary>
          </group>
        </group>
      </group>
    </group>
  )
}

/**
 * Empat roda dari file .glb.
 *  - "Stock Wheels (model)" (url null) -> null; roda bawaan bodi GLB dipakai.
 *  - velg .glb ada -> 4 clone di car.wheelPositions.
 * Untuk bodi prosedural, roda ditangani ProceduralCar (tidak lewat sini).
 */
export default function WheelGroup({ car, overrides, spin = true }) {
  const storeEquippedParts = useGarageStore((s) => s.equippedParts)
  const storePartTransforms = useGarageStore((s) => s.partTransforms)
  const debugCalibration = useGarageStore((s) => s.debugCalibration)
  const activeCategory = useGarageStore((s) => s.activeCategory)

  const equippedParts = overrides?.equippedParts ?? storeEquippedParts
  const partTransforms = overrides?.partTransforms ?? storePartTransforms

  const wheelPart = getEquippedPart(car, 'wheels', equippedParts)
  const status = useAssetAvailable(wheelPart?.url)
  const transform = resolveTransform(wheelPart, partTransforms)
  const highlight = !overrides && debugCalibration && activeCategory === 'wheels'

  const positions = car?.wheelPositions ?? []
  const mirrorAxis = car?.wheelSetup?.mirrorAxis ?? 'y'
  const brakeStatus = useAssetAvailable(car?.brakeKit)
  const brakeUrl = brakeStatus === 'ready' ? car.brakeKit : null

  if (!wheelPart?.url || status !== 'ready') return null

  return (
    <group>
      {positions.map((position, i) => {
        const flipped = position[0] > 0 && mirrorAxis !== 'none'
        return (
          <WheelInstance
            key={i}
            position={position}
            offset={transform.position}
            mountRotation={transform.rotation}
            scale={transform.scale}
            flipped={flipped}
            url={wheelPart.url}
            brakeUrl={brakeUrl}
            highlight={highlight}
            overrides={overrides}
            spin={spin}
          />
        )
      })}
    </group>
  )
}
