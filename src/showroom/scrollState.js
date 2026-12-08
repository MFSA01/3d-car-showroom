/**
 * State scroll frekuensi tinggi. Sengaja bukan zustand: dibaca tiap frame
 * oleh useFrame tanpa memicu render React. Nilai koarse (section/room aktif)
 * tetap masuk ke useShowroomStore hanya saat berubah.
 */
export const scrollState = {
  progress: 0,
  y: 0,
  vh: typeof window !== 'undefined' ? window.innerHeight : 900,
  max: 1,
  // true selama posisi scroll berubah (termasuk ekor animasi Lenis) dan
  // 180 ms sesudahnya. Dibaca kode imperatif (reflektor, governor) untuk
  // menunda pekerjaan berat saat pengguna sedang menggulir.
  scrolling: false,
  lastMoveAt: -Infinity,
}

/** Jendela "masih menggulir" sesudah gerakan terakhir. */
export const SCROLL_IDLE_MS = 180

export function isScrollActive(now = performance.now()) {
  return now - scrollState.lastMoveAt < SCROLL_IDLE_MS
}

/** Metrik layout per section, dibaca sekali lalu dipakai ulang tiap frame. */
export const sectionMetrics = new WeakMap()

/**
 * Ukur semua section dan tinggi dokumen SEKALIGUS. Dipanggil saat mount,
 * saat resize, dan saat tinggi dokumen berubah (ResizeObserver) — tidak
 * pernah dari loop rAF, agar tidak ada layout read per frame.
 */
export function measureSections() {
  scrollState.vh = window.innerHeight
  for (const el of document.querySelectorAll('[data-section]')) {
    sectionMetrics.set(el, { top: el.offsetTop, height: el.offsetHeight })
  }
  const doc = document.documentElement
  scrollState.max = Math.max(1, doc.scrollHeight - scrollState.vh)
}

export function readScroll() {
  const now = performance.now()
  const y = window.scrollY || window.pageYOffset || 0
  // Perubahan posisi (termasuk ekor animasi Lenis) menandai aktivitas gulir.
  if (y !== scrollState.y) scrollState.lastMoveAt = now
  scrollState.scrolling = now - scrollState.lastMoveAt < SCROLL_IDLE_MS
  scrollState.y = y
  scrollState.progress = Math.min(1, Math.max(0, y / scrollState.max))
  return scrollState
}
