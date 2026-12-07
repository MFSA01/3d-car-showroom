import { useEffect, useRef } from 'react'
import { registerReveal } from './revealRegistry'

/**
 * Elemen dengan animasi reveal berbasis scroll. `from`/`to` adalah progress
 * lokal section (0 = atas section menyentuh atas viewport).
 */
export default function Reveal({ from = 0, to = 1, as: Tag = 'div', className = '', style, children }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const section = el.closest('[data-section]')
    if (!section) return undefined
    return registerReveal({ el, section, from, to })
  }, [from, to])

  return (
    <Tag ref={ref} className={`sr-reveal ${className}`} style={style}>
      {children}
    </Tag>
  )
}
