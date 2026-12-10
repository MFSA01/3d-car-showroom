import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { isScrollActive } from '../../showroom/scrollState'
import { useShowroomStore } from '../../showroom/useShowroomStore'

/* Saat tidak ada scroll/workshop, scene dirender 30 fps supaya GPU tidak
 * dipanaskan terus-menerus (throttling membuat scroll berikutnya berat).
 * Begitu ada gerakan, loop kembali penuh 60 fps. */
const IDLE_FPS = 30
const IDLE_GAP_MS = 1000 / IDLE_FPS
const SETTLE_MS = 500

export default function FrameGovernor() {
  const setFrameloop = useThree((s) => s.setFrameloop)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    if (typeof setFrameloop !== 'function' || typeof invalidate !== 'function') {
      return undefined
    }

    let rafId = 0
    let lastRender = 0
    let activeUntil = 0
    let mode = ''

    const tick = (time) => {
      const now = performance.now()
      const overlays = useShowroomStore.getState()
      const active =
        overlays.workshopOpen ||
        overlays.indexOpen ||
        isScrollActive(now)

      if (active) activeUntil = now + SETTLE_MS
      const fullRate = now < activeUntil
      const nextMode = fullRate ? 'always' : 'demand'

      if (nextMode !== mode) {
        mode = nextMode
        setFrameloop(nextMode)
      }

      if (!fullRate && time - lastRender >= IDLE_GAP_MS - 1) {
        lastRender = time
        invalidate()
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      setFrameloop('always')
    }
  }, [setFrameloop, invalidate])

  return null
}
