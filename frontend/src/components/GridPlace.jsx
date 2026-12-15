import { useEffect } from 'react'

// Place-in-grid: cards in any grid fly in from scattered spots and snap into their own cell, staggered.
const GRIDS = '.stats-grid,.quick-grid,.gate-grid,.agent-flow,.three-column,.requirements-grid,.oracle-list,.iteration-track,.kpi-grid,.cc-stages,.mood-grid,.two-column'
export default function GridPlace() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const place = () => {
      document.querySelectorAll(GRIDS).forEach(grid => {
        if (grid.dataset.placed) return
        const kids = [...grid.children].filter(k => k.nodeType === 1)
        if (kids.length < 2 || kids.length > 16) return
        grid.dataset.placed = '1'
        const gr = grid.getBoundingClientRect()
        kids.forEach((k, i) => {
          const r = k.getBoundingClientRect()
          const dx = (gr.left + gr.width / 2 - r.left - r.width / 2) * (.6 + Math.random() * .6) + (Math.random() - .5) * 160
          const dy = -80 - Math.random() * 120
          k.animate([
            { transform: `translate(${dx}px,${dy}px) rotate(${(Math.random() - .5) * 24}deg) scale(.55)`, opacity: 0 },
            { transform: 'translate(0,0) rotate(0) scale(1.04)', opacity: 1, offset: .7 },
            { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 },
          ], { duration: 700, delay: i * 70, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' })
        })
      })
    }
    const mo = new MutationObserver(() => { clearTimeout(mo.t); mo.t = setTimeout(place, 120) })
    mo.observe(document.body, { childList: true, subtree: true })
    place()
    return () => mo.disconnect()
  }, [])
  return null
}
