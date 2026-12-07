import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { useShowroomStore } from '../../showroom/useShowroomStore'
import { SECTIONS } from '../../showroom/sections'
import { ROOMS } from '../../showroom/showroomCopy'
import { getCarById } from '../../store/useGarageStore'
import { scrollToSection } from '../../showroom/scrollApi'
import Nav from './Nav'
import IndexOverlay from './IndexOverlay'
import Terms from './Terms'
import BuildsTable from './BuildsTable'
import TakeItWithYou from './TakeItWithYou'
import Footer from './Footer'
import RoomLabel from './RoomLabel'
import Reveal from '../../showroom/Reveal'
import WorkshopOverlay from './WorkshopOverlay'
import useScrollDriver from '../../showroom/useScrollDriver'

const ShowroomScene = lazy(() => import('./ShowroomScene'))

const FIRST_ROOM_SECTION = SECTIONS.find((s) => s.kind === 'room')
const SCENE_FALLBACK_MS = 12000

/** Root galeri: stage 3D tetap, konten menggulir di atasnya. */
export default function ShowroomExperience() {
  useScrollDriver()
  const toast = useShowroomStore((s) => s.toast)
  const [armed, setArmed] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)

  const handleSceneReady = useCallback(() => setSceneReady(true), [])

  // Poster-first: scene 3D baru dimuat setelah interaksi pertama.
  // Pengunjung pasif tetap mendapat scene setelah fallback beberapa detik.
  useEffect(() => {
    if (armed) return undefined
    const arm = () => setArmed(true)
    const events = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown']
    events.forEach((event) => window.addEventListener(event, arm, { passive: true }))
    const timer = window.setTimeout(arm, SCENE_FALLBACK_MS)
    return () => {
      events.forEach((event) => window.removeEventListener(event, arm))
      window.clearTimeout(timer)
    }
  }, [armed])

  return (
    <div className={`sr-root is-lit ${sceneReady ? 'is-scene-ready' : ''}`} id="top">
      <div className="sr-stage">
        <div className="sr-poster">
          <picture>
            <source media="(max-width: 900px)" srcSet="/poster/hero-mobile.jpg" />
            <img src="/poster/hero-desktop.jpg" alt="" fetchPriority="high" decoding="async" />
          </picture>
        </div>
        {armed && (
          <Suspense fallback={null}>
            <ShowroomScene onReady={handleSceneReady} />
          </Suspense>
        )}
      </div>

      <Nav />

      <main className="sr-main">
        {SECTIONS.map((section) => (
          <Section key={section.id} section={section} />
        ))}
      </main>

      <Footer />

      <IndexOverlay />
      <WorkshopOverlay />

      {toast && <div className={`sr-toast ${toast.tone === 'err' ? 'is-err' : ''}`}>{toast.message}</div>}
    </div>
  )
}

function Section({ section }) {
  return (
    <section
      id={section.id}
      className="sr-sec"
      data-section
      data-kind={section.kind}
      data-room={section.kind === 'room' ? section.room : undefined}
      style={{ height: `${section.height}vh` }}
    >
      <div className="sr-pin">
        {section.kind === 'hero' && <Hero />}
        {section.kind === 'room' && <RoomContent index={section.room} />}
        {section.kind === 'terms' && <Terms />}
        {section.kind === 'builds' && <BuildsTable />}
        {section.kind === 'cta' && <TakeItWithYou />}
      </div>
    </section>
  )
}

function Hero() {
  return (
    <Reveal from={0} to={0.4} className="sr-hero-mark">
      <p className="sr-hero-kicker">A private collection</p>
      <h1 className="sr-hero-title">Night Garage</h1>
      <p className="sr-hero-sub">
        Three cars kept in the dark and lent to the light. Walk the rooms, then open the
        workshop and build your own.
      </p>
      <button
        type="button"
        className="sr-hero-scroll"
        style={{ border: 0, background: 'none', color: 'inherit', cursor: 'pointer' }}
        onClick={() => scrollToSection(FIRST_ROOM_SECTION?.id ?? 's-room-1')}
      >
        Scroll to enter
        <i aria-hidden="true" />
      </button>
    </Reveal>
  )
}

function RoomContent({ index }) {
  const room = ROOMS[index]
  const car = getCarById(room.carId)
  if (!car) return null
  return <RoomLabel room={room} car={car} />
}
