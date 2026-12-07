import carCatalog from '../../data/carCatalog.json'
import { useShowroomStore } from '../../showroom/useShowroomStore'
import { scrollToTop } from '../../showroom/scrollApi'
import { ROOMS } from '../../showroom/showroomCopy'

const NAMES = Object.fromEntries(carCatalog.map((c) => [c.id, c.name]))

/**
 * Navigasi atas: tanda galeri, "di mana kita", dan dua tautan.
 * Progress bar digerakkan lewat CSS variable --sr-progress dari scroll loop.
 */
export default function Nav() {
  const activeRoom = useShowroomStore((s) => s.activeRoom)
  const activeSection = useShowroomStore((s) => s.activeSection)
  const indexOpen = useShowroomStore((s) => s.indexOpen)
  const workshopOpen = useShowroomStore((s) => s.workshopOpen)
  const toggleIndex = useShowroomStore((s) => s.toggleIndex)
  const openWorkshop = useShowroomStore((s) => s.openWorkshop)

  const inRoom = activeRoom != null && activeRoom >= 0
  const room = inRoom ? ROOMS[activeRoom] : null

  const label = room
    ? NAMES[room.carId] ?? room.origin
    : activeSection === 's-hero'
      ? 'The hall'
      : activeSection === 's-terms'
        ? 'How it is built'
        : activeSection === 's-builds'
          ? 'List of builds'
          : 'Take it with you'

  const away = workshopOpen || indexOpen

  return (
    <header className={`sr-nav ${away ? 'is-away' : ''}`}>
      <a
        className="sr-nav-mark"
        href="#top"
        onClick={(e) => {
          e.preventDefault()
          scrollToTop()
        }}
      >
        Night Garage
      </a>

      <p className="sr-nav-where" aria-live="polite">
        {room ? <span>{room.number}</span> : null}
        <strong>{label}</strong>
      </p>

      <div className="sr-nav-links">
        <button type="button" onClick={toggleIndex}>
          Index
        </button>
        <button type="button" className="sr-nav-request" onClick={openWorkshop}>
          Open the workshop
        </button>
      </div>

      <div className="sr-nav-progress" aria-hidden="true">
        <i />
      </div>
    </header>
  )
}
