import { useEffect } from 'react'
import Lenis from 'lenis'
import { useShowroomStore } from './useShowroomStore'
import { measureScroll, readScroll } from './scrollState'
import { SECTIONS } from './sections'
import { updateReveals } from './revealRegistry'
import { setLenis } from './scrollApi'

/**
 * Satu loop rAF: Lenis menggerakkan scroll, lalu kita hitung progress,
 * section aktif, dan membuka/menutup elemen [data-reveal] langsung lewat
 * classList — tanpa render React per frame.
 */
export default function useScrollDriver() {
  const setActive = useShowroomStore((s) => s.setActive)
  const setReduceMotion = useShowroomStore((s) => s.setReduceMotion)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setReduceMotion(reduced)

    let lenis = null
    let rafId = 0

    if (!reduced) {
      lenis = new Lenis({
        duration: 1.15,
        lerp: 0.085,
        wheelMultiplier: 1,
        smoothWheel: true,
        touchMultiplier: 1.6,
      })
      setLenis(lenis)

      const raf = (time) => {
        lenis.raf(time)
        rafId = requestAnimationFrame(raf)
      }
      rafId = requestAnimationFrame(raf)
    }

    measureScroll()
    if (reduced) {
      // Without Lenis, still keep smooth anchor scrolling reasonable.
      document.documentElement.style.scrollBehavior = 'smooth'
    }

    let lastSection = null
    let lastRoom = null
    let lastPin = null
    let frame = 0

    const sections = SECTIONS.map((s) => ({ ...s, el: document.getElementById(s.id) }))

    const update = () => {
      const { progress, y } = readScroll()
      document.documentElement.style.setProperty('--sr-progress', progress.toFixed(4))

      const probe = y + window.innerHeight * 0.42
      let active = null
      for (const s of sections) {
        if (!s.el) continue
        const start = s.el.offsetTop
        if (probe >= start && probe < start + s.el.offsetHeight) {
          active = s
          break
        }
        if (probe >= start) active = s
      }
      if (!active) active = sections[0]

      // Hanya pin section aktif yang terlihat: overlay fixed tidak menumpuk
      // setelah section-nya lewat, dan footer bisa tampil bersih.
      if (active.el !== lastPin) {
        lastPin?.querySelector('.sr-pin')?.classList.remove('is-live')
        active.el?.querySelector('.sr-pin')?.classList.add('is-live')
        lastPin = active.el
      }

      updateReveals(y)

      const room = active.kind === 'room' ? active.room : active.kind === 'hero' ? -1 : null
      if (active.id !== lastSection || room !== lastRoom) {
        lastSection = active.id
        lastRoom = room
        setActive(active.id, room)
      }

      frame = requestAnimationFrame(update)
    }
    frame = requestAnimationFrame(update)

    const onResize = () => measureScroll()
    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', onResize)
      document.documentElement.style.scrollBehavior = ''
      if (lenis) {
        lenis.destroy()
        setLenis(null)
      }
    }
  }, [setActive, setReduceMotion])
}
