import { useEffect } from 'react'

// Match-out: (1) match cut, the clicked element's box expands into the next page,
// (2) tinted with the destination's accent colour, (3) a flare burst when something is dismissed.
const TINT = { '/': '#50e08c', '/repositories': '#34d399', '/scanner': '#fb7185', '/taint-graph': '#a7debe', '/agents': '#50e08c', '/patch-review': '#8b9490', '/validation': '#34d399', '/reports': '#8eebb5', '/tour': '#35db7a', '/settings': '#7ece9f' }
const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function matchCut(r, color) {
  const d = document.createElement('div')
  d.style.cssText = `position:fixed;z-index:99990;pointer-events:none;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:12px;background:linear-gradient(135deg,${color}66,${color}18);border:1px solid ${color};box-shadow:0 0 40px ${color}88;backdrop-filter:blur(6px)`
  document.body.appendChild(d)
  const a = d.animate([
    { opacity: 1 },
    { left: '0px', top: '0px', width: '100vw', height: '100vh', borderRadius: '0px', opacity: .55, offset: .6 },
    { left: '0px', top: '0px', width: '100vw', height: '100vh', borderRadius: '0px', opacity: 0 },
  ], { duration: 650, easing: 'cubic-bezier(.7,0,.2,1)' })
  a.onfinish = () => d.remove()
}

function flare(x, y) {
  const wrap = document.createElement('div')
  wrap.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:99991;pointer-events:none`
  const core = document.createElement('i')
  core.style.cssText = 'position:absolute;width:14px;height:14px;margin:-7px;border-radius:50%;background:#fff;box-shadow:0 0 30px 14px #8b9490,0 0 60px 28px #989f9b88'
  wrap.appendChild(core); document.body.appendChild(wrap)
  core.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(3.4)', opacity: 0 }], { duration: 520, easing: 'ease-out' })
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('i'), ang = (i / 12) * 6.283 + Math.random() * .4, dist = 40 + Math.random() * 50
    s.style.cssText = 'position:absolute;width:4px;height:4px;margin:-2px;border-radius:50%;background:#c1c6c3;box-shadow:0 0 8px #7b8580'
    wrap.appendChild(s)
    s.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * dist}px,${Math.sin(ang) * dist}px) scale(.2)`, opacity: 0 }], { duration: 600, easing: 'ease-out' })
  }
  setTimeout(() => wrap.remove(), 700)
}

export default function MatchOut() {
  useEffect(() => {
    if (reduce()) return
    const onClick = e => {
      const dismiss = e.target.closest('[aria-label*="lose" i],[aria-label*="ismiss" i],[title*="ide" i],[title*="ismiss" i],.mobile-close')
      if (dismiss) { const r = dismiss.getBoundingClientRect(); flare(r.left + r.width / 2, r.top + r.height / 2); return }
      const a = e.target.closest('a[href^="/"]')
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return
      const href = a.getAttribute('href').split(/[?#]/)[0]
      if (href === location.pathname) return
      const key = Object.keys(TINT).find(k => k !== '/' && href.startsWith(k)) || (href === '/' ? '/' : null)
      matchCut(a.getBoundingClientRect(), TINT[key] || '#50e08c')
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
  return null
}
