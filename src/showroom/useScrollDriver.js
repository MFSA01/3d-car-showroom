import { useEffect } from 'react'
import Lenis from 'lenis'
import { useShowroomStore } from './useShowroomStore'
import { measureSections, readScroll, sectionMetrics, scrollState } from './scrollState'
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
    let initId = 0

    if (reduced) {
      // Without Lenis, still keep smooth anchor scrolling reasonable.
      document.documentElement.style.scrollBehavior = 'smooth'
    } else {
      // Lenis dibuat SETELAH paint pertama: konstruktornya membaca tinggi
      // dokumen, dan bila style masih dirty (baru commit React) itu memaksa
      // reflow ~100ms di tengah pemuatan.
      initId = requestAnimationFrame(() => {
        initId = requestAnimationFrame(() => {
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
        })
      })
    }

    // Metrik layout berubah hanya saat resize atau tinggi dokumen berubah
    // (mis. konten sekunder dimount). Jangan pernah baca layout di loop rAF.
    // Ukuran pertama dijalankan SETELAH paint pertama: membaca offsetTop saat
    // style masih dirty (baru commit React) memaksa reflow 90ms+.
    let skipFirstRO = true
    let firstMeasureId = 0
    const ro = new ResizeObserver(() => {
      if (skipFirstRO) {
        skipFirstRO = false
        return
      }
      measureSections()
    })
    ro.observe(document.documentElement)
    let remeasureQueued = false
    firstMeasureId = requestAnimationFrame(() => {
      firstMeasureId = requestAnimationFrame(measureSections)
    })

    let lastSection = null
    let lastRoom = null
    let lastPin = null
    let lastWritten = -1
    let frame = 0

    const sections = SECTIONS.map((s) => ({ ...s, el: document.getElementById(s.id) }))

    const update = () => {
      const { progress, y } = readScroll()
      // Tulis CSS var hanya saat berubah: invalidasi style tiap frame itu
      // biaya nyata pada DOM besar.
      if (Math.abs(progress - lastWritten) > 0.0004) {
        lastWritten = progress
        document.documentElement.style.setProperty('--sr-progress', progress.toFixed(4))
      }

      const probe = y + scrollState.vh * 0.42
      let active = null
      for (const s of sections) {
        const m = s.el ? sectionMetrics.get(s.el) : null
        if (!m) continue
        if (probe >= m.top && probe < m.top + m.height) {
          active = s
          break
        }
        if (probe >= m.top) active = s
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

    const onResize = () => {
      if (remeasureQueued) return
      remeasureQueued = true
      requestAnimationFrame(() => {
        remeasureQueued = false
        measureSections()
      })
    }

    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(rafId)
      cancelAnimationFrame(firstMeasureId)
      cancelAnimationFrame(initId)
      window.removeEventListener('resize', onResize)
      ro.disconnect()
      document.documentElement.style.scrollBehavior = ''
      if (lenis) {
        lenis.destroy()
        setLenis(null)
      }
    }
  }, [setActive, setReduceMotion])
}
