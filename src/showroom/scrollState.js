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

export function measureScroll() {
  const doc = document.documentElement
  scrollState.vh = window.innerHeight
  scrollState.max = Math.max(1, doc.scrollHeight - scrollState.vh)
}

export function readScroll() {
  scrollState.y = window.scrollY || window.pageYOffset || 0
  scrollState.progress = Math.min(1, Math.max(0, scrollState.y / scrollState.max))
  return scrollState
}
