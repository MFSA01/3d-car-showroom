/**
 * Jembatan capture frame dari dalam Canvas ke aksi UI (tombol Screenshot).
 *
 * Canvas showroom memakai preserveDrawingBuffer: false agar GPU tidak
 * menyalin buffer tiap frame. Konsekuensinya frame lama tidak bisa dibaca —
 * jadi capture merender satu frame segar (lewat composer bila ada, agar
 * bloom ikut) lalu langsung toDataURL di task yang sama.
 */
let captureFn = null

export function setCapture(fn) {
  captureFn = fn
}

export function captureScene() {
  return captureFn ? captureFn() : null
}
