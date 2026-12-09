import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { ROOM_DEPTH, ROOM_WIDTH, roomCenterZ } from '../../showroom/cameraPlan'
import { quality } from '../../showroom/quality'
import {
  makeDustTexture,
  makeLetteringTexture,
  makePosterTexture,
  makePrintTexture,
  makeStencilTexture,
} from './textures'

/**
 * Ornamen showroom: properti per ruang, stanchion, sorot dinding, dan debu.
 * Semua geometri berupa satu unit shape per jenis lalu di-instance dengan
 * matriks — seluruh isi tiga ruang tetap beberapa draw call, tanpa light baru
 * dan tanpa pass post-processing baru.
 *
 * Bioskopnya tetap: mobil dan properti tidak bergerak sendiri supaya
 * pantulan lantai yang dibekukan (FrozenReflectorMaterial) tetap akurat.
 * Yang bergerak hanya debu (rotasi grup, tanpa update vertex) dan napas
 * lampu ruang (di Room.jsx).
 */

/* ---------- material: dibuat sekali untuk seluruh halaman ---------- */
let shared = null
function sharedAssets() {
  if (shared) return shared
  shared = {
    steel: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#332d26'),
      roughness: 0.34,
      metalness: 0.88,
    }),
    dark: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#14120f'),
      roughness: 0.62,
      metalness: 0.35,
    }),
    velvet: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#5b1c20'),
      roughness: 0.96,
      metalness: 0.02,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#121110'),
      roughness: 0.94,
      metalness: 0.04,
    }),
    paint: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7e2a21'),
      roughness: 0.55,
      metalness: 0.24,
    }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe6c2'), toneMapped: false }),
    // Geometri unit: skala lewat matriks instance, bukan geometry baru.
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
    cone: new THREE.ConeGeometry(0.5, 1, 10, 1, true),
    torus: new THREE.TorusGeometry(0.5, 0.17, 7, 18),
  }
  return shared
}

/* ---------- pembangun matriks ---------- */
const Y_AXIS = new THREE.Vector3(0, 1, 0)
const tmpDir = new THREE.Vector3()
const tmpA = new THREE.Vector3()
const tmpB = new THREE.Vector3()
const tmpQ = new THREE.Quaternion()
const tmpE = new THREE.Euler()
const tmpP = new THREE.Vector3()
const tmpS = new THREE.Vector3()

function place(x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  tmpE.set(rx, ry, rz)
  tmpQ.setFromEuler(tmpE)
  return new THREE.Matrix4().compose(
    tmpP.set(x, y, z),
    tmpQ,
    tmpS.set(sx, sy, sz)
  )
}

/** Batang dari titik a ke b, memakai cylinder unit (tinggi 1). */
function span(a, b, radius) {
  tmpA.set(a[0], a[1], a[2])
  tmpB.set(b[0], b[1], b[2])
  tmpDir.subVectors(tmpB, tmpA)
  const length = tmpDir.length()
  tmpQ.setFromUnitVectors(Y_AXIS, tmpDir.normalize())
  return new THREE.Matrix4().compose(
    tmpP.copy(tmpA).add(tmpB).multiplyScalar(0.5),
    tmpQ,
    tmpS.set(radius * 2, length, radius * 2)
  )
}

const ring = (cx, cz, radius, deg) => {
  const a = (deg * Math.PI) / 180
  return [cx + Math.cos(a) * radius, 0, cz + Math.sin(a) * radius]
}

