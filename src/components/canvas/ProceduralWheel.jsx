import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

/**
 * Roda low-poly prosedural: ban + rim + jari-jari + cakram rem.
 * As roda = sumbu X. Muka velg menghadap -X (sisi kiri); roda kanan
 * dicerminkan oleh ProceduralWheelSet.
 */
export default function ProceduralWheel({
  variantId = 'wh_te37',
  color = '#c0c4cc',
  radius = 0.34,
  width = 0.22,
  ...props
}) {
  const widthSeg = 24
  const spokeCount = /bbs/i.test(variantId) ? 10 : /te37/i.test(variantId) ? 6 : 5
  const faceX = -width * 0.52

  const spokes = useMemo(
    () =>
      Array.from({ length: spokeCount }, (_, i) => {
        const angle = (i / spokeCount) * Math.PI * 2
        return {
          key: i,
          position: [
            faceX,
            Math.cos(angle) * radius * 0.26,
            Math.sin(angle) * radius * 0.26,
          ],
          rotation: [angle, 0, 0],
        }
      }),
    [spokeCount, radius, faceX]
  )

  return (
    <group {...props}>
      {/* Ban */}
      <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius, radius, width, widthSeg, 1, true]} />
        <meshStandardMaterial
          color="#0b0b0d"
          roughness={0.92}
          metalness={0}
          side={2 /* THREE.DoubleSide */}
        />
      </mesh>

      {/* Cakram rem */}
      <mesh position={[width * 0.18, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius * 0.6, radius * 0.6, width * 0.16, 20]} />
        <meshStandardMaterial color="#3a3d42" metalness={0.75} roughness={0.45} />
      </mesh>

      {/* Rim */}
      <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius * 0.72, radius * 0.72, width * 1.04, 22]} />
        <meshStandardMaterial color={color} metalness={0.92} roughness={0.26} />
      </mesh>

      {/* Piringan muka velg */}
      <mesh position={[faceX, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius * 0.7, radius * 0.7, 0.02, 22]} />
        <meshStandardMaterial color={color} metalness={0.92} roughness={0.3} />
      </mesh>

      {/* Jari-jari menonjol di muka velg */}
      {spokes.map((s) => (
        <mesh key={s.key} position={s.position} rotation={s.rotation} castShadow>
          <boxGeometry args={[0.025, radius * 0.54, radius * 0.09]} />
          <meshStandardMaterial color={color} metalness={0.92} roughness={0.3} />
        </mesh>
      ))}

      {/* Hub tengah */}
      <mesh position={[faceX - 0.012, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius * 0.16, radius * 0.16, 0.03, 16]} />
        <meshStandardMaterial color="#1b1b1f" metalness={0.8} roughness={0.4} />
      </mesh>
    </group>
  )
}

/**
 * Empat roda yang berputar (dipasang di mobil prosedural).
 * Menghormati posisi dari car.wheelPositions dan wheelSetup.mirrorAxis.
 */
export function ProceduralWheelSet({ wheelPositions, wheelSetup, variantId, color }) {
  const group = useRef(null)
  const mirrorAxis = wheelSetup?.mirrorAxis ?? 'y'
  const baseScale = wheelSetup?.scale ?? [1, 1, 1]
  const baseRotation = wheelSetup?.rotation ?? [0, 0, 0]

  useFrame((_, delta) => {
    if (!group.current) return
    group.current.children.forEach((wheel) => {
      wheel.rotation.x += delta * 1.4
    })
  })

  return (
    <group ref={group}>
      {(wheelPositions || []).map((position, i) => {
        const flipped = position[0] > 0 && mirrorAxis !== 'none'
        return (
          <group key={i} position={position}>
            <group scale={baseScale} rotation={baseRotation}>
              <ProceduralWheel
                variantId={variantId}
                color={color}
                rotation={flipped ? [0, Math.PI, 0] : [0, 0, 0]}
              />
            </group>
          </group>
        )
      })}
    </group>
  )
}
