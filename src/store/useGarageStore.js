import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import carCatalog from '../data/carCatalog.json'

/* ------------------------------------------------------------------ *
 * Paint presets — dipakai komponen material (Car_Body_Paint) nanti.
 * ------------------------------------------------------------------ */
export const PAINT_PRESETS = {
  glossy: { metalness: 0.15, roughness: 0.08 },
  matte: { metalness: 0.0, roughness: 0.9 },
  metallic: { metalness: 0.8, roughness: 0.36 },
}

export const PAINT_TYPES = Object.keys(PAINT_PRESETS)

const STORAGE_KEY = 'garage-storage-v1'
const clamp01 = (v) => Math.min(1, Math.max(0, v))

// The tuned R34 is the hero experience; fall back to the first catalog entry.
const fallbackCar = carCatalog.find((c) => c.id === 'nissan_gtr_r34') ?? carCatalog[0] ?? null

/** Old catalog ids that were replaced; still accepted from saved/exported configs. */
export const LEGACY_CAR_IDS = {
  toyota_supra_a80: 'porsche_911_turbo_s',
}

export const resolveCarId = (id) => LEGACY_CAR_IDS[id] ?? id

export const getCarById = (id) =>
  carCatalog.find((c) => c.id === resolveCarId(id)) ?? fallbackCar

export const getEquippedPart = (car, slot, equippedParts) => {
  const partId = equippedParts?.[slot]
  if (!partId) return null
  return car?.parts?.[slot]?.find((p) => p.id === partId) ?? null
}

/** Cars may hide categories they don't support (integrated-body models). */
export const supportsCategory = (car, category) => {
  if (!category) return true
  const list = car?.categories
  return Array.isArray(list) ? list.includes(category) : true
}

/**
 * Gabungkan transform dari JSON dengan override hasil kalibrasi (debug).
 * Return vector array siap dilempar ke <group position rotation scale>.
 */
export const resolveTransform = (part, partTransforms) => {
  const override = (part?.id && partTransforms?.[part.id]) || {}
  return {
    position: override.position ?? part?.position ?? [0, 0, 0],
    rotation: override.rotation ?? part?.rotation ?? [0, 0, 0],
    scale: override.scale ?? part?.scale ?? [1, 1, 1],
  }
}

/** Semua slot otomatis terisi pilihan pertama, lalu ditimpa defaults mobil. */
function buildDefaultEquipped(car) {
  if (!car?.parts) return {}
  const base = Object.fromEntries(
    Object.entries(car.parts).map(([slot, items]) => [slot, items?.[0]?.id ?? null])
  )
  return { ...base, ...(car?.defaults?.equippedParts ?? {}) }
}

/** Ambil nilai default mobil, dengan fallback ke nilai global lama. */
function carDefaults(car) {
  const d = car?.defaults ?? {}
  return {
    bodyColor: d.bodyColor ?? car?.defaultBodyColor ?? '#ff2d55',
    paintType: PAINT_TYPES.includes(d.paintType) ? d.paintType : 'glossy',
    windowTint: clamp01(d.windowTint ?? 0.35),
    wheelColor: d.wheelColor ?? '#c0c4cc',
    headlightsOn: d.headlightsOn ?? false,
    underglowOn: d.underglowOn ?? false,
    underglowColor: d.underglowColor ?? '#00e5ff',
    environmentPreset: d.environmentPreset === 'night' ? 'night' : 'city',
  }
}

/**
 * Snapshot tampilan bawaan sebuah mobil dari katalog — dipakai ruang pamer
 * untuk mobil yang sedang tidak diedit, supaya tiap ruang punya build sendiri.
 */
export function getCarShowcase(car) {
  if (!car) return null
  return {
    ...carDefaults(car),
    equippedParts: buildDefaultEquipped(car),
    partTransforms: {},
    carId: car.id,
  }
}

function buildInitialState(car = fallbackCar) {
  return {
    selectedCarId: car?.id ?? null,
    equippedParts: buildDefaultEquipped(car),
    partTransforms: {},
    ...carDefaults(car),
    activeCategory: null,
    debugCalibration: false,
  }
}

