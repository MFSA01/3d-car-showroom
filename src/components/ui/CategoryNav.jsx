import { Orbit } from 'lucide-react'
import { getCarById, supportsCategory, useGarageStore } from '../../store/useGarageStore'
import { CATEGORIES } from './categoryData'

const btnClass = (active) =>
  `group flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
    active
      ? 'bg-rose-500 text-white shadow-[0_0_20px_rgba(244,63,94,0.45)]'
      : 'text-zinc-300 hover:bg-white/10'
  }`

/** Navigasi kategori modifikasi (rail vertikal kiri). */
export default function CategoryNav() {
  const activeCategory = useGarageStore((s) => s.activeCategory)
  const selectedCarId = useGarageStore((s) => s.selectedCarId)
  const setActiveCategory = useGarageStore((s) => s.setActiveCategory)
  const car = getCarById(selectedCarId)
  const categories = CATEGORIES.filter((c) => supportsCategory(car, c.target))

  return (
    <nav className="pointer-events-auto absolute left-3 top-1/2 flex max-h-[70vh] -translate-y-1/2 flex-col gap-1.5 overflow-y-auto rounded-2xl border border-white/10 bg-black/60 p-2 backdrop-blur">
      {categories.map((c) => {
        const Icon = c.icon
        const active = c.match(activeCategory)
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => setActiveCategory(c.target)}
            title={c.label}
            className={btnClass(active)}
          >
            <Icon size={16} className="shrink-0" />
            <span className="hidden whitespace-nowrap sm:inline">{c.label}</span>
          </button>
        )
      })}

      <div className="my-1 h-px bg-white/10" />

      <button
        type="button"
        onClick={() => setActiveCategory(null)}
        title="Lepas fokus kamera"
        className={btnClass(activeCategory === null)}
      >
        <Orbit size={16} className="shrink-0" />
        <span className="hidden whitespace-nowrap sm:inline">Orbit</span>
      </button>
    </nav>
  )
}
