import { useMemo, useRef, useState } from 'react'
import {
  Camera,
  Download,
  Info,
  Moon,
  RotateCcw,
  Ruler,
  Sun,
  Upload,
} from 'lucide-react'
import carCatalog from '../../data/carCatalog.json'
import {
  getCarById,
  resolveCarId,
  supportsCategory,
  useGarageStore,
} from '../../store/useGarageStore'

const EXPORT_VERSION = 1

/** Field konfigurasi yang ikut disimpan/dipulihkan. */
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

const btn =
  'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10'

/** Bar atas: pilih mobil, kalibrasi, reset, export/import, screenshot, tema. */
export default function TopBar() {
  const store = useGarageStore()
  const fileRef = useRef(null)
  const [toast, setToast] = useState(null)

  const car = useMemo(
    () => getCarById(store.selectedCarId),
    [store.selectedCarId]
  )
  const hasModularParts = Object.keys(car?.parts ?? {}).length > 0

  const flash = (msg, tone = 'ok') => {
    setToast({ msg, tone })
    setTimeout(() => setToast(null), 2200)
  }

  const handleExport = () => {
    const payload = {
      app: 'car-customizer-3d',
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      state: pickConfig(useGarageStore.getState()),
    }
    downloadFile(
      `garage-${car?.id ?? 'config'}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    )
    flash('Konfigurasi diexport')
  }

  const applyImport = (raw) => {
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      flash('File JSON tidak valid', 'err')
      return
    }

    // Terima format { state: {...} } atau objek state langsung.
    const state = data?.state ?? data
    if (!state || typeof state !== 'object') {
      flash('Format konfigurasi tidak dikenali', 'err')
      return
    }
    // Accept configs exported before the Supra slot became the 911.
    const incomingCarId = state.selectedCarId
    const mappedCarId = incomingCarId ? resolveCarId(incomingCarId) : undefined
    if (mappedCarId && !carCatalog.some((c) => c.id === mappedCarId)) {
      flash('Mobil pada konfigurasi tidak ditemukan', 'err')
      return
    }
    const isLegacyCar = !!incomingCarId && mappedCarId !== incomingCarId

    const next = pickConfig(state)
    if (mappedCarId) next.selectedCarId = mappedCarId
    if (isLegacyCar) {
      // Parts and the active category belong to the removed car; reset them.
      // Paint, glass, wheels and light preferences are portable, so they stay.
      const target = getCarById(mappedCarId)
      next.equippedParts = { ...(target?.defaults?.equippedParts ?? {}) }
      next.partTransforms = {}
      next.activeCategory = null
    }

    // Validasi ringan tipe field penting.
    if (next.equippedParts && typeof next.equippedParts !== 'object') {
      delete next.equippedParts
    }
    if (next.partTransforms && typeof next.partTransforms !== 'object') {
      delete next.partTransforms
    }
    if (next.paintType && !['glossy', 'matte', 'metallic'].includes(next.paintType)) {
      delete next.paintType
    }
    // A category that the target car does not expose must not stay active
    // (e.g. an R34 "Spoiler" config imported while the 911 is selected).
    const targetCar = getCarById(next.selectedCarId ?? useGarageStore.getState().selectedCarId)
    if (next.activeCategory && !supportsCategory(targetCar, next.activeCategory)) {
      next.activeCategory = null
    }

    useGarageStore.setState(next)
    flash('Konfigurasi dimuat')
  }

  const handleFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => applyImport(String(reader.result ?? ''))
    reader.onerror = () => flash('Gagal membaca file', 'err')
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleScreenshot = () => {
    const canvas = document.querySelector('canvas')
    if (!canvas) {
      flash('Canvas 3D belum siap', 'err')
      return
    }
    try {
      const url = canvas.toDataURL('image/png')
      const a = document.createElement('a')
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
      a.href = url
      a.download = `garage-${car?.id ?? 'car'}-${stamp}.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      flash('Screenshot diunduh')
    } catch {
      flash('Screenshot gagal (canvas terproteksi)', 'err')
    }
  }

  const handleReset = () => {
    store.resetConfig()
    flash('Konfigurasi direset')
  }

  return (
    <header className="pointer-events-auto mx-auto mt-3 w-[calc(100%-1.5rem)] max-w-6xl rounded-2xl border border-white/10 bg-black/65 px-3 py-2 backdrop-blur">
      <div className="flex flex-wrap items-center gap-2">
        {/* Brand + mobil */}
        <div className="mr-1 flex items-center gap-2">
          <span className="hidden text-sm font-black uppercase tracking-widest text-rose-400 sm:inline">
            NIGHT<span className="text-zinc-100">GARAGE</span>
          </span>
          <select
            value={store.selectedCarId ?? ''}
            onChange={(e) => store.selectCar(e.target.value)}
            className="rounded-lg border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100 outline-none focus:border-rose-400"
          >
            {carCatalog.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <span className="hidden h-5 w-px bg-white/10 sm:block" />

        {hasModularParts && (
          <button
            type="button"
            onClick={store.toggleDebugCalibration}
            title="Kalibrasi Posisi Part (Tanpa Blender)"
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition ${
              store.debugCalibration
                ? 'bg-rose-500 text-white shadow-[0_0_18px_rgba(244,63,94,0.5)]'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Ruler size={14} />
            <span className="hidden md:inline">Kalibrasi Posisi Part</span>
            <span className="md:hidden">Kalibrasi</span>
          </button>
        )}

        <button type="button" onClick={handleReset} className={btn} title="Reset konfigurasi">
          <RotateCcw size={14} />
          <span className="hidden md:inline">Reset</span>
        </button>

        <span className="h-5 w-px bg-white/10" />

        <button type="button" onClick={handleExport} className={btn} title="Export konfigurasi JSON">
          <Download size={14} />
          <span className="hidden md:inline">Export</span>
        </button>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={btn}
          title="Import konfigurasi JSON"
        >
          <Upload size={14} />
          <span className="hidden md:inline">Import</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleFile}
        />

        <button type="button" onClick={handleScreenshot} className={btn} title="Screenshot area 3D">
          <Camera size={14} />
          <span className="hidden md:inline">Screenshot</span>
        </button>

        <span className="h-5 w-px bg-white/10" />

        <button
          type="button"
          onClick={store.toggleEnvironmentPreset}
          className={btn}
          title="Ganti lingkungan City / Night"
        >
          {store.environmentPreset === 'night' ? <Moon size={14} /> : <Sun size={14} />}
          <span className="hidden md:inline">
            {store.environmentPreset === 'night' ? 'Night' : 'City'}
          </span>
        </button>

        {car?.credits && (
          <a
            href={car.credits.url}
            target="_blank"
            rel="noreferrer"
            className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] text-zinc-500 transition hover:text-zinc-300"
            title={`${car.credits.model} by ${car.credits.author} — ${car.credits.license}`}
          >
            <Info size={12} />
            <span className="hidden lg:inline">
              Model: {car.credits.author} · {car.credits.license}
            </span>
            <span className="lg:hidden">Credit</span>
          </a>
        )}
      </div>

      {toast && (
        <div
          className={`mt-2 rounded-lg px-2.5 py-1 text-[11px] ${
            toast.tone === 'err'
              ? 'bg-rose-500/15 text-rose-300'
              : 'bg-emerald-500/15 text-emerald-300'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </header>
  )
}