/* ---------- isi properti per ruang ---------- */
function buildRoom(index) {
  const cz = roomCenterZ(index)
  const halfW = ROOM_WIDTH / 2
  const halfD = ROOM_DEPTH / 2
  const steel = []
  const dark = []
  const velvet = []
  const rubber = []
  const paint = []
  const cones = []
  const glow = []

  /* Stanchion + tali velvet di belakang mobil (busur terbuka ke kamera,
     jadi mobil tetap terlihat utuh dari sisi masuk). */
  const posts = []
  for (let i = 0; i < 5; i += 1) {
    const [x, , z] = ring(0, cz, 3.55, 200 + i * 35)
    posts.push([x, z])
    steel.push(place(x, 0.016, z, 0.34, 0.032, 0.34))
    steel.push(place(x, 0.47, z, 0.036, 0.9, 0.036))
    steel.push(place(x, 0.93, z, 0.075, 0.05, 0.075))
  }
  for (let i = 0; i < posts.length - 1; i += 1) {
    velvet.push(span([posts[i][0], 0.82, posts[i][1]], [posts[i + 1][0], 0.82, posts[i + 1][1]], 0.014))
  }

  /* Sorot dinding: lengan pendek dari dinding + kepala lampu emissive
     (bloom yang sudah ada yang membuatnya menyala, tanpa pointLight baru). */
  for (const side of [-1, 1]) {
    steel.push(place(side * (halfW - 0.27), 5.0, cz - 2.4, 0.52, 0.06, 0.06))
    steel.push(place(side * (halfW - 0.5), 4.99, cz - 2.4, 0.06, 0.14, 0.06))
    glow.push(place(side * (halfW - 0.52), 4.9, cz - 2.4, 0.3, 0.12, 0.3))
  }

  if (index === 0) {
    /* Ruang 01 — garasi: tumpukan ban, troli alat, jerigen. */
    const tx = -halfW + 1.9
    const tz = cz - halfD + 5.4
    for (let i = 0; i < 4; i += 1) {
      rubber.push(place(tx, 0.1 + i * 0.26, tz, 0.78, 0.78, 0.78, Math.PI / 2, 0, (i % 2) * 0.22))
    }
    // Troli alat: dua rak + empat kaki + pegangan.
    const ux = halfW - 2.0
    const uz = cz - halfD + 6.0
    for (const y of [0.34, 0.72]) steel.push(place(ux, y, uz, 1.0, 0.05, 0.62))
    for (const dx of [-0.44, 0.44]) {
      for (const dz of [-0.26, 0.26]) {
        steel.push(place(ux + dx, 0.2, uz + dz, 0.055, 0.4, 0.055))
        dark.push(place(ux + dx, 0.05, uz + dz, 0.13, 0.1, 0.13))
      }
    }
    steel.push(place(ux, 0.94, uz - 0.32, 0.06, 0.5, 0.06, 0.5))
    steel.push(place(ux, 1.14, uz - 0.44, 0.06, 0.06, 0.3))
    // Jerigen.
    paint.push(place(ux - 0.5, 0.22, uz + 1.35, 0.34, 0.44, 0.24))
    dark.push(place(ux - 0.5, 0.47, uz + 1.35, 0.1, 0.06, 0.1))
    // Bangku panjang di dinding lain.
    steel.push(place(-halfW + 1.6, 0.44, cz + 4.6, 0.5, 0.07, 2.0))
    for (const dz of [-0.75, 0.75]) {
      steel.push(place(-halfW + 1.6, 0.21, cz + 4.6 + dz, 0.44, 0.42, 0.07))
    }
  }

  if (index === 1) {
    /* Ruang 02 — museum bersih: pedestal, bingkai cetak, bangku. */
    const px = -halfW + 2.0
    const pz = cz - halfD + 5.0
    steel.push(place(px, 0.52, pz, 0.62, 1.04, 0.62))
    steel.push(place(px, 1.06, pz, 0.78, 0.05, 0.78))
    glow.push(place(px, 1.12, pz, 0.2, 0.02, 0.2))
    steel.push(place(-halfW + 1.8, 0.44, cz + 5.0, 0.46, 0.07, 1.9))
    for (const dz of [-0.7, 0.7]) {
      steel.push(place(-halfW + 1.8, 0.21, cz + 5.0 + dz, 0.42, 0.42, 0.06))
    }
  }

  if (index === 2) {
    /* Ruang 03 — galeri retro: kerucut lalin, bangku. */
    const ux = halfW - 2.2
    const uz = cz - halfD + 5.0
    cones.push(place(ux, 0.26, uz, 0.44, 0.52, 0.44))
    dark.push(place(ux, 0.02, uz, 0.5, 0.04, 0.5))
    cones.push(place(ux - 0.75, 0.26, uz - 0.5, 0.44, 0.52, 0.44))
    dark.push(place(ux - 0.75, 0.02, uz - 0.5, 0.5, 0.04, 0.5))
    steel.push(place(-halfW + 1.7, 0.44, cz - 4.6, 0.48, 0.07, 2.0))
    for (const dz of [-0.78, 0.78]) {
      steel.push(place(-halfW + 1.7, 0.21, cz - 4.6 + dz, 0.44, 0.42, 0.07))
    }
  }

  return { cz, steel, dark, velvet, rubber, paint, cones, glow }
}

