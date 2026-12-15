import { useEffect } from 'react'
import { play } from '../services/audio'

// Micro-interactions, all driven by plain DOM events so no page needs to change:
//  press ripple on buttons, a tiny spark burst on click, a magnetic pull on primary buttons, soft 3D tilt on cards,
//  and a copy-to-clipboard "Copied" tick. Respects reduced motion.
const BTN = 'button,.cta,.ghost-btn,.icon-button,.nav-link,.mood-card,.seg-row button,.pb-chips button'
const TILT = '.cap-card,.cc-stage,.tour-card,.mood-card'

export default function MicroFX() {
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const down = (e) => {
      const b = e.target.closest?.(BTN)
      if (b && !b.disabled) {
        const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2
        const s = document.createElement('span'); s.className = 'ripple'
        s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`
        if (getComputedStyle(b).position === 'static') b.style.position = 'relative'
        b.style.overflow = b.style.overflow || 'hidden'
        b.appendChild(s); setTimeout(() => s.remove(), 650)
      }
      // spark burst
      for (let i = 0; i < 7; i++) {
        const p = document.createElement('i'); p.className = 'spark-dot'
        const a = (i / 7) * 6.283 + Math.random() * .6, dist = 18 + Math.random() * 22
        p.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;--dx:${Math.cos(a) * dist}px;--dy:${Math.sin(a) * dist}px;background:${['#35db7a', '#68e49c', '#bfe8d0'][i % 3]}`
        document.body.appendChild(p); setTimeout(() => p.remove(), 600)
      }
    }
    const move = (e) => {
      const c = e.target.closest?.('.cta')
      document.querySelectorAll('.cta.pulled').forEach(x => { if (x !== c) { x.style.transform = ''; x.classList.remove('pulled') } })
      if (c) { const r = c.getBoundingClientRect(); c.classList.add('pulled'); c.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .12}px,${(e.clientY - r.top - r.height / 2) * .22}px)` }
      const t = e.target.closest?.(TILT)
      document.querySelectorAll('.tilted').forEach(x => { if (x !== t) { x.style.transform = ''; x.classList.remove('tilted') } })
      if (t) { const r = t.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5; t.classList.add('tilted'); t.style.transform = `perspective(700px) rotateX(${-py * 6}deg) rotateY(${px * 8}deg) translateY(-3px)` }
    }
    const copy = (e) => { const t = e.target.closest?.('code,.mono,pre'); if (!t) return; const sel = getSelection(); if (sel && sel.toString()) return
      navigator.clipboard?.writeText(t.textContent.trim()).then(() => { t.classList.add('copied'); setTimeout(() => t.classList.remove('copied'), 900); play('success') }).catch(() => {}) }
    addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('dblclick', copy)
    return () => { removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('dblclick', copy) }
  }, [])
  return null
}
