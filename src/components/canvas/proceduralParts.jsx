import { Color, Shape } from 'three'
import { useMemo } from 'react'
import { PAINT_PRESETS } from '../../store/useGarageStore'

function paintMaterial({ bodyColor, paintType, ...rest }) {
  const preset = PAINT_PRESETS[paintType] || PAINT_PRESETS.glossy
  return (
    <meshPhysicalMaterial
      color={bodyColor}
      metalness={preset.metalness}
      roughness={preset.roughness}
      clearcoat={paintType === 'matte' ? 0 : 0.9}
      clearcoatRoughness={paintType === 'matte' ? 0.85 : 0.08}
      {...rest}
    />
  )
}

/* Profil samping bodi bawah: moncong menukik, dek belakang tinggi. */
function lowerBodyShape() {
  const s = new Shape()
  s.moveTo(2.18, 0.28)
  s.lineTo(2.24, 0.5)
  s.lineTo(2.0, 0.62)
  s.lineTo(1.3, 0.72)
  s.lineTo(0.72, 0.79)
  s.lineTo(-1.35, 0.82)
  s.lineTo(-1.98, 0.78)
  s.lineTo(-2.2, 0.62)
  s.lineTo(-2.2, 0.28)
  s.lineTo(2.18, 0.28)
  return s
}

/* Profil kabin fastback (dipakai untuk greenhouse kaca). */
function cabinShape() {
  const s = new Shape()
  s.moveTo(0.86, 0.8)
  s.lineTo(0.42, 1.13)
  s.lineTo(-0.52, 1.15)
  s.lineTo(-1.18, 1.04)
  s.lineTo(-1.72, 0.8)
  s.lineTo(0.86, 0.8)
  return s
}

/* Konfigurasi extrude geometri bodi. */
const EXTRUDE_BASE = {
  bevelEnabled: true,
  bevelThickness: 0.04,
  bevelSize: 0.04,
  bevelSegments: 2,
  steps: 1,
}

/* ----------------------------- Bodi ----------------------------- */
/**
 * Bodi sport low-poly: siluet wedge dari extrude profil samping,
 * fender tipis, splitter & diffuser GT. Greenhouse (kabin) dirender
 * terpisah oleh <Glass> supaya bisa ditint.
 */
export function BodyShell({ bodyColor, paintType }) {
  const paint = { bodyColor, paintType }

  const lower = useMemo(() => lowerBodyShape(), [])
  const cabin = useMemo(() => cabinShape(), [])

  return (
    <group>
      {/* Bodi bawah hasil extrude profil samping (bukan kotak) */}
      <mesh castShadow receiveShadow rotation={[0, -Math.PI / 2, 0]} position={[0.9, 0, 0]}>
        <extrudeGeometry args={[lower, { ...EXTRUDE_BASE, depth: 1.8 }]} />
        {paintMaterial(paint)}
      </mesh>

      {/* Kabin fastback (panel dicat) */}
      <mesh castShadow receiveShadow rotation={[0, -Math.PI / 2, 0]} position={[0.65, 0, 0]}>
        <extrudeGeometry args={[cabin, { ...EXTRUDE_BASE, depth: 1.3 }]} />
        {paintMaterial(paint)}
      </mesh>

      {/* Fender tipis di atas roda */}
      {[-0.9, 0.9].map((x) => (
        <mesh key={`ff-${x}`} castShadow position={[x, 0.68, 1.26]}>
          <boxGeometry args={[0.08, 0.16, 0.96]} />
          {paintMaterial(paint)}
        </mesh>
      ))}
      {[-0.94, 0.94].map((x) => (
        <mesh key={`rf-${x}`} castShadow position={[x, 0.72, -1.32]}>
          <boxGeometry args={[0.08, 0.2, 1.06]} />
          {paintMaterial(paint)}
        </mesh>
      ))}

      {/* Side intake gelap */}
      {[-0.94, 0.94].map((x) => (
        <mesh key={`si-${x}`} position={[x, 0.5, -0.4]}>
          <boxGeometry args={[0.05, 0.18, 0.66]} />
          <meshStandardMaterial color="#08080a" roughness={0.6} />
        </mesh>
      ))}

      {/* Splitter depan carbon */}
      <mesh position={[0, 0.26, 2.24]} castShadow>
        <boxGeometry args={[1.8, 0.04, 0.32]} />
        <meshStandardMaterial color="#0c0c0e" metalness={0.4} roughness={0.5} />
      </mesh>

      {/* Diffuser belakang carbon + sirip */}
      <mesh position={[0, 0.26, -2.18]} castShadow>
        <boxGeometry args={[1.76, 0.04, 0.28]} />
        <meshStandardMaterial color="#0c0c0e" metalness={0.4} roughness={0.5} />
      </mesh>
      {[-0.6, -0.2, 0.2, 0.6].map((x) => (
        <mesh key={`fin-${x}`} position={[x, 0.38, -2.16]}>
          <boxGeometry args={[0.05, 0.2, 0.24]} />
          <meshStandardMaterial color="#0c0c0e" roughness={0.55} />
        </mesh>
      ))}
    </group>
  )
}

