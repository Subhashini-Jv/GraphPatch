import { useEffect } from 'react'

// Dot-reveal: panels and cards appear through a halftone grid of dots that swell until they merge,
// triggered as each element scrolls into view.
const SEL = '.page-header,.panel,.stat-card,.gate-card,.agent-card,.quick-card,.cc-card,.graph-shell,.editor-panel'
const DOTS = 'radial-gradient(circle at center,#000 var(--dot),transparent calc(var(--dot) + .6px))'
try { CSS.registerProperty({ name: '--dot', syntax: '<length>', inherits: false, initialValue: '0px' }) } catch (e) { /* already registered */ }

export default function DotReveal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.CSS?.supports?.('mask-image', 'radial-gradient(#000,transparent)')) return
    const seen = new WeakSet()
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting || seen.has(e.target)) return
      seen.add(e.target); io.unobserve(e.target)
      const el = e.target, step = el.offsetWidth > 700 ? 14 : 9
      el.style.maskSize = el.style.webkitMaskSize = `${step}px ${step}px`
      const a = el.animate([
        { '--dot': '0px', maskImage: DOTS, webkitMaskImage: DOTS },
        { '--dot': `${step * 0.78}px`, maskImage: DOTS, webkitMaskImage: DOTS },
      ], { duration: 650, delay: Math.min(250, (el.getBoundingClientRect().top / innerHeight) * 250), easing: 'ease-out', fill: 'backwards' })
      a.onfinish = () => { el.style.maskSize = el.style.webkitMaskSize = '' }
    }), { threshold: .12 })
    const scan = () => document.querySelectorAll(SEL).forEach(el => { if (!seen.has(el) && !el.dataset.dr) { el.dataset.dr = '1'; io.observe(el) } })
    const mo = new MutationObserver(() => { clearTimeout(mo.t); mo.t = setTimeout(scan, 150) })
    mo.observe(document.body, { childList: true, subtree: true }); scan()
    return () => { mo.disconnect(); io.disconnect() }
  }, [])
  return null
}