/* ---------- instanced mesh ---------- */
function Instances({ geometry, material, matrices }) {
  const ref = useRef(null)

  // Layout effect: matriks terpasang sebelum frame pertama, jadi tidak ada
  // satu frame pun yang menampilkan semua instance menumpuk di titik nol.
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    for (let i = 0; i < matrices.length; i += 1) mesh.setMatrixAt(i, matrices[i])
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [matrices])

  return <instancedMesh ref={ref} args={[geometry, material, matrices.length]} />
}

/* ---------- debu: satu Points per ruang, melayang pelan ---------- */
function Dust({ centerZ }) {
  const group = useRef(null)

  const geometry = useMemo(() => {
    // PRNG deterministik: pola debu sama tiap mount, tanpa Math.random
    // (aturan render React harus murni).
    let seed = 0x9e3779b9
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const count = 48
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      // Hanya paruh belakang ruang: butiran tidak pernah lewat dekat kamera
      // (di dekat lensa, sprite titik membesar jadi kotak yang mengganggu).
      const angle = rand() * Math.PI * 2
      const radius = 2.6 + Math.sqrt(rand()) * 3.0
      positions[i * 3] = Math.cos(angle) * radius
      positions[i * 3 + 1] = 0.6 + rand() * 2.6
      positions[i * 3 + 2] = Math.sin(angle) * radius - 4.6
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return g
  }, [])

  const texture = useMemo(() => makeDustTexture(), [])
  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: new THREE.Color('#d8ccb6'),
        map: texture,
        size: 0.05,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.38,
        alphaTest: 0.02,
        depthWrite: false,
      }),
    [texture]
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
      texture.dispose()
    },
    [geometry, material, texture]
  )

  // Geser seluruh awan sedikit: tiap butir mengambang tanpa update vertex.
  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (!group.current) return
    group.current.position.x = Math.sin(t * 0.07 + centerZ * 0.4) * 0.12
    group.current.position.y = Math.sin(t * 0.11 + centerZ * 0.7) * 0.07
  })

  return (
    <group ref={group} position={[0, 0, centerZ]}>
      <points geometry={geometry} material={material} />
    </group>
  )
}

/* ---------- papan dinding ---------- */
function WallPlane({ texture, position, rotation, size, opacity = 1, color = '#ffffff', fog = true }) {
  useEffect(() => () => texture.dispose?.(), [texture])
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshBasicMaterial
        map={texture}
        transparent={opacity < 1}
        opacity={opacity}
        color={color}
        depthWrite={false}
        toneMapped={false}
        fog={fog}
      />
    </mesh>
  )
}

