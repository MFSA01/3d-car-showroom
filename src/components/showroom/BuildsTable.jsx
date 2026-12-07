import { useMemo } from 'react'
import Reveal from '../../showroom/Reveal'
import { BUILDS } from '../../showroom/showroomCopy'
import { buildRows } from '../../showroom/fleet'
import { scrollToSection } from '../../showroom/scrollApi'
import { useShowroomStore } from '../../showroom/useShowroomStore'

/**
 * Daftar build: tabel tipis berisi tiga mobil dengan spesifikasi bawaannya.
 * Klik satu baris untuk kembali ke ruang mobil itu.
 */
export default function BuildsTable() {
  const setIndexOpen = useShowroomStore((s) => s.setIndexOpen)
  const rows = useMemo(() => buildRows(), [])

  return (
    <Reveal from={0.12} to={0.94} className="sr-builds">
      <h2 className="sr-builds-title">{BUILDS.title}</h2>
      <p className="sr-builds-intro">{BUILDS.intro}</p>

      <div className="sr-builds-table">
        <div className="sr-builds-row sr-builds-head" aria-hidden="true">
          <span className="w-num">No.</span>
          <span>Build</span>
          <span>Body</span>
          <span className="r">Paint</span>
        </div>

        {rows.map((row) => (
          <button
            key={row.carId}
            type="button"
            className="sr-builds-row"
            onClick={() => {
              setIndexOpen(false)
              scrollToSection(row.sectionId)
            }}
          >
            <span className="w-num">{row.number}</span>
            <span>
              <span className="w-name">{row.name}</span>
              <span className="w-more">
                {row.wheels} · {row.origin}
              </span>
            </span>
            <span>{row.body}</span>
            <span className="w-paint r">
              <i
                aria-hidden="true"
                className="w-dot"
                style={{ background: row.paint }}
              />
              {row.paintType}
            </span>
          </button>
        ))}
      </div>
    </Reveal>
  )
}
