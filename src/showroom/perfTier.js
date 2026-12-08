import { create } from 'zustand'
import { quality } from './quality'

/**
 * Tier kualitas runtime — pelengkap quality.js (yang statis).
 *
 * Titik awal mengikuti deteksi GPU di quality.js, lalu naik/turun oleh
 * PerfGovernor yang mengukur waktu frame nyata. Perubahan tier jarang,
 * jadi aman lewat render React. tierRef dipakai kode imperatif (useFrame)
 * agar tidak perlu subscribe.
 *
 * Ladder (turun = makin hemat):
 *   0  penuh (dpr mengikuti quality)
 *   1  dpr 1.0
 *   2  reflektor lantai dibekukan (render hanya saat kamera bergerak)
 *   3  dpr 0.9
 *   4  bloom off + dpr 0.8
 *
 * Environment IBL dan bloom TIDAK pernah dimatikan lebih dulu — keduanya
 * menyumbang sebagian besar kecerahan scene (bloom ~50% luma menurut
 * pengukuran), sedangkan biayanya jauh lebih kecil daripada reflektor
 * hidup yang merender seluruh scene tiap frame. Pengorbanan diurutkan
 * dari yang paling murah per visually-bayar: dpr dulu, lalu reflektor
 * dibekukan, baru bloom di anak tangga terakhir.
 */
export const TIER_COUNT = 5

export const tierRef = { current: quality.startTier }

// Debug: ?tier=N memaksa tier tetap (governor dinonaktifkan untuk tier itu).
const forcedRaw = new URLSearchParams(window.location.search).get('tier')
const forced = forcedRaw == null ? null : Number(forcedRaw)
const initial = forced !== null && Number.isFinite(forced) && forced >= 0
  ? Math.min(forced, TIER_COUNT - 1)
  : quality.startTier
tierRef.current = initial

export const usePerfTier = create((set) => ({
  tier: initial,
  setTier: (tier) => set({ tier }),
}))

export function setPerfTier(tier) {
  const clamped = Math.max(0, Math.min(TIER_COUNT - 1, tier))
  tierRef.current = clamped
  usePerfTier.setState({ tier: clamped })
}
