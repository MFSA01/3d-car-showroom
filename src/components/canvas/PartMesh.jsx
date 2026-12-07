import { Suspense, useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import {
  useGarageStore,
  getEquippedPart,
  resolveTransform,
} from '../../store/useGarageStore'
import { useAssetAvailable } from './useAssetAvailable'
import { applyCarMaterials } from './carMaterials'
import ModelErrorBoundary from './ModelErrorBoundary'
import { ProceduralPart } from './proceduralParts'
import { usePartHelper } from './usePartHelper'

function GltfPart({ url, highlight, overrides }) {
  const { scene } = useGLTF(url)
  const clone = useMemo(() => scene.clone(true), [scene])
  const storeBodyColor = useGarageStore((s) => s.bodyColor)
  const storePaintType = useGarageStore((s) => s.paintType)
  const storeWindowTint = useGarageStore((s) => s.windowTint)
  const storeHeadlightsOn = useGarageStore((s) => s.headlightsOn)
  const storeWheelColor = useGarageStore((s) => s.wheelColor)
  const bodyColor = overrides?.bodyColor ?? storeBodyColor
  const paintType = overrides?.paintType ?? storePaintType
  const windowTint = overrides?.windowTint ?? storeWindowTint
  const headlightsOn = overrides?.headlightsOn ?? storeHeadlightsOn
  const wheelColor = overrides?.wheelColor ?? storeWheelColor
  const helper = usePartHelper(clone, highlight)

  useEffect(() => {
    applyCarMaterials(clone, { bodyColor, paintType, windowTint, headlightsOn, wheelColor })
  }, [clone, bodyColor, paintType, windowTint, headlightsOn, wheelColor])

  return (
    <>
      <primitive object={clone} />
      {helper && <primitive object={helper} />}
    </>
  )
}

/**
 * Loader satu part modular (bumper / skirt / spion / spoiler).
 *  - part.url null (mis. "Tanpa Spoiler") -> tidak render apa-apa
 *  - file belum ada -> procedural part, tetap ikut transform
 *  - file ada -> .glb, tetap ikut transform
 */
export default function PartMesh({ car, slot, proceduralFallback = true, overrides }) {
  const storeEquippedParts = useGarageStore((s) => s.equippedParts)
  const storePartTransforms = useGarageStore((s) => s.partTransforms)
  const storeBodyColor = useGarageStore((s) => s.bodyColor)
  const storePaintType = useGarageStore((s) => s.paintType)
  const debugCalibration = useGarageStore((s) => s.debugCalibration)
  const activeCategory = useGarageStore((s) => s.activeCategory)

  const equippedParts = overrides?.equippedParts ?? storeEquippedParts
  const partTransforms = overrides?.partTransforms ?? storePartTransforms
  const bodyColor = overrides?.bodyColor ?? storeBodyColor
  const paintType = overrides?.paintType ?? storePaintType

  const part = getEquippedPart(car, slot, equippedParts)
  const status = useAssetAvailable(part?.url)
  const transform = resolveTransform(part, partTransforms)
  const highlight = !overrides && debugCalibration && activeCategory === slot

  // slot kosong / part sengaja null
  if (!part) return null

  const procedural = (
    <ProceduralPart slot={slot} variantId={part.id} opts={{ bodyColor, paintType }} />
  )

  return (
    <group
      name={`part-${slot}`}
      position={transform.position}
      rotation={transform.rotation}
      scale={transform.scale}
    >
      {status === 'ready' ? (
        <ModelErrorBoundary resetKey={part.url} fallback={proceduralFallback ? procedural : null}>
          <Suspense fallback={proceduralFallback ? procedural : null}>
            <GltfPart url={part.url} highlight={highlight} overrides={overrides} />
          </Suspense>
        </ModelErrorBoundary>
      ) : (
        proceduralFallback && procedural
      )}
    </group>
  )
}
