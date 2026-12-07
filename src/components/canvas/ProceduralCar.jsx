import { resolveTransform } from '../../store/useGarageStore'
import {
  BodyShell,
  Glass,
  Headlights,
  Taillights,
  ProceduralPart,
} from './proceduralParts'
import { ProceduralWheelSet } from './ProceduralWheel'

/**
 * Mobil low-poly lengkap dari geometri Three.js.
 * Dirender saat .glb bodi belum ada / gagal dimuat, dan tetap merespons
 * seluruh state garage (cat, kaca, velg, lampu, part, kalibrasi).
 */
export default function ProceduralCar({
  car,
  equippedParts = {},
  partTransforms = {},
  bodyColor = '#ff2d55',
  paintType = 'glossy',
  windowTint = 0.35,
  wheelColor = '#c0c4cc',
  headlightsOn = false,
}) {
  const opts = { bodyColor, paintType }
  const wheelPartId = equippedParts.wheels
  const slots = ['frontBumper', 'rearBumper', 'sideSkirt', 'spoiler', 'mirrors']

  return (
    <group name="procedural-car">
      <BodyShell bodyColor={bodyColor} paintType={paintType} />
      <Glass windowTint={windowTint} />
      <Headlights headlightsOn={headlightsOn} />
      <Taillights />

      {slots.map((slot) => {
        const partId = equippedParts[slot]
        if (!partId) return null
        // Transform hasil kalibrasi (debug) tetap dihormati.
        const part = car?.parts?.[slot]?.find((p) => p.id === partId)
        const t = resolveTransform(part, partTransforms)
        return (
          <group key={slot} name={`slot-${slot}`} position={t.position}>
            <group rotation={t.rotation} scale={t.scale}>
              <ProceduralPart slot={slot} variantId={partId} opts={opts} />
            </group>
          </group>
        )
      })}

      <ProceduralWheelSet
        wheelPositions={car?.wheelPositions}
        wheelSetup={car?.wheelSetup}
        variantId={wheelPartId}
        color={wheelColor}
      />
    </group>
  )
}
