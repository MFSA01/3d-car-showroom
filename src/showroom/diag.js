/**
 * HUD diagnostik ringan — aktif hanya dengan ?diag=1.
 *
 * Menampilkan fps (rata-rata jendela 240 frame), p95 waktu frame, tier
 * kualitas, dan dpr aktif. Dipakai untuk memverifikasi performa scroll di
 * browser sungguhan tanpa DevTools; nol dampak bila tidak diaktifkan.
 */
export function installDiagHud() {
  if (!new URLSearchParams(window.location.search).has('diag')) return () => {}

  const el = document.createElement('div')
  el.style.cssText = [
    'position:fixed',
    'left:12px',
    'bottom:12px',
    'z-index:9999',
    'font:600 11px/1.5 ui-monospace,Menlo,Consolas,monospace',
    'color:#dcd4c6',
    'background:rgba(11,10,9,.82)',
    'border:1px solid rgba(236,230,219,.22)',
    'padding:8px 10px',
    'border-radius:6px',
    'pointer-events:none',
    'white-space:pre',
    'letter-spacing:.02em',
  ].join(';')
  el.textContent = 'diag: warming up…'
  document.body.appendChild(el)

  const frames = []
  let last = performance.now()
  let raf = 0

  const tick = (t) => {
    frames.push(t - last)
    last = t
    if (frames.length > 240) frames.shift()
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)

  const timer = window.setInterval(() => {
    const sorted = frames.slice().sort((a, b) => a - b)
    const p = (q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : 0)
    const avg = frames.length ? frames.reduce((a, b) => a + b, 0) / frames.length : 16.7
    const tier = document.documentElement.dataset.perfTier ?? '-'
    const dpr = document.documentElement.dataset.perfDpr ?? '-'
    el.textContent = `tier ${tier} · dpr ${dpr}\nfps ${Math.round(1000 / avg)} · p95 ${Math.round(p(0.95))}ms · max ${Math.round(p(1))}ms`
  }, 500)

  return () => {
    cancelAnimationFrame(raf)
    window.clearInterval(timer)
    el.remove()
  }
}