export const useGarageStore = create(
  persist(
    (set, get) => ({
      ...buildInitialState(),

      /* ---- Mobil ---- */
      selectCar: (carId) => {
        const car = getCarById(carId)
        if (!car) return
        const active = get().activeCategory
        set({
          ...buildInitialState(car),
          activeCategory: supportsCategory(car, active) ? active : null,
        })
      },

      /* ---- Part per slot ---- */
      equipPart: (slot, partId) =>
        set((s) => ({
          equippedParts: { ...s.equippedParts, [slot]: partId ?? null },
        })),

      /* ---- Cat & finishing ---- */
      setBodyColor: (bodyColor) => set({ bodyColor }),
      setPaintType: (paintType) =>
        set({ paintType: PAINT_TYPES.includes(paintType) ? paintType : 'glossy' }),
      setWindowTint: (v) => set({ windowTint: clamp01(Number(v) || 0) }),

      /* ---- Velg ---- */
      setWheelColor: (wheelColor) => set({ wheelColor }),

      /* ---- Lampu ---- */
      setHeadlightsOn: (headlightsOn) => set({ headlightsOn: !!headlightsOn }),
      toggleHeadlights: () => set((s) => ({ headlightsOn: !s.headlightsOn })),

      setUnderglowOn: (underglowOn) => set({ underglowOn: !!underglowOn }),
      toggleUnderglow: () => set((s) => ({ underglowOn: !s.underglowOn })),
      setUnderglowColor: (underglowColor) => set({ underglowColor }),

      /* ---- Fokus kamera ---- */
      setActiveCategory: (activeCategory) => {
        if (!supportsCategory(getCarById(get().selectedCarId), activeCategory)) return
        set({ activeCategory })
      },

      /* ---- Lingkungan ---- */
      setEnvironmentPreset: (environmentPreset) =>
        set({ environmentPreset: environmentPreset === 'night' ? 'night' : 'city' }),
      toggleEnvironmentPreset: () =>
        set((s) => ({
          environmentPreset: s.environmentPreset === 'night' ? 'city' : 'night',
        })),

      /* ---- Debug kalibrasi ---- */
      setDebugCalibration: (debugCalibration) =>
        set({ debugCalibration: !!debugCalibration }),
      toggleDebugCalibration: () =>
        set((s) => ({ debugCalibration: !s.debugCalibration })),

      /* ---- Override transform part (dipakai slider Leva) ---- */
      setPartTransform: (partId, patch) =>
        set((s) => ({
          partTransforms: {
            ...s.partTransforms,
            [partId]: { ...(s.partTransforms[partId] || {}), ...patch },
          },
        })),
      resetPartTransform: (partId) =>
        set((s) => {
          const next = { ...s.partTransforms }
          delete next[partId]
          return { partTransforms: next }
        }),
      resetAllTransforms: () => set({ partTransforms: {} }),

      /* ---- Reset penuh untuk mobil aktif ---- */
      resetConfig: () => set(buildInitialState(getCarById(get().selectedCarId))),
    }),
    {
      name: STORAGE_KEY,
      version: 3,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        selectedCarId: s.selectedCarId,
        equippedParts: s.equippedParts,
        partTransforms: s.partTransforms,
        bodyColor: s.bodyColor,
        paintType: s.paintType,
        windowTint: s.windowTint,
        wheelColor: s.wheelColor,
        headlightsOn: s.headlightsOn,
        underglowOn: s.underglowOn,
        underglowColor: s.underglowColor,
        activeCategory: s.activeCategory,
        debugCalibration: s.debugCalibration,
        environmentPreset: s.environmentPreset,
      }),
      migrate: (persisted, version) => {
        // v3: Toyota Supra A80 was replaced by the Porsche 911 Turbo S.
        const wasSupra = persisted?.selectedCarId === 'toyota_supra_a80'
        const selectedCarId = wasSupra
          ? 'porsche_911_turbo_s'
          : persisted?.selectedCarId
        const car = getCarById(selectedCarId)
        const fresh = buildInitialState(car)
        if (version < 1) return { ...fresh, ...persisted, selectedCarId: car?.id ?? null }
        // The old Supra state is tied to a different car; start the 911 from
        // its own tuned defaults instead of inheriting the Supra's orange.
        if (wasSupra) return fresh
        // v2: R34 became a modular GLB kit with new part ids. Fill slots that
        // no longer exist from the car's tuned defaults while keeping the
        // user's paint/wheel/lights choices.
        const equipped = { ...fresh.equippedParts }
        for (const [slot, id] of Object.entries(persisted?.equippedParts ?? {})) {
          if (!id) {
            equipped[slot] = null
          } else if (car?.parts?.[slot]?.some((p) => p.id === id)) {
            equipped[slot] = id
          }
        }
        const active = persisted?.activeCategory
        return {
          ...fresh,
          ...persisted,
          selectedCarId: car?.id ?? null,
          equippedParts: equipped,
          activeCategory: supportsCategory(car, active) ? active : null,
        }
      },
    }
  )
)
