import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import {
  ROOM_WIDTH,
  ROOM_HEIGHT,
  ROOM_DEPTH,
  DOOR_WIDTH,
  DOOR_HEIGHT,
} from '../../showroom/cameraPlan'
import { quality } from '../../showroom/quality'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const smooth = (t) => t * t * (3 - 2 * t)

/** Papan nama ruang: nama mobil + nomor, digambar sekali ke canvas. */
function makePlaqueTexture(number, name) {
  const w = 1024
  const h = 256
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, w, h)
  ctx.textBaseline = 'middle'

  ctx.fillStyle = 'rgba(236, 230, 219, 0.92)'
  const font = (size) => `400 ${size}px "Libre Caslon Display", "Times New Roman", serif`
  let size = 104
  ctx.font = font(size)
  const maxWidth = w - 160
  while (size > 40 && ctx.measureText(name).width > maxWidth) {
    size -= 6
    ctx.font = font(size)
  }
  ctx.fillText(name, 8, h / 2 + 2)
  const nameWidth = ctx.measureText(name).width

  ctx.fillStyle = 'rgba(236, 230, 219, 0.42)'
  ctx.font = '400 40px "Libre Franklin", Helvetica, Arial, sans-serif'
  ctx.fillText(number, 8 + nameWidth + 32, h / 2 + 8)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/**
 * Shell satu ruang: dinding samping, dinding belakang berpintu, plafon dengan
 * light coffer, dan lampu ruang. Tingkat cahaya dihitung dari jarak kamera,
 * jadi ruang menyala saat didekati dan meredup saat ditinggalkan.
 */
