import { SECTIONS } from './sections'

/**
 * Tata letak koridor. Ruang berjajar sepanjang -Z; dinding belakang setiap
 * ruang berfungsi sebagai dinding depan ruang berikutnya, dengan satu pintu di
 * tengah. Kamera berjalan dari ambang ruang 0 menuju ruang 1 dan 2.
 */
export const ROOM_SPACING = 18
export const ROOM_WIDTH = 15
export const ROOM_HEIGHT = 6.4
export const ROOM_DEPTH = 18
export const DOOR_WIDTH = 5.4
export const DOOR_HEIGHT = 4.1

export const roomCenterZ = (index) => -ROOM_SPACING * index - ROOM_DEPTH / 2
export const roomFrontZ = (index) => -ROOM_SPACING * index
export const roomBackZ = (index) => -ROOM_SPACING * (index + 1)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const smooth = (t) => t * t * (3 - 2 * t)
const lerp = (a, b, t) => a + (b - a) * t
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

const V = (pos, target) => ({ pos, target })

/** Kamera pembuka: di dalam ruang pertama, tiga perempat ke arah mobil. */
export const HERO_POSE = V([2.9, 1.75, -4.0], [0, 1.15, roomCenterZ(0)])

/** Camera tepat di ambang pintu sebuah ruang, melihat ke dalam. */
export function approachPose(index) {
  return V([0, 1.75, roomFrontZ(index) + 3.4], [0, 1.05, roomCenterZ(index)])
}

/** Kamera di dalam ruang, tiga perempat ke arah mobil. */
export function insidePose(index) {
  const z = roomCenterZ(index)
  return V([2.85, 1.7, z + 6.0], [0, 0.98, z])
}

/** Push-in lambat di dalam ruang: sedikit mendekat dan menepi. */
export function pushPose(index) {
  const z = roomCenterZ(index)
  return V([2.5, 1.62, z + 4.8], [0, 0.94, z - 0.4])
}

/** Pandangan lebar ruang terakhir untuk penutup. */
export function widePose(index) {
  const z = roomCenterZ(index)
  return V([5.9, 2.05, z + 5.6], [0, 1.0, z])
}

/** Pandangan tabel build: mobil ke kiri, tabel di kanan. */
export function buildPose(index) {
  const z = roomCenterZ(index)
  return V([4.4, 1.92, z + 4.6], [1.75, 1.2, z])
}

/** Rute kamera per section, dihitung dari progress lokal section (0..1). */
function poseInSection(section, local) {
  if (section.kind === 'hero') {
    // Dari ambang ke dalam ruang pertama; berakhir persis di insidePose(0).
    const t = smooth(clamp(local, 0, 1))
    const end = insidePose(0)
    return {
      pos: lerp3(HERO_POSE.pos, end.pos, t),
      target: lerp3(HERO_POSE.target, end.target, t),
      room: 0,
    }
  }

  if (section.kind === 'room') {
    const index = section.room

    if (index === 0) {
      // Ruang pertama sudah di depan kamera sejak hero; cukup mendekat pelan.
      const from = insidePose(0)
      const to = pushPose(0)
      const t = smooth(clamp(local, 0, 1))
      return {
        pos: lerp3(from.pos, to.pos, t),
        target: lerp3(from.target, to.target, t),
        room: 0,
      }
    }

    // Mulai dari dalam ruang sebelumnya, berjalan ke ambang pintu, lalu masuk
    // dan menepi. Awal section = akhir section sebelumnya, jadi tanpa snap.
    const from = pushPose(index - 1)
    const door = approachPose(index)
    const inside = insidePose(index)

    if (local < 0.55) {
      const k = smooth(clamp(local / 0.55, 0, 1))
      return {
        pos: lerp3(from.pos, door.pos, k),
        target: lerp3(from.target, door.target, k),
        room: k < 0.72 ? index - 1 : index,
      }
    }

    const k = smooth(clamp((local - 0.55) / 0.45, 0, 1))
    return {
      pos: lerp3(door.pos, inside.pos, k),
      target: lerp3(door.target, inside.target, k),
      room: index,
    }
  }

  const { prev, next } = neighbours(section.id)

  if (section.kind === 'terms') {
    // Berjalan dari dalam ruang 2 menuju ambang pintu ruang 3.
    const from = insidePose(prev)
    const to = approachPose(next)
    const t = smooth(clamp(local, 0, 1))
    return {
      pos: lerp3(from.pos, to.pos, t),
      target: lerp3(from.target, to.target, t),
      room: t < 0.55 ? prev : next,
    }
  }

  if (section.kind === 'builds') {
    const from = insidePose(prev)
    const to = buildPose(prev)
    const t = smooth(clamp(local, 0, 1))
    return {
      pos: lerp3(from.pos, to.pos, t),
      target: lerp3(from.target, to.target, t),
      room: prev,
    }
  }

  // CTA: tarik diri ke pandangan lebar ruang terakhir.
  const from = buildPose(prev)
  const to = widePose(prev)
  const t = smooth(clamp(local, 0, 1))
  return {
    pos: lerp3(from.pos, to.pos, t),
    target: lerp3(from.target, to.target, t),
    room: prev,
  }
}

/**
 * Peta progress halaman (0..1) ke pose kamera. Section dibagi menurut tinggi
 * masing-masing di SECTIONS, jadi kamera tiba di tiap ruang tepat saat label
 * ruang itu tampil.
 */
export function cameraPoseAt(progress) {
  const p = clamp(progress, 0, 1)
  const total = SECTIONS.reduce((sum, s) => sum + s.height, 0)
  let acc = 0

  for (const section of SECTIONS) {
    const start = acc / total
    acc += section.height
    const end = acc / total
    if (p < end || section === SECTIONS[SECTIONS.length - 1]) {
      const local = end > start ? (p - start) / (end - start) : 1
      return { ...poseInSection(section, clamp(local, 0, 1)), sectionId: section.id }
    }
  }

  return { ...HERO_POSE, room: 0, sectionId: SECTIONS[0].id }
}

function neighbours(sectionId) {
  let prev = null
  let next = null
  let seen = false
  for (const section of SECTIONS) {
    if (section.id === sectionId) {
      seen = true
      continue
    }
    if (section.kind !== 'room') continue
    if (!seen) prev = section.room
    else if (next == null) next = section.room
  }
  return { prev, next }
}
