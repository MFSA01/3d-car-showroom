/**
 * Section layout of the gallery. Heights are expressed in vh and map scroll
 * progress to a camera room, mirroring the reference walk-through rhythm.
 *
 * kind: 'hero' | 'room' | 'terms' | 'builds' | 'cta'
 */
export const SECTIONS = [
  { id: 's-hero', kind: 'hero', height: 200 },
  { id: 's-room-1', kind: 'room', height: 190, room: 0 },
  { id: 's-room-2', kind: 'room', height: 175, room: 1 },
  { id: 's-terms', kind: 'terms', height: 150 },
  { id: 's-room-3', kind: 'room', height: 195, room: 2 },
  { id: 's-builds', kind: 'builds', height: 135 },
  { id: 's-cta', kind: 'cta', height: 165 },
]

export const ROOM_SECTIONS = SECTIONS.filter((s) => s.kind === 'room')

/** Total scrollable height in viewport units. */
export const TOTAL_VH = SECTIONS.reduce((sum, s) => sum + s.height, 0)

/** Progress (0..1) at which each section's top edge sits. */
export function sectionOffsets() {
  let acc = 0
  return SECTIONS.map((s) => {
    const start = acc
    acc += s.height
    return { ...s, startVh: start, endVh: acc }
  })
}

export const SECTION_LIST = sectionOffsets()
