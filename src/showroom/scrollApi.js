/** Akses scroll dari komponen mana pun tanpa prop drilling. */
let lenis = null

export function setLenis(instance) {
  lenis = instance
}

export function scrollToSection(id, { offset = 0, duration = 1.4 } = {}) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) {
    lenis.scrollTo(el, { offset, duration })
  } else {
    const top = el.getBoundingClientRect().top + window.scrollY + offset
    window.scrollTo({ top, behavior: 'smooth' })
  }
}

export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, { duration: 1.4 })
  else window.scrollTo({ top: 0, behavior: 'smooth' })
}

export function setScrollLocked(locked) {
  document.body.classList.toggle('is-locked', locked)
  if (!lenis) return
  if (locked) lenis.stop()
  else lenis.start()
}
