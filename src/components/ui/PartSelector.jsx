import { useMemo, useState } from 'react'
import {
  CarFront,
  Check,
  Disc3,
  Droplet,
  Eye,
  Lightbulb,
  Palette,
  Sparkles,
  Wind,
  Zap,
} from 'lucide-react'
import { getCarById, useGarageStore, PAINT_TYPES } from '../../store/useGarageStore'
import { BODY_SLOTS, SLOT_LABEL } from './categoryData'

const SLOT_ICON = {
  frontBumper: CarFront,
  rearBumper: CarFront,
  sideSkirt: CarFront,
  spoiler: Wind,
  mirrors: Eye,
  wheels: Disc3,
}

const PAINT_LABEL = {
  glossy: 'Glossy',
  matte: 'Matte',
  metallic: 'Metallic',
}

/** Satu kartu pilihan part. */
function PartCard({ part, active, icon: Icon, onClick }) {
  const [imageFailed, setImageFailed] = useState(false)
  const showImage = part.thumbnail && !imageFailed

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-[150px] shrink-0 snap-start flex-col gap-1.5 overflow-hidden rounded-xl border p-1.5 text-left transition ${
        active
          ? 'border-rose-400/70 bg-rose-500/15 text-white'
          : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:bg-white/10'
      }`}
    >
      <div
        className={`relative h-[62px] w-full overflow-hidden rounded-lg bg-gradient-to-br from-zinc-800 to-zinc-950 ${
          active ? 'ring-1 ring-rose-400/50' : ''
        }`}
      >
        {showImage ? (
          <img
            src={part.thumbnail}
            alt={part.name}
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <Icon size={22} className="absolute inset-0 m-auto text-zinc-600" />
        )}
        {active ? (
          <span className="absolute right-1 top-1 flex items-center gap-0.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">
            <Check size={9} /> Dipasang
          </span>
        ) : (
          <span className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-zinc-400">
            {part.url ? 'GLB' : 'Stock'}
          </span>
        )}
      </div>
      <span className="line-clamp-2 px-0.5 pb-0.5 text-xs font-medium leading-snug">{part.name}</span>
    </button>
  )
}

function Row({ children }) {
  return <div className="flex items-center gap-2">{children}</div>
}

function SectionTitle({ icon: Icon, children }) {
  return (
    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
      {Icon ? <Icon size={12} /> : null}
      {children}
    </div>
  )
}

function ColorField({ label, value, onChange }) {
  return (
    <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-xs text-zinc-300">
      <span>{label}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent"
      />
      <span className="font-mono text-[10px] uppercase text-zinc-500">{value}</span>
    </label>
  )
}

/** Pilihan part + color picker + material sesuai kategori aktif. */
export default function PartSelector() {
  const selectedCarId = useGarageStore((s) => s.selectedCarId)
  const equippedParts = useGarageStore((s) => s.equippedParts)
  const equipPart = useGarageStore((s) => s.equipPart)
  const activeCategory = useGarageStore((s) => s.activeCategory)
  const setActiveCategory = useGarageStore((s) => s.setActiveCategory)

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

  const showPaint = activeCategory === 'paint'
  const isBody = BODY_SLOTS.includes(activeCategory)
  const partSlot = BODY_SLOTS.includes(activeCategory) || SLOT_ICON[activeCategory]
    ? activeCategory
    : null

  const parts = partSlot ? car?.parts?.[partSlot] ?? [] : []
  const Icon = SLOT_ICON[partSlot] ?? Palette

  return (
    <section className="pointer-events-auto mx-auto mb-3 w-[calc(100%-1.5rem)] max-w-5xl rounded-2xl border border-white/10 bg-black/65 p-3 backdrop-blur">
      {isBody && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {BODY_SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => setActiveCategory(slot)}
              className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
                activeCategory === slot
                  ? 'bg-white text-zinc-900'
                  : 'bg-white/5 text-zinc-300 hover:bg-white/15'
              }`}
            >
              {SLOT_LABEL[slot]}
            </button>
          ))}
        </div>
      )}

      {partSlot && parts.length > 0 && (
        <>
          <SectionTitle icon={Icon}>{SLOT_LABEL[partSlot] ?? 'Part'}</SectionTitle>
          <div className="flex snap-x gap-2 overflow-x-auto pb-1">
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
        </>
      )}

      {partSlot && parts.length === 0 && (
        <p className="py-1 text-xs text-zinc-500">
          {partSlot === 'wheels'
            ? 'Velg bawaan model — warna di bawah tetap bisa diubah.'
            : 'Part bawaan model; belum ada varian modular untuk mobil ini.'}
        </p>
      )}

      {activeCategory === 'wheels' && (
        <div className="mt-2">
          <ColorField label="Warna Velg" value={wheelColor} onChange={setWheelColor} />
        </div>
      )}

      {showPaint && (
        <div
          className={`${partSlot ? 'mt-2.5 border-t border-white/10 pt-2.5' : ''} flex flex-wrap items-end gap-2.5`}
        >
          <div>
            <SectionTitle icon={Palette}>Cat Bodi</SectionTitle>
            <div className="flex flex-wrap items-center gap-2">
              <ColorField label="Warna" value={bodyColor} onChange={setBodyColor} />
              <div className="flex overflow-hidden rounded-lg border border-white/10">
                {PAINT_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPaintType(t)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 text-[11px] transition ${
                      paintType === t
                        ? 'bg-rose-500 text-white'
                        : 'bg-white/[0.04] text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <Sparkles size={11} />
                    {PAINT_LABEL[t] ?? t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="min-w-[180px]">
            <SectionTitle icon={Droplet}>Kaca · {Math.round(windowTint * 100)}%</SectionTitle>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={windowTint}
              onChange={(e) => setWindowTint(e.target.value)}
              className="h-2 w-full cursor-pointer accent-rose-500"
            />
          </div>
        </div>
      )}

      {activeCategory === 'lights' && (
        <div className="mt-2.5 flex flex-wrap items-end gap-3 border-t border-white/10 pt-2.5">
          <div>
            <SectionTitle icon={Lightbulb}>Pencahayaan</SectionTitle>
            <Row>
              <button
                type="button"
                onClick={() => setHeadlightsOn(!headlightsOn)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] transition ${
                  headlightsOn
                    ? 'bg-amber-400 text-zinc-900'
                    : 'bg-white/[0.04] text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Lightbulb size={12} /> Lampu {headlightsOn ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => setUnderglowOn(!underglowOn)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] transition ${
                  underglowOn
                    ? 'bg-cyan-400 text-zinc-900'
                    : 'bg-white/[0.04] text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Zap size={12} /> Neon {underglowOn ? 'On' : 'Off'}
              </button>
              <ColorField
                label="Warna Neon"
                value={underglowColor}
                onChange={setUnderglowColor}
              />
            </Row>
          </div>
        </div>
      )}

      {!partSlot && !showPaint && activeCategory !== 'wheels' && activeCategory !== 'lights' && (
        <p className="py-1 text-xs text-zinc-500">
          Pilih kategori di kiri untuk mulai memodifikasi mobil.
        </p>
      )}
    </section>
  )
}
