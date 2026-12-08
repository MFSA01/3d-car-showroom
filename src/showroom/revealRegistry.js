import { sectionMetrics } from './scrollState'

/** Registry elemen reveal; di-toggle langsung oleh loop scroll (tanpa React). */
const entries = new Set()

export function registerReveal(entry) {
  entries.add(entry)
  return () => entries.delete(entry)
}

export function updateReveals(scrollY) {
  for (const entry of entries) {
    const { el, section, from, to } = entry
    if (!el.isConnected) continue
    const m = sectionMetrics.get(section)
    if (!m) continue
    const local = (scrollY - m.top) / Math.max(1, m.height)
    const on = local >= from && local <= to
    if (el.classList.contains('is-on') !== on) el.classList.toggle('is-on', on)
  }
}
