import { useEffect } from 'react'

// Light that follows the pointer: sets --mx/--my on the page, which the CSS turns into a soft spotlight and card edge-lights.
export default function Spotlight() {
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const root = document.documentElement
    let raf = 0, x = 0, y = 0
    const move = (e) => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(() => { raf = 0; root.style.setProperty('--mx', x + 'px'); root.style.setProperty('--my', y + 'px') }) }
    // each panel also gets its own local light position
    const local = (e) => { const t = e.target.closest?.('.panel,.stat,.cc-stage,.cap-card,.cc-hero'); if (!t) return; const r = t.getBoundingClientRect(); t.style.setProperty('--lx', e.clientX - r.left + 'px'); t.style.setProperty('--ly', e.clientY - r.top + 'px') }
    window.addEventListener('pointermove', move); window.addEventListener('pointermove', local)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointermove', local); cancelAnimationFrame(raf) }
  }, [])
  return <div className="spotlight" aria-hidden="true" />
}