export default function Ornaments({ tier }) {
  const assets = useMemo(() => sharedAssets(), [])
  const rooms = useMemo(() => [0, 1, 2].map(buildRoom), [])

  // Satu daftar gabungan untuk seluruh ruang: satu draw call per jenis.
  const merged = useMemo(() => {
    const acc = { steel: [], dark: [], velvet: [], rubber: [], paint: [], cones: [], glow: [] }
    for (const room of rooms) {
      for (const key of Object.keys(acc)) acc[key].push(...room[key])
    }
    return acc
  }, [rooms])

  const numbers = useMemo(
    () => [makeStencilTexture('01'), makeStencilTexture('02'), makeStencilTexture('03')],
    []
  )
  const print = useMemo(() => makePrintTexture(), [])
  const poster = useMemo(() => makePosterTexture(), [])
  const lettering = useMemo(
    () => makeLetteringTexture(['Night Garage', 'A private collection', 'est. in the browser']),
    []
  )

  const atmosphere = quality.propsAtmosphere && tier < 3

  return (
    <group>
      <Instances geometry={assets.box} material={assets.steel} matrices={merged.steel} />
      <Instances geometry={assets.box} material={assets.dark} matrices={merged.dark} />
      <Instances geometry={assets.cyl} material={assets.velvet} matrices={merged.velvet} />
      <Instances geometry={assets.torus} material={assets.rubber} matrices={merged.rubber} />
      <Instances geometry={assets.box} material={assets.paint} matrices={merged.paint} />
      <Instances geometry={assets.cone} material={assets.paint} matrices={merged.cones} />
      <Instances geometry={assets.box} material={assets.glow} matrices={merged.glow} />

      {atmosphere &&
        rooms.map((room) => <Dust key={`dust-${room.cz}`} centerZ={room.cz} />)}

      {/* Nomor ruang di dinding samping + stensil lantai di dekat pintu. */}
      {rooms.map((room, index) => (
        <group key={`mark-${room.cz}`}>
          <WallPlane
            texture={numbers[index]}
            position={[-(ROOM_WIDTH / 2) + 0.055, 2.75, room.cz - 1.5]}
            rotation={[0, Math.PI / 2, 0]}
            size={[1.9, 1.9]}
            opacity={0.42}
            color="#8a8378"
          />
          <WallPlane
            texture={numbers[index]}
            position={[0, 0.007, room.cz - 5.6]}
            rotation={[-Math.PI / 2, 0, 0]}
            size={[1.8, 1.8]}
            opacity={0.36}
            color="#7d766c"
          />
        </group>
      ))}

      {/* Cetak arsip ruang 02 dan poster ruang 03, menempel di dinding. */}
      <WallPlane
        texture={print}
        position={[-(ROOM_WIDTH / 2) + 0.06, 3.05, roomCenterZ(1) + 2.6]}
        rotation={[0, Math.PI / 2, 0]}
        size={[2.0, 1.5]}
        color="#8b8478"
      />
      <WallPlane
        texture={poster}
        position={[ROOM_WIDTH / 2 - 0.06, 3.0, roomCenterZ(2) - 2.2]}
        rotation={[0, -Math.PI / 2, 0]}
        size={[1.5, 2.0]}
        color="#8b8478"
      />

      {/* Ujung lorong: panel gelap menutup pintu terakhir, lalu lettering
          di atasnya. Bebas fog supaya terbaca sebagai tanda dari jauh —
          tanpa ini tulisan di 50 m larut total ke kabut. */}
      <mesh position={[0, 2.05, roomCenterZ(2) - ROOM_DEPTH / 2 - 0.01]}>
        <planeGeometry args={[5.4, 4.1]} />
        <meshBasicMaterial color="#0b0a09" fog={false} />
      </mesh>
      <WallPlane
        texture={lettering}
        position={[0, 2.85, roomCenterZ(2) - ROOM_DEPTH / 2 + 0.06]}
        rotation={[0, 0, 0]}
        size={[4.6, 4.6]}
        opacity={0.85}
        color="#8f887c"
        fog={false}
      />
    </group>
  )
}