/* ----------------------------- Kaca ----------------------------- */
/** Panel kaca tipis yang menempel di permukaan kabin fastback. */
export function Glass({ windowTint }) {
  const clear = new Color('#4f6f7a')
  const dark = new Color('#05070a')
  const tintColor = clear.clone().lerp(dark, 0.35 + windowTint * 0.65)
  const mat = (
    <meshPhysicalMaterial
      color={tintColor}
      roughness={0.06}
      metalness={0.15}
      clearcoat={1}
      clearcoatRoughness={0.04}
      envMapIntensity={1.4}
    />
  )

  return (
    <group>
      {/* Kaca depan: menempel pada segmen A-B kabin */}
      <mesh position={[0, 0.978, 0.652]} rotation={[0.6435, 0, 0]}>
        <boxGeometry args={[1.2, 0.02, 0.56]} />
        {mat}
      </mesh>

      {/* Kaca belakang: menempel pada segmen D-E kabin */}
      <mesh position={[0, 0.92, -1.45]} rotation={[-0.419, 0, 0]}>
        <boxGeometry args={[1.16, 0.02, 0.58]} />
        {mat}
      </mesh>

      {/* Jendela samping kiri & kanan */}
      {[-0.705, 0.705].map((x) => (
        <mesh key={x} position={[x, 0.975, -0.36]}>
          <boxGeometry args={[0.02, 0.26, 1.0]} />
          {mat}
        </mesh>
      ))}
    </group>
  )
}

/* --------------------------- Lampu ------------------------------ */
export function Headlights({ headlightsOn }) {
  return (
    <group>
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.53, 2.19]} rotation={[-0.46, 0, 0]}>
          <boxGeometry args={[0.34, 0.08, 0.05]} />
          <meshStandardMaterial
            color="#eaf6ff"
            emissive="#dff2ff"
            emissiveIntensity={headlightsOn ? 2.4 : 0.12}
          />
        </mesh>
      ))}
      {headlightsOn &&
        [-0.55, 0.55].map((x) => (
          <spotLight
            key={`beam-${x}`}
            position={[x, 0.53, 2.3]}
            target-position={[x, 0.05, 7]}
            angle={0.45}
            penumbra={0.85}
            distance={14}
            intensity={9}
            color="#dff2ff"
          />
        ))}
    </group>
  )
}

export function Taillights() {
  return (
    <group>
      {/* Light bar penuh, khas mobil konsep */}
      <mesh position={[0, 0.7, -2.18]}>
        <boxGeometry args={[1.5, 0.07, 0.05]} />
        <meshStandardMaterial color="#3a0008" emissive="#ff1a2e" emissiveIntensity={1.3} />
      </mesh>
      {[-0.62, 0.62].map((x) => (
        <mesh key={x} position={[x, 0.57, -2.18]}>
          <boxGeometry args={[0.26, 0.12, 0.05]} />
          <meshStandardMaterial color="#3a0008" emissive="#ff1a2e" emissiveIntensity={1.1} />
        </mesh>
      ))}
    </group>
  )
}

/* -------------------------- Bumper ----------------------------- */
export function FrontBumper({ variantId, bodyColor, paintType }) {
  const isVertex = /vertex/i.test(variantId)
  const isNismo = /nismo/i.test(variantId)

  return (
    <group position={[0, 0.42, 2.14]}>
      <mesh castShadow position={[0, 0, 0]}>
        <boxGeometry args={[1.76, 0.3, 0.3]} />
        {paintMaterial({ bodyColor, paintType })}
      </mesh>
      {/* Intake tengah */}
      <mesh position={[0, -0.04, 0.16]}>
        <boxGeometry args={[1.0, 0.16, 0.04]} />
        <meshStandardMaterial color="#08080a" roughness={0.7} />
      </mesh>
      {/* Side intakes */}
      {[-0.62, 0.62].map((x) => (
        <mesh key={x} position={[x, -0.05, 0.16]}>
          <boxGeometry args={[0.28, 0.12, 0.04]} />
          <meshStandardMaterial color="#08080a" roughness={0.7} />
        </mesh>
      ))}
      {isVertex && (
        <mesh position={[0, -0.15, 0.16]} castShadow>
          <boxGeometry args={[1.9, 0.05, 0.34]} />
          <meshStandardMaterial color="#0c0c0e" roughness={0.5} />
        </mesh>
      )}
      {isNismo && (
        <>
          {[-0.8, 0.8].map((x) => (
            <mesh key={x} position={[x, 0.0, 0.2]} rotation={[0.2, 0.25 * Math.sign(x), 0]}>
              <boxGeometry args={[0.22, 0.035, 0.26]} />
              <meshStandardMaterial color="#0c0c0e" roughness={0.45} />
            </mesh>
          ))}
        </>
      )}
    </group>
  )
}

