import carCatalog from '../data/carCatalog.json'
import { captureScene } from './captureApi'
import {
  getCarById,
  resolveCarId,
  supportsCategory,
  useGarageStore,
} from '../store/useGarageStore'

const EXPORT_VERSION = 1

/** Fields that belong to a build and travel with export/import. */
const CONFIG_KEYS = [
  'selectedCarId',
  'equippedParts',
  'partTransforms',
  'bodyColor',
  'paintType',
  'windowTint',
  'wheelColor',
  'headlightsOn',
  'underglowOn',
  'underglowColor',
  'environmentPreset',
]

function pickConfig(state) {
  return Object.fromEntries(CONFIG_KEYS.filter((k) => k in state).map((k) => [k, state[k]]))
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function exportConfig() {
  const state = useGarageStore.getState()
  const car = getCarById(state.selectedCarId)
  const payload = {
    app: 'night-garage',
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    state: pickConfig(state),
  }
  downloadFile(
    `night-garage-${car?.id ?? 'build'}.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  )
  return { ok: true, message: 'Configuration downloaded' }
}

/** Returns { ok, message } so the caller owns the toast. */
export function importConfig(raw) {
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return { ok: false, message: 'That file is not valid JSON' }
  }

  const state = data?.state ?? data
  if (!state || typeof state !== 'object') {
    return { ok: false, message: 'Unrecognised configuration' }
  }

  const incomingCarId = state.selectedCarId
  const mappedCarId = incomingCarId ? resolveCarId(incomingCarId) : undefined
  if (mappedCarId && !carCatalog.some((c) => c.id === mappedCarId)) {
    return { ok: false, message: 'That car is not in the collection' }
  }

  const isLegacyCar = !!incomingCarId && mappedCarId !== incomingCarId
  const next = pickConfig(state)
  if (mappedCarId) next.selectedCarId = mappedCarId
  if (isLegacyCar) {
    const target = getCarById(mappedCarId)
    next.equippedParts = { ...(target?.defaults?.equippedParts ?? {}) }
    next.partTransforms = {}
    next.activeCategory = null
  }

  if (next.equippedParts && typeof next.equippedParts !== 'object') delete next.equippedParts
  if (next.partTransforms && typeof next.partTransforms !== 'object') delete next.partTransforms
  if (next.paintType && !['glossy', 'matte', 'metallic'].includes(next.paintType)) {
    delete next.paintType
  }

  const targetCar = getCarById(next.selectedCarId ?? useGarageStore.getState().selectedCarId)
  if (next.activeCategory && !supportsCategory(targetCar, next.activeCategory)) {
    next.activeCategory = null
  }

  useGarageStore.setState(next)
  return { ok: true, message: 'Configuration loaded' }
}

export function readConfigFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(importConfig(String(reader.result ?? '')))
    reader.onerror = () => resolve({ ok: false, message: 'Could not read that file' })
    reader.readAsText(file)
  })
}

export function saveScreenshot() {
  const canvas = document.querySelector('.sr-stage canvas')
  if (!canvas) return { ok: false, message: 'The 3D view is not ready yet' }
  try {
    // Frame dirender segar oleh CaptureBridge; canvas tidak lagi menyimpan
    // buffer antar frame (preserveDrawingBuffer: false).
    const url = captureScene() ?? canvas.toDataURL('image/png')
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const car = getCarById(useGarageStore.getState().selectedCarId)
    const a = document.createElement('a')
    a.href = url
    a.download = `night-garage-${car?.id ?? 'room'}-${stamp}.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
    return { ok: true, message: 'Room saved as PNG' }
  } catch {
    return { ok: false, message: 'Could not save the frame' }
  }
}