export default function Room({ centerZ, wallColor = '#2a2622', wallTexture, number, name }) {
  const camera = useThree((s) => s.camera)
  const level = useRef(0)
  const lamp = useRef(null)
  const wash = useRef(null)

  const plaqueTexture = useMemo(
    () => makePlaqueTexture(number ?? '', name ?? ''),
    [number, name]
  )

  const materials = useMemo(
    () => ({
      wall: new THREE.MeshStandardMaterial({
        color: new THREE.Color(wallColor),
        map: wallTexture ?? null,
        roughness: 0.93,
        metalness: 0.02,
      }),
      skirt: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#0d0b0a'),
        roughness: 0.5,
        metalness: 0.3,
      }),
      ceil: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#12100e'),
        roughness: 0.95,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
      lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color('#161310') }),
      frame: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#3a3129'),
        roughness: 0.34,
        metalness: 0.9,
      }),
      plaque: new THREE.MeshBasicMaterial({
        map: plaqueTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    }),
    [wallColor, wallTexture, plaqueTexture]
  )

  // Frame loop memutasi material lewat ref (pola imperatif three.js).
  const rig = useRef(null)
  useEffect(() => {
    rig.current = materials
  }, [materials])

  useEffect(
    () => () => {
      Object.values(materials).forEach((m) => m.dispose?.())
      plaqueTexture.dispose()
    },
    [materials, plaqueTexture]
  )

  const baseWall = useMemo(() => new THREE.Color(wallColor), [wallColor])
  const tmp = useMemo(() => new THREE.Color(), [])
  const lampOn = useMemo(() => new THREE.Color('#8d8272'), [])
  const lampOff = useMemo(() => new THREE.Color('#161310'), [])

  useFrame((_, delta) => {
    const m = rig.current
    if (!m) return

    const distance = Math.abs(camera.position.z - centerZ)
    const target = 1 - smooth(clamp((distance - 10) / 15, 0, 1))
    level.current += (target - level.current) * Math.min(1, delta * 2.6)
    const l = level.current
    const t = Math.min(1, delta * 2.6)

    m.wall.color.lerp(tmp.copy(baseWall).multiplyScalar(0.2 + l * 0.8), t)
    m.lamp.color.lerp(tmp.copy(lampOff).lerp(lampOn, l), t)
    m.plaque.opacity += (l * 0.95 - m.plaque.opacity) * t

    // Napas lampu: osilasi ±2% yang sangat lambat. Fixture nyata tidak
    // pernah benar-benar rata; tanpa ini ruangan terasa seperti foto diam.
    const breath = quality.props
      ? 1 + Math.sin(performance.now() * 0.0009 + centerZ * 0.6) * 0.02
      : 1

    if (lamp.current) lamp.current.intensity += (l * 42 * breath - lamp.current.intensity) * t
    if (wash.current) wash.current.intensity += (l * 9 * breath - wash.current.intensity) * t
  })

  const halfW = ROOM_WIDTH / 2
  const halfD = ROOM_DEPTH / 2
  const doorW = DOOR_WIDTH / 2

  return (
    <group position={[0, 0, centerZ]}>
      {/* Side walls */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * halfW, ROOM_HEIGHT / 2, 0]}
          rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          material={materials.wall}
          receiveShadow
        >
          <planeGeometry args={[ROOM_DEPTH, ROOM_HEIGHT]} />
        </mesh>
      ))}

      {/* Dark dado along both walls */}
      {[-1, 1].map((side) => (
        <mesh
          key={`skirt${side}`}
          position={[side * (halfW - 0.015), 0.62, 0]}
          rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          material={materials.skirt}
        >
          <planeGeometry args={[ROOM_DEPTH, 1.24]} />
        </mesh>
      ))}

      {/* Wall ribs: shallow steel pilasters that give the plaster a rhythm. */}
      {[-1, 1].map((side) =>
        [-1, 0, 1].map((slot) => (
          <mesh
            key={`rib${side}${slot}`}
            position={[side * (halfW - 0.03), ROOM_HEIGHT / 2, slot * (ROOM_DEPTH / 3.4)]}
            material={materials.frame}
          >
            <boxGeometry args={[0.06, ROOM_HEIGHT - 0.7, 0.16]} />
          </mesh>
        ))
      )}

      {/* Horizontal reveal line at picture height on both walls. */}
      {[-1, 1].map((side) => (
        <mesh
          key={`rail${side}`}
          position={[side * (halfW - 0.02), 3.28, 0]}
          rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          material={materials.frame}
        >
          <planeGeometry args={[ROOM_DEPTH, 0.035]} />
        </mesh>
      ))}

      {/* Back wall, split around the doorway */}
      <group position={[0, 0, -halfD]}>
        {[-1, 1].map((side) => (
          <mesh
            key={`back${side}`}
            position={[side * (doorW + (halfW - doorW) / 2), ROOM_HEIGHT / 2, 0]}
            material={materials.wall}
            receiveShadow
          >
            <planeGeometry args={[halfW - doorW, ROOM_HEIGHT]} />
          </mesh>
        ))}
        <mesh
          position={[0, (ROOM_HEIGHT + DOOR_HEIGHT) / 2, 0]}
          material={materials.wall}
          receiveShadow
        >
          <planeGeometry args={[doorW * 2, ROOM_HEIGHT - DOOR_HEIGHT]} />
        </mesh>

        {/* Steel portal around the door */}
        {[-1, 1].map((side) => (
          <mesh
            key={`jamb${side}`}
            position={[side * (doorW + 0.07), DOOR_HEIGHT / 2, 0.05]}
            material={materials.frame}
          >
            <boxGeometry args={[0.14, DOOR_HEIGHT, 0.18]} />
          </mesh>
        ))}
        <mesh position={[0, DOOR_HEIGHT + 0.07, 0.05]} material={materials.frame}>
          <boxGeometry args={[doorW * 2 + 0.28, 0.14, 0.18]} />
        </mesh>

        {/* Room plaque above the door */}
        <mesh position={[0, 4.98, 0.03]} material={materials.plaque}>
          <planeGeometry args={[5.4, 1.35]} />
        </mesh>
      </group>

      {/* Ceiling */}
      <mesh position={[0, ROOM_HEIGHT, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.ceil}>
        <planeGeometry args={[ROOM_WIDTH, ROOM_DEPTH]} />
      </mesh>

      {/* Recessed light coffer */}
      <group position={[0, ROOM_HEIGHT - 0.06, 0]}>
        {[-1, 1].map((side) => (
          <mesh key={`cx${side}`} position={[side * 1.44, 0.05, 0]} material={materials.frame}>
            <boxGeometry args={[0.1, 0.26, 7.4]} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh key={`cz${side}`} position={[0, 0.05, side * 3.7]} material={materials.frame}>
            <boxGeometry args={[2.98, 0.26, 0.1]} />
          </mesh>
        ))}
        <mesh position={[0, -0.07, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.lamp}>
          <planeGeometry args={[2.78, 7.2]} />
        </mesh>
      </group>

      {/* Lampu selalu terpasang: memasang/melepas pointLight mengubah jumlah
          lampu scene dan memaksa three.js mengompilasi ulang semua shader
          (bekuan multi-detik di GPU lemah saat melintasi ruang). Intensitas
          dianimasikan lewat rig per frame — ruang meredup tetap bekerja. */}
      <pointLight
        ref={lamp}
        position={[0, ROOM_HEIGHT - 0.9, 0]}
        color="#ffe7c6"
        intensity={0}
        distance={24}
        decay={2}
      />
      {quality.roomWash && (
        <pointLight
          ref={wash}
          position={[0, 2.2, -halfD + 1.6]}
          color="#ffcf9c"
          intensity={0}
          distance={12}
          decay={2}
        />
      )}
    </group>
  )
}
