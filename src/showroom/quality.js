/**
 * Tingkat kualitas render, dihitung sekali saat modul dimuat.
 *
 * Perangkat kecil / memori rendah / core sedikit memakai jalur ringan:
 * DPR lebih rendah, bloom dimatikan (diganti vignette CSS), reflektor lantai
 * beresolusi lebih kecil, dan bayangan dimatikan.
 */
function detectQuality() {
  if (typeof window === 'undefined') {
    return {
      low: false, reduced: false, dprMax: 1.5, bloom: true, reflector: true,
      reflectorRes: 256, reflectorBlur: [128, 40], shadows: true,
      antialias: true, envRes: 128, environment: true, roomWash: true,
      underglowContour: true,
    }
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const narrow = window.matchMedia('(max-width: 900px)').matches
  const memory = navigator.deviceMemory ?? 8
  const cores = navigator.hardwareConcurrency ?? 8
  const low = reduced || narrow || memory <= 4 || cores <= 4

  return {
    low,
    reduced,
    dprMax: low ? 1.1 : 1.5,
    bloom: !low,
    reflector: !low,
    reflectorRes: 256,
    reflectorBlur: [128, 40],
    shadows: !low,
    antialias: !low,
    envRes: low ? 64 : 128,
    environment: !low,
    roomWash: !low,
    underglowContour: !low,
  }
}

export const quality = detectQuality()

// Penanda untuk CSS (vignette pengganti bloom di perangkat ringan).
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('is-low-end', quality.low)
}
