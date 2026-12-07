import carCatalog from '../data/carCatalog.json'
import { getCarById } from '../store/useGarageStore'
import { ROOMS } from './showroomCopy'

export const carName = (carId) => getCarById(carId)?.name ?? carId

export const roomForCar = (carId) => Math.max(0, ROOMS.findIndex((r) => r.carId === carId))

export const ALL_CARS = carCatalog

/** Baris daftar build: nilai dari katalog, bukan state aktif. */
export function buildRows() {
  return ROOMS.map((room) => {
    const car = getCarById(room.carId)
    const defaults = car?.defaults ?? {}
    const parts = { ...defaults.equippedParts }
    const firstOf = (slot) => car?.parts?.[slot]?.[0]?.id ?? null
    const bodyPartId = parts.frontBumper ?? firstOf('frontBumper')
    const bodyPart = car?.parts?.frontBumper?.find((p) => p.id === bodyPartId)
    const wheelId = parts.wheels ?? firstOf('wheels')
    const wheelPart = car?.parts?.wheels?.find((p) => p.id === wheelId)

    return {
      number: room.number,
      carId: room.carId,
      name: car?.name ?? room.carId,
      origin: room.origin,
      body: car?.parts?.frontBumper?.length
        ? bodyPart?.name ?? 'Standard'
        : 'Integrated body',
      wheels: wheelPart?.name ?? 'Stock wheels',
      paint: (defaults.bodyColor ?? car?.defaultBodyColor ?? '#888').toUpperCase(),
      paintType: defaults.paintType ?? 'glossy',
      sectionId: room.sectionId,
    }
  })
}
