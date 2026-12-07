import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CarFront,
  Check,
  Disc3,
  Eye,
  Maximize2,
  Palette,
  RotateCcw,
  Ruler,
  Wind,
} from 'lucide-react'
import carCatalog from '../../data/carCatalog.json'
import {
  PAINT_TYPES,
  getCarById,
  supportsCategory,
  useGarageStore,
} from '../../store/useGarageStore'
import { useShowroomStore } from '../../showroom/useShowroomStore'
import { exportConfig, readConfigFile, saveScreenshot } from '../../showroom/garageActions'
import { setScrollLocked } from '../../showroom/scrollApi'
import { BODY_SLOTS, CATEGORIES, SLOT_LABEL } from '../ui/categoryData'

const SLOT_ICON = {
  frontBumper: CarFront,
  rearBumper: CarFront,
  sideSkirt: CarFront,
  spoiler: Wind,
  mirrors: Eye,
  wheels: Disc3,
}

const PAINT_LABEL = { glossy: 'Glossy', matte: 'Matte', metallic: 'Metallic' }

const SWATCHES = [
  '#c9ced6',
  '#1e5bd6',
  '#2f6bff',
  '#7d1d24',
  '#0f2d1f',
  '#d8b25a',
  '#151515',
  '#f0ebe1',
]

const NEON_SWATCHES = ['#00e5ff', '#ff2d70', '#8b5cf6', '#39ff88', '#ffb020', '#ffffff']

function PartCard({ part, active, icon: Icon, onClick }) {
  const [imageFailed, setImageFailed] = useState(false)
  const showImage = part.thumbnail && !imageFailed

  return (
    <button
      type="button"
      onClick={onClick}
      className={`sr-ws-part ${active ? 'is-active' : ''}`}
      aria-pressed={active}
    >
      <span className="sr-ws-part-thumb">
        {showImage ? (
          <img src={part.thumbnail} alt="" loading="lazy" onError={() => setImageFailed(true)} />
        ) : (
          <Icon size={24} strokeWidth={1.25} />
        )}
      </span>
      <span className="sr-ws-part-name">
        <span>{part.name}</span>
        <span className="sr-ws-part-tag">{active ? 'Fitted' : part.url ? 'GLB' : 'Stock'}</span>
      </span>
    </button>
  )
}

function Toggle({ label, on, onClick }) {
  return (
    <button type="button" className={`sr-ws-toggle ${on ? 'is-on' : ''}`} onClick={onClick} aria-pressed={on}>
      <span>{label}</span>
      <i aria-hidden="true" />
    </button>
  )
}

function ColorRow({ value, onChange, swatches }) {
  return (
    <div className="sr-ws-colorrow">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="sr-ws-color"
        aria-label="Custom colour"
      />
      <div className="sr-ws-swatches" style={{ marginBottom: 0 }}>
        {swatches.map((c) => (
          <button
            key={c}
            type="button"
            className={`sr-ws-swatch ${value.toLowerCase() === c.toLowerCase() ? 'is-active' : ''}`}
            style={{ background: c }}
            onClick={() => onChange(c)}
            aria-label={c}
          />
        ))}
      </div>
      <span className="sr-ws-hex">{value}</span>
    </div>
  )
}

