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
  scrollState.y = window.scrollY || window.pageYOffset || 0
  scrollState.progress = Math.min(1, Math.max(0, scrollState.y / scrollState.max))
  return scrollState
}
