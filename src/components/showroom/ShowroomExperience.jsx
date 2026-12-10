import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { useShowroomStore } from '../../showroom/useShowroomStore'
import { SECTIONS } from '../../showroom/sections'
import { ROOMS } from '../../showroom/showroomCopy'
import { getCarById } from '../../store/useGarageStore'
import { scrollToSection } from '../../showroom/scrollApi'
import Nav from './Nav'
import RoomLabel from './RoomLabel'
import Reveal from '../../showroom/Reveal'
import useScrollDriver from '../../showroom/useScrollDriver'
import { installDiagHud } from '../../showroom/diag'

const ShowroomScene = lazy(() => import('./ShowroomScene'))

/* Konten di bawah lipatan & overlay dipecah ke chunk tersendiri supaya
   entry JS yang harus dieksekusi sebelum poster statis digantikan jauh
   lebih kecil. Chunk dimuat saat idle (2 detik) sehingga tetap mulus. */
const IndexOverlay = lazy(() => import('./IndexOverlay'))
const Terms = lazy(() => import('./Terms'))
const BuildsTable = lazy(() => import('./BuildsTable'))
const TakeItWithYou = lazy(() => import('./TakeItWithYou'))
const WorkshopOverlay = lazy(() => import('./WorkshopOverlay'))
const Footer = lazy(() => import('./Footer'))

const FIRST_ROOM_SECTION = SECTIONS.find((s) => s.kind === 'room')
const SCENE_FALLBACK_MS = 12000
const SCENE_WARMUP_MS = 2500
const SECONDARY_MOUNT_MS = 2000

/** Root galeri: stage 3D tetap, konten menggulir di atasnya. */
export default function ShowroomExperience() {
  useScrollDriver()
  const toast = useShowroomStore((s) => s.toast)
  const workshopOpen = useShowroomStore((s) => s.workshopOpen)
  const indexOpen = useShowroomStore((s) => s.indexOpen)
  const [armed, setArmed] = useState(false)
  const [secondaryMounted, setSecondaryMounted] = useState(false)

  const handleSceneReady = useCallback(() => {
    // Poster boot statis di index.html di-fade lewat class di <html>,
    // bukan state React, supaya tidak memicu render ulang.
    document.documentElement.classList.add('is-scene-ready')
    const boot = document.querySelector('.sr-poster-boot')
    if (boot) window.setTimeout(() => boot.remove(), 1100)
  }, [])

  // HUD performa opsional (?diag=1) — hanya membaca, tanpa render React.
  useEffect(() => installDiagHud(), [])

  // Konten sekunder (overlay, section bawah lipatan, footer) baru
  // dimount setelah paint pertama tenang — tidak ikut memblok TBT awal.
  useEffect(() => {
    const timer = window.setTimeout(() => setSecondaryMounted(true), SECONDARY_MOUNT_MS)
    return () => window.clearTimeout(timer)
  }, [])

  // Poster-first: interaksi langsung tetap memuat scene segera, tetapi
  // pengunjung yang membaca hero juga mendapat warm-up singkat saat idle.
  // Ini mencegah inisialisasi renderer + parse model bertabrakan dengan
  // scroll pertama.
  useEffect(() => {
    if (armed) return undefined
    let idleId = 0
    const arm = () => setArmed(true)
    const events = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown']
    events.forEach((event) => window.addEventListener(event, arm, { passive: true }))
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(arm, { timeout: 1200 })
      } else {
        arm()
      }
    }, SCENE_WARMUP_MS)
    const fallback = window.setTimeout(arm, SCENE_FALLBACK_MS)
    return () => {
      events.forEach((event) => window.removeEventListener(event, arm))
      window.clearTimeout(timer)
      window.clearTimeout(fallback)
      if (idleId && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId)
      }
    }
  }, [armed])

  return (
    <div className="sr-root is-lit" id="top">
      <div className="sr-stage">
        {armed && (
          <Suspense fallback={null}>
            <ShowroomScene onReady={handleSceneReady} />
          </Suspense>
        )}
      </div>

      <Nav />

      <main className="sr-main">
        {SECTIONS.map((section) => (
          <Section key={section.id} section={section} secondaryMounted={secondaryMounted} />
        ))}
      </main>

      {secondaryMounted && (
        <Suspense fallback={null}>
          <Footer />
        </Suspense>
      )}

      {(secondaryMounted || indexOpen) && (
        <Suspense fallback={null}>
          <IndexOverlay />
        </Suspense>
      )}

      {(secondaryMounted || workshopOpen) && (
        <Suspense fallback={null}>
          <WorkshopOverlay />
        </Suspense>
      )}

      {toast && <div className={`sr-toast ${toast.tone === 'err' ? 'is-err' : ''}`}>{toast.message}</div>}
    </div>
  )
}

function Section({ section, secondaryMounted }) {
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
        {section.kind === 'room' &&
          (section.room === 0 || secondaryMounted ? <RoomContent index={section.room} /> : null)}
        {section.kind === 'terms' && secondaryMounted && (
          <Suspense fallback={null}>
            <Terms />
          </Suspense>
        )}
        {section.kind === 'builds' && secondaryMounted && (
          <Suspense fallback={null}>
            <BuildsTable />
          </Suspense>
        )}
        {section.kind === 'cta' && secondaryMounted && (
          <Suspense fallback={null}>
            <TakeItWithYou />
          </Suspense>
        )}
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