/** Overlay workshop: kontrol lengkap untuk mobil yang sedang dipilih. */
export default function WorkshopOverlay() {
  const workshopOpen = useShowroomStore((s) => s.workshopOpen)
  const closeWorkshop = useShowroomStore((s) => s.closeWorkshop)
  const flash = useShowroomStore((s) => s.flash)
  const fileRef = useRef(null)
  const [freeView, setFreeView] = useState(false)

  const selectedCarId = useGarageStore((s) => s.selectedCarId)
  const selectCar = useGarageStore((s) => s.selectCar)
  const equippedParts = useGarageStore((s) => s.equippedParts)
  const equipPart = useGarageStore((s) => s.equipPart)
  const activeCategory = useGarageStore((s) => s.activeCategory)
  const setActiveCategory = useGarageStore((s) => s.setActiveCategory)
  const resetConfig = useGarageStore((s) => s.resetConfig)
  const debugCalibration = useGarageStore((s) => s.debugCalibration)
  const toggleDebugCalibration = useGarageStore((s) => s.toggleDebugCalibration)

  const bodyColor = useGarageStore((s) => s.bodyColor)
  const setBodyColor = useGarageStore((s) => s.setBodyColor)
  const paintType = useGarageStore((s) => s.paintType)
  const setPaintType = useGarageStore((s) => s.setPaintType)
  const windowTint = useGarageStore((s) => s.windowTint)
  const setWindowTint = useGarageStore((s) => s.setWindowTint)
  const wheelColor = useGarageStore((s) => s.wheelColor)
  const setWheelColor = useGarageStore((s) => s.setWheelColor)
  const headlightsOn = useGarageStore((s) => s.headlightsOn)
  const setHeadlightsOn = useGarageStore((s) => s.setHeadlightsOn)
  const underglowOn = useGarageStore((s) => s.underglowOn)
  const setUnderglowOn = useGarageStore((s) => s.setUnderglowOn)
  const underglowColor = useGarageStore((s) => s.underglowColor)
  const setUnderglowColor = useGarageStore((s) => s.setUnderglowColor)

  const car = useMemo(() => getCarById(selectedCarId), [selectedCarId])
  const categories = useMemo(
    () => CATEGORIES.filter((c) => supportsCategory(car, c.target)),
    [car]
  )

  // Default ke kategori pertama saat workshop dibuka.
  useEffect(() => {
    if (!workshopOpen) return
    if (!activeCategory || !supportsCategory(car, activeCategory)) {
      setActiveCategory(categories[0]?.target ?? null)
    }
  }, [workshopOpen, car, activeCategory, categories, setActiveCategory])

  useEffect(() => {
    if (!workshopOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setFreeView(false)
        closeWorkshop()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [workshopOpen, closeWorkshop])

  // Kunci scroll halaman selama workshop terbuka supaya kamera bisa di-orbit
  // tanpa halaman ikut bergulir.
  useEffect(() => {
    setScrollLocked(workshopOpen)
    return () => setScrollLocked(false)
  }, [workshopOpen])

  const closeAll = () => {
    setFreeView(false)
    closeWorkshop()
  }

  // Sembunyikan HUD halaman saat free view agar mobil tampil bersih.
  useEffect(() => {
    const on = workshopOpen && freeView
    document.body.classList.toggle('is-free-view', on)
    return () => document.body.classList.remove('is-free-view')
  }, [workshopOpen, freeView])

  const isBody = BODY_SLOTS.includes(activeCategory)
  const partSlot = isBody ? activeCategory : SLOT_ICON[activeCategory] ? activeCategory : null
  const parts = partSlot ? car?.parts?.[partSlot] ?? [] : []
  const Icon = SLOT_ICON[partSlot] ?? Palette

  const onExport = () => {
    const r = exportConfig()
    flash(r.message, r.ok ? 'ok' : 'err')
  }
  const onScreenshot = () => {
    const r = saveScreenshot()
    flash(r.message, r.ok ? 'ok' : 'err')
  }
  const onFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const r = await readConfigFile(file)
    flash(r.message, r.ok ? 'ok' : 'err')
    e.target.value = ''
  }

  return (
    <>
      <div
        className={`sr-ws-scrim ${workshopOpen ? 'is-open' : ''} ${freeView ? 'is-free-view' : ''}`}
        onClick={closeAll}
      />

      <aside
        className={`sr-ws ${workshopOpen ? 'is-open' : ''} ${freeView ? 'is-free-view' : ''}`}
        aria-hidden={!workshopOpen || freeView}
        aria-label="Workshop"
      >
        <button type="button" className="sr-ws-close" onClick={closeAll}>
          Close
        </button>

        <div className="sr-ws-head">
          <p className="sr-ws-kicker">The workshop</p>

          <label className="sr-ws-carselect">
            <span className="sr-sr-only">Choose a car</span>
            <select value={selectedCarId ?? ''} onChange={(e) => selectCar(e.target.value)}>
              {carCatalog.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <div className="sr-ws-tabs" role="tablist" aria-label="Categories">
            {categories.map((c) => {
              const active = c.match(activeCategory)
              return (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`sr-ws-tab ${active ? 'is-active' : ''}`}
                  onClick={() => setActiveCategory(c.target)}
                >
                  {c.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="sr-ws-body">
          {isBody && (
            <div className="sr-ws-subtabs">
              {BODY_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  className={`sr-ws-subtab ${activeCategory === slot ? 'is-active' : ''}`}
                  onClick={() => setActiveCategory(slot)}
                >
                  {SLOT_LABEL[slot]}
                </button>
              ))}
            </div>
          )}

          {partSlot && (
            <>
              <p className="sr-ws-section-title">{SLOT_LABEL[partSlot] ?? 'Part'}</p>
              {parts.length > 0 ? (
                <div className="sr-ws-parts">
                  {parts.map((p) => (
                    <PartCard
                      key={p.id}
                      part={p}
                      icon={Icon}
                      active={equippedParts[partSlot] === p.id}
                      onClick={() => equipPart(partSlot, p.id)}
                    />
                  ))}
                </div>
              ) : (
                <p className="sr-ws-empty">
                  {partSlot === 'wheels'
                    ? 'These wheels come with the model. You can still change their colour below.'
                    : 'This car has a single integrated body — there are no modular panels to swap.'}
                </p>
              )}
            </>
          )}

          {activeCategory === 'wheels' && (
            <div className="sr-ws-field" style={{ marginTop: 22 }}>
              <p className="sr-ws-label">
                <span>Wheel colour</span>
                <b>{wheelColor}</b>
              </p>
              <ColorRow value={wheelColor} onChange={setWheelColor} swatches={['#c98b4b', '#c0c4cc', '#23262b', '#d8b25a', '#8a8f98']} />
            </div>
          )}

          {activeCategory === 'paint' && (
            <>
              <div className="sr-ws-field">
                <p className="sr-ws-label">
                  <span>Body paint</span>
                  <b>{bodyColor}</b>
                </p>
                <ColorRow value={bodyColor} onChange={setBodyColor} swatches={SWATCHES} />
              </div>

              <div className="sr-ws-field">
                <p className="sr-ws-label">
                  <span>Finish</span>
                  <b>{PAINT_LABEL[paintType] ?? paintType}</b>
                </p>
                <div className="sr-ws-seg">
                  {PAINT_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={paintType === t ? 'is-active' : ''}
                      onClick={() => setPaintType(t)}
                    >
                      {PAINT_LABEL[t] ?? t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sr-ws-field">
                <p className="sr-ws-label">
                  <span>Glass tint</span>
                  <b>{Math.round(windowTint * 100)}%</b>
                </p>
                <input
                  className="sr-ws-range"
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={windowTint}
                  onChange={(e) => setWindowTint(e.target.value)}
                />
              </div>
            </>
          )}

          {activeCategory === 'lights' && (
            <>
              <div className="sr-ws-field">
                <p className="sr-ws-section-title">Lighting</p>
                <Toggle label="Headlights" on={headlightsOn} onClick={() => setHeadlightsOn(!headlightsOn)} />
                <Toggle label="Underglow" on={underglowOn} onClick={() => setUnderglowOn(!underglowOn)} />
              </div>

              {underglowOn && (
                <div className="sr-ws-field">
                  <p className="sr-ws-label">
                    <span>Neon colour</span>
                    <b>{underglowColor}</b>
                  </p>
                  <ColorRow value={underglowColor} onChange={setUnderglowColor} swatches={NEON_SWATCHES} />
                </div>
              )}
            </>
          )}

          {!partSlot && activeCategory !== 'paint' && activeCategory !== 'wheels' && activeCategory !== 'lights' && (
            <p className="sr-ws-empty">Choose a category above to start changing the car.</p>
          )}
        </div>

        <div className="sr-ws-foot">
          <button
            type="button"
            onClick={() => setFreeView(true)}
            title="Hide the panel and view the car full screen"
          >
            <Maximize2 size={12} style={{ display: 'inline', marginRight: 6, verticalAlign: -1 }} />
            Free view
          </button>
          <button type="button" onClick={resetConfig} title="Reset this car to its defaults">
            <RotateCcw size={12} style={{ display: 'inline', marginRight: 6, verticalAlign: -1 }} />
            Reset
          </button>
          <button type="button" onClick={onExport}>
            Export
          </button>
          <button type="button" onClick={() => fileRef.current?.click()}>
            Import
          </button>
          <button type="button" onClick={onScreenshot}>
            Screenshot
          </button>
          <button
            type="button"
            className={debugCalibration ? 'is-active' : ''}
            onClick={toggleDebugCalibration}
            title="Expose part position, rotation and scale"
          >
            <Ruler size={12} style={{ display: 'inline', marginRight: 6, verticalAlign: -1 }} />
            Calibrate
          </button>
          <button type="button" style={{ marginLeft: 'auto' }} onClick={closeAll}>
            Done <Check size={12} style={{ display: 'inline', verticalAlign: -1 }} />
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} />
        </div>
      </aside>

      <div
        className={`sr-freebar ${workshopOpen && freeView ? 'is-open' : ''}`}
        aria-hidden={!workshopOpen || !freeView}
      >
        <span className="sr-freebar-hint">Drag to orbit · Scroll to zoom</span>
        <button type="button" onClick={() => setFreeView(false)}>
          Back to workshop
        </button>
      </div>
    </>
  )
}
