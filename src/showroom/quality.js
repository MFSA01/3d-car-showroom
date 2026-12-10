/**
 * Tingkat kualitas render, dihitung sekali saat modul dimuat.
 *
 * Perangkat kecil / memori rendah / core sedikit memakai jalur ringan:
 * DPR lebih rendah, reflektor dijalankan dalam mode beku, dan bayangan
 * dimatikan. Environment IBL serta bloom selalu menyala di semua perangkat
 * — keduanya sumber utama kecerahan scene.
 */
/**
 * Nama GPU, dibaca sekali dari context WebGL sekali pakai (langsung
 * dilepas). GPU terintegrasi/mobile memulai di tier hemat — di GPU seperti
 * itu, reflektor + bloom + dpr tinggi membuat kunjungan pertama membeku.
 */
function detectGpuClass() {
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    if (!gl) return 'none'
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(
      dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    ).toLowerCase()
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return name
  } catch {
    return 'none'
  }
}

const WEAK_GPU = /intel.*(hd |uhd|iris)|mali|adreno|powervr|swiftshader|software/

function detectQuality() {
  if (typeof window === 'undefined') {
    return {
      low: false, reduced: false, weakGpu: false, dprMax: 1.5, bloom: true,
      reflector: true, reflectorRes: 256, reflectorBlur: [128, 40],
      shadows: true, antialias: true, envRes: 128, environment: true,
      roomWash: true, underglowContour: true, startTier: 0,
      props: true, propsAtmosphere: false,
    }
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const narrow = window.matchMedia('(max-width: 900px)').matches
  const memory = navigator.deviceMemory ?? 8
  const cores = navigator.hardwareConcurrency ?? 8
  const low = reduced || narrow || memory <= 4 || cores <= 4
  const weakGpu = !low && WEAK_GPU.test(detectGpuClass())

  // Debug/ukur ornamen: ?props=0 mematikan semua, ?props=lite hanya
  // properti struktural (tanpa debu).
  const propsMode = new URLSearchParams(window.location.search).get('props')

  return {
    low,
    reduced,
    weakGpu,
    dprMax: low ? 1.1 : weakGpu ? 1.0 : 1.5,
    bloom: !low,
    reflector: !low,
    // Reflektor dibekukan saat scroll; resolusi lebih kecil hanya mengurangi
    // biaya sampling lantai dan memori render target di GPU terintegrasi.
    reflectorRes: low || weakGpu ? 128 : 256,
    reflectorBlur: low || weakGpu ? [64, 24] : [128, 40],
    shadows: !low,
    // MSAA 4x pada GPU terintegrasi = resolve penuh tiap frame. Di dpr 0.9
    // tepi tanpa MSAA masih wajar; ini penghematan fill-rate terbesar.
    antialias: !low && !weakGpu,
    envRes: low ? 64 : 128,
    environment: !low,
    // Lampu wash per ruang hanya dekoratif; mematikannya di GPU lemah
    // memangkas loop light di shader dari 6 menjadi 3 point light.
    roomWash: !low && !weakGpu,
    // Siluet underglow butuh render-to-texture + readback + loop piksel.
    // GPU terintegrasi memakai glow radial murah; bentuknya tetap meyakinkan.
    underglowContour: !low && !weakGpu,
    startTier: low ? 0 : weakGpu ? 3 : 0,
    // Ornamen statis (properti, stanchion, sorot) murah: tetap tampil
    // sampai tier 3. Atmosfer (debu) hanya di GPU kuat.
    props: !low && propsMode !== '0',
    propsAtmosphere: !low && propsMode !== '0' && propsMode !== 'lite',
  }
}

export const quality = detectQuality()

// Penanda untuk CSS: vignette pengganti bloom di perangkat ringan, dan
// grain film yang hanya dipasang bila fill-rate tidak kritis.
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('is-low-end', quality.low)
  document.documentElement.classList.toggle('is-weak-gpu', quality.weakGpu)
}
