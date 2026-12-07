import { useEffect } from 'react'
import carCatalog from '../../data/carCatalog.json'
import { useShowroomStore } from '../../showroom/useShowroomStore'
import { scrollToSection, scrollToTop } from '../../showroom/scrollApi'
import { ROOMS } from '../../showroom/showroomCopy'

const NAMES = Object.fromEntries(carCatalog.map((c) => [c.id, c.name]))

/** Overlay index: daftar ruang + tautan ke tiap section. */
export default function IndexOverlay() {
  const indexOpen = useShowroomStore((s) => s.indexOpen)
  const setIndexOpen = useShowroomStore((s) => s.setIndexOpen)
  const toggleIndex = useShowroomStore((s) => s.toggleIndex)
  const openWorkshop = useShowroomStore((s) => s.openWorkshop)

  useEffect(() => {
    if (!indexOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setIndexOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [indexOpen, setIndexOpen])

  const go = (id) => {
    setIndexOpen(false)
    // Beri waktu overlay memudar sebelum scroll.
    setTimeout(() => scrollToSection(id), 60)
  }

  return (
    <div
      className={`sr-ix ${indexOpen ? 'is-open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Index"
      aria-hidden={!indexOpen}
    >
      <div className="sr-ix-inner">
        <p className="sr-ix-kicker">Index</p>

        {ROOMS.map((room, index) => (
          <button key={room.carId} type="button" className="sr-ix-row" onClick={() => go(room.sectionId)}>
            <span className="sr-ix-n">{room.number}</span>
            <span className="sr-ix-t">
              {NAMES[room.carId] ?? room.carId}
              <span className="sr-ix-o" style={{ display: 'block', fontFamily: 'var(--sans)', fontSize: 13 }}>
                {room.origin}
              </span>
            </span>
            <span className="sr-ix-o">{room.tagline}</span>
            <span className="sr-ix-p">Room {String(index + 1).padStart(2, '0')}</span>
          </button>
        ))}

        <div className="sr-ix-foot">
          <button type="button" onClick={() => go('s-terms')}>
            How it is built
          </button>
          <button type="button" onClick={() => go('s-builds')}>
            List of builds
          </button>
          <button type="button" onClick={() => go('s-cta')}>
            Take it with you
          </button>
          <button
            type="button"
            onClick={() => {
              setIndexOpen(false)
              openWorkshop()
            }}
          >
            Open the workshop
          </button>
          <button
            type="button"
            style={{ marginLeft: 'auto' }}
            onClick={() => {
              setIndexOpen(false)
              scrollToTop()
            }}
          >
            Back to the hall
          </button>
        </div>

        <div className="sr-ix-foot" style={{ marginTop: 12 }}>
          <span style={{ color: 'var(--ash)', fontSize: 12 }}>
            {carCatalog.length} cars · a private collection
          </span>
          <button type="button" onClick={toggleIndex} style={{ marginLeft: 'auto' }}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
