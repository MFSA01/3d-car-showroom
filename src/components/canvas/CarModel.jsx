import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import {
  useGarageStore,
  getCarById,
  getEquippedPart,
} from '../../store/useGarageStore'
import { useAssetAvailable } from './useAssetAvailable'
import { applyCarMaterials } from './carMaterials'
import ModelErrorBoundary from './ModelErrorBoundary'
import ProceduralCar from './ProceduralCar'
import PartMesh from './PartMesh'
import WheelGroup from './WheelGroup'
import Underglow from './Underglow'

const PART_SLOTS = ['frontBumper', 'rearBumper', 'sideSkirt', 'spoiler', 'mirrors']

/** Sembunyikan roda yang menempel di bodi GLB saat velg kustom dipakai. */
function setBuiltInWheelsVisible(root, pattern, visible) {
  if (!pattern) return
  const rx = new RegExp(pattern)
  root.traverse((o) => {
    if (o.name && rx.test(o.name)) o.visible = visible
  })
}

/** Bodi dari .glb + penerapan cat/lampu/kaca/velg. */
function GltfBody({ url, hideWheels, wheelNodePattern, overrides }) {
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

  useEffect(() => {
    applyCarMaterials(clone, { bodyColor, paintType, windowTint, headlightsOn, wheelColor })
    // Selalu set eksplisit agar beralih kembali ke velg stok memunculkan roda bawaan.
    setBuiltInWheelsVisible(clone, wheelNodePattern, !hideWheels)
  }, [clone, bodyColor, paintType, windowTint, headlightsOn, wheelColor, hideWheels, wheelNodePattern])

  return <primitive object={clone} />
}

/**
 * Mobil aktif dari store.
 *
 * Untuk galeri, komponen ini bisa dipakai ulang untuk mobil lain dengan
 * memberi `carId` + `overrides` (nilai dari carCatalog.defaults) sehingga
 * mobil di ruangan lain tampil tanpa mengganggu state mobil yang sedang diedit.
 */
export default function CarModel({
  carId,
  overrides,
  underglow = true,
  underglowContour = true,
  position = [0, 0, 0],
  underglowLayer,
  spinWheels = true,
}) {
  const storeCarId = useGarageStore((s) => s.selectedCarId)
  const storeEquippedParts = useGarageStore((s) => s.equippedParts)
  const storePartTransforms = useGarageStore((s) => s.partTransforms)
  const storeBodyColor = useGarageStore((s) => s.bodyColor)
  const storePaintType = useGarageStore((s) => s.paintType)
  const storeWindowTint = useGarageStore((s) => s.windowTint)
  const storeWheelColor = useGarageStore((s) => s.wheelColor)
  const storeHeadlightsOn = useGarageStore((s) => s.headlightsOn)

  const car = getCarById(carId ?? storeCarId)
  const baseStatus = useAssetAvailable(car?.baseModel)

  // Grup ini diukur Underglow untuk membuat siluet neon di kolong.
  const carRoot = useRef(null)

  const equippedParts = overrides?.equippedParts ?? storeEquippedParts
  const partTransforms = overrides?.partTransforms ?? storePartTransforms
  const bodyColor = overrides?.bodyColor ?? storeBodyColor
  const paintType = overrides?.paintType ?? storePaintType
  const windowTint = overrides?.windowTint ?? storeWindowTint
  const wheelColor = overrides?.wheelColor ?? storeWheelColor
  const headlightsOn = overrides?.headlightsOn ?? storeHeadlightsOn

  const wheelPart = getEquippedPart(car, 'wheels', equippedParts)
  const wheelStatus = useAssetAvailable(wheelPart?.url)
  const useCustomWheels = !!wheelPart?.url && wheelStatus === 'ready'

  const fallback = (
    <ProceduralCar
      car={car}
      equippedParts={equippedParts}
      partTransforms={partTransforms}
      bodyColor={bodyColor}
      paintType={paintType}
      windowTint={windowTint}
      wheelColor={wheelColor}
      headlightsOn={headlightsOn}
    />
  )

  // GLB tidak ada / belum siap -> mobil prosedural lengkap (sudah termasuk roda & part).
  const useProcedural = baseStatus !== 'ready'

  // Geometri mobil berubah -> siluet underglow perlu dibuat ulang.
  const signature = useMemo(
    () =>
      [
        car?.id,
        useProcedural ? 'procedural' : 'gltf',
        useCustomWheels ? wheelPart?.id : 'wheels-stock',
        ...PART_SLOTS.map((slot) => equippedParts[slot] ?? '-'),
      ].join('|'),
    [car?.id, useProcedural, useCustomWheels, wheelPart?.id, equippedParts]
  )

  return (
    <>
      <group ref={carRoot} position={position}>
        {useProcedural ? (
          fallback
        ) : (
          <group>
            <ModelErrorBoundary resetKey={car?.baseModel} fallback={fallback}>
              <Suspense fallback={null}>
                <GltfBody
                  url={car.baseModel}
                  hideWheels={!!car?.integratedWheels && useCustomWheels}
                  wheelNodePattern={car?.wheelNodePattern}
                  overrides={overrides}
                />
              </Suspense>
            </ModelErrorBoundary>

            {PART_SLOTS.map((slot) => (
              <PartMesh
                key={slot}
                car={car}
                slot={slot}
                proceduralFallback={false}
                overrides={overrides}
              />
            ))}

            <WheelGroup car={car} overrides={overrides} spin={spinWheels} />
          </group>
        )}
      </group>

      {/* Di luar carRoot agar bidang glow tidak ikut terukur/diproyeksikan. */}
      {underglow && (
        <Underglow
          targetRef={carRoot}
          signature={signature}
          enabled={overrides?.underglowOn}
          color={overrides?.underglowColor}
          maskLayer={underglowLayer}
          contour={underglowContour}
        />
      )}
    </>
  )
}
