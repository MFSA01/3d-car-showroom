import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { setPerfTier, TIER_COUNT, tierRef, usePerfTier } from '../../showroom/perfTier'
import { quality } from '../../showroom/quality'
import { isScrollActive } from '../../showroom/scrollState'

/**
 * Pengukur beban render. Frame hanya dinilai saat pengguna sedang memberi
 * input (roda/pointer/papan ketik) — saat tab tersembunyi OS men-throttle
 * rAF dan delta besar bukan cerminan beban render.
 *
 * Halaman terus di bawah ~16 fps sementara pengguna aktif → tier turun
 * satu anak tangga (atau dua bila buruk beruntun). Konsisten ringan → naik
 * lagi perlahan. Perubahan tier jarang, jadi aman lewat render React.
 */
const BAD_S = 0.06
const GOOD_S = 0.024
const DOWN_COOLDOWN_MS = 2200
const UP_COOLDOWN_MS = 6000
const INPUT_WINDOW_MS = 1600
const GOOD_FRAMES_TO_UPGRADE = 120

// Sinkron dengan override debug di perfTier (?tier=N): tier dipaksa →
// governor tidak menilai frame.
const forcedRaw = new URLSearchParams(window.location.search).get('tier')
const forcedParam = forcedRaw == null ? null : Number(forcedRaw)
const forcedTier = forcedParam !== null && Number.isFinite(forcedParam) && forcedParam >= 0
  ? Math.min(forcedParam, TIER_COUNT - 1)
  : null

export default function PerfGovernor() {
  const tier = usePerfTier((s) => s.tier)
  const setDpr = useThree((s) => s.setDpr)

  // dpr dikendalikan di sini, bukan lewat prop Canvas, supaya tidak
  // saling menimpa dengan render ulang ShowroomScene.
  useEffect(() => {
    if (typeof setDpr !== 'function') return undefined
    const dpr = tier === 0
      ? Math.min(window.devicePixelRatio, quality.dprMax)
      : tier === 1 || tier === 2
        ? 1.0
        : tier === 3
          ? 0.8
          : 0.75
    setDpr(dpr)
    document.documentElement.dataset.perfTier = String(tier)
    document.documentElement.dataset.perfDpr = String(dpr)
    return undefined
  }, [tier, setDpr])

  const ema = useRef(0.016)
  const lastChange = useRef(0)
  const badStreak = useRef(0)
  const goodStreak = useRef(0)
  const lastInput = useRef(0)
  // Tier yang menunggu scroll berhenti: mengganti tier di tengah gestur
  // berarti resize canvas / pasang-lepas composer — stutter yang terasa.
  const pendingTier = useRef(null)

  useEffect(() => {
    const mark = () => {
      lastInput.current = performance.now()
    }
    const opts = { passive: true, capture: true }
    const events = ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart']
    for (const type of events) window.addEventListener(type, mark, opts)
    return () => {
      for (const type of events) window.removeEventListener(type, mark, opts)
    }
  }, [])

  useFrame((_, delta) => {
    const now = performance.now()

    // Terapkan tier yang tertunda begitu gulir berhenti.
    if (pendingTier.current !== null && !isScrollActive(now)) {
      lastChange.current = now
      setPerfTier(pendingTier.current)
      pendingTier.current = null
      return
    }

    if (forcedTier !== null || now - lastInput.current > INPUT_WINDOW_MS) return
    ema.current = ema.current * 0.8 + Math.min(delta, 0.5) * 0.2
    if (delta > 0.11) {
      badStreak.current += 1
      goodStreak.current = 0
    } else {
      badStreak.current = 0
      goodStreak.current += 1
    }
    const sinceChange = now - lastChange.current
    if (ema.current > BAD_S && tier < TIER_COUNT - 1 && sinceChange > DOWN_COOLDOWN_MS) {
      const next = tierRef.current + (badStreak.current >= 4 ? 2 : 1)
      badStreak.current = 0
      if (isScrollActive(now)) pendingTier.current = next
      else {
        lastChange.current = now
        setPerfTier(next)
      }
    } else if (
      ema.current < GOOD_S &&
      tier > 0 &&
      goodStreak.current > GOOD_FRAMES_TO_UPGRADE &&
      sinceChange > UP_COOLDOWN_MS
    ) {
      goodStreak.current = 0
      if (isScrollActive(now)) pendingTier.current = tierRef.current - 1
      else {
        lastChange.current = now
        setPerfTier(tierRef.current - 1)
      }
    }
  })

  return null
}