export function RearBumper({ variantId, bodyColor, paintType }) {
  const isDiffuser = /diffuser/i.test(variantId)
  return (
    <group position={[0, 0.42, -2.12]}>
      <mesh castShadow>
        <boxGeometry args={[1.76, 0.3, 0.26]} />
        {paintMaterial({ bodyColor, paintType })}
      </mesh>
      {isDiffuser &&
        [-0.55, -0.2, 0.2, 0.55].map((x) => (
          <mesh key={x} position={[x, -0.12, 0.14]} rotation={[0.1, 0, 0]}>
            <boxGeometry args={[0.05, 0.18, 0.3]} />
            <meshStandardMaterial color="#0c0c0e" roughness={0.55} />
          </mesh>
        ))}
    </group>
  )
}

/* -------------------------- Side Skirt ------------------------- */
export function SideSkirt({ variantId, bodyColor, paintType }) {
  const isAero = /aero/i.test(variantId)
  return (
    <group>
      {[-0.93, 0.93].map((x) => (
        <mesh key={x} castShadow position={[x, 0.3, -0.05]}>
          <boxGeometry args={[isAero ? 0.14 : 0.08, isAero ? 0.16 : 0.1, 2.2]} />
          {isAero ? (
            paintMaterial({ bodyColor, paintType })
          ) : (
            <meshStandardMaterial color="#141418" roughness={0.7} />
          )}
        </mesh>
      ))}
    </group>
  )
}

/* ---------------------------- Spion ---------------------------- */
export function Mirrors({ variantId, bodyColor, paintType }) {
  const isAero = /aero/i.test(variantId)
  return (
    <group>
      {[-1.0, 1.0].map((x) => (
        <group key={x} position={[x, 0.86, 0.68]}>
          {/* Stalk */}
          <mesh position={[x > 0 ? -0.05 : 0.05, -0.03, 0]}>
            <boxGeometry args={[0.12, 0.03, 0.04]} />
            <meshStandardMaterial color="#111" roughness={0.6} />
          </mesh>
          {/* Housing */}
          <mesh castShadow rotation={[0, 0, x > 0 ? -0.18 : 0.18]}>
            <boxGeometry args={[isAero ? 0.13 : 0.2, 0.07, isAero ? 0.15 : 0.11]} />
            {paintMaterial({ bodyColor, paintType })}
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* --------------------------- Spoiler --------------------------- */
export function Spoiler({ variantId, bodyColor, paintType }) {
  if (!variantId || /none/i.test(variantId)) return null

  const isDucktail = /ducktail/i.test(variantId)

  if (isDucktail) {
    return (
      <mesh castShadow position={[0, 0.86, -1.9]} rotation={[-0.3, 0, 0]}>
        <boxGeometry args={[1.5, 0.05, 0.32]} />
        {paintMaterial({ bodyColor, paintType })}
      </mesh>
    )
  }

  // GT Wing: dua upright + plat sayap yang melengkung
  return (
    <group position={[0, 0.94, -1.94]}>
      {[-0.58, 0.58].map((x) => (
        <mesh key={x} position={[x, 0, 0]} castShadow>
          <boxGeometry args={[0.05, 0.24, 0.18]} />
          <meshStandardMaterial color="#0c0c0e" roughness={0.45} metalness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.2, -0.02]} rotation={[0.12, 0, 0]} castShadow>
        <boxGeometry args={[1.56, 0.04, 0.42]} />
        <meshStandardMaterial color="#121214" metalness={0.35} roughness={0.4} />
      </mesh>
      {/* Endplate */}
      {[-0.79, 0.79].map((x) => (
        <mesh key={x} position={[x, 0.2, -0.02]} rotation={[0.12, 0, 0]}>
          <boxGeometry args={[0.02, 0.14, 0.44]} />
          <meshStandardMaterial color="#0c0c0e" roughness={0.5} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------ Render part berdasarkan slot ---------------- */
export function ProceduralPart({ slot, variantId, opts }) {
  switch (slot) {
    case 'frontBumper':
      return <FrontBumper variantId={variantId} {...opts} />
    case 'rearBumper':
      return <RearBumper variantId={variantId} {...opts} />
    case 'sideSkirt':
      return <SideSkirt variantId={variantId} {...opts} />
    case 'mirrors':
      return <Mirrors variantId={variantId} {...opts} />
    case 'spoiler':
      return <Spoiler variantId={variantId} {...opts} />
    default:
      return null
  }
}
