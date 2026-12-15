import { useEffect, useRef } from 'react'

// A field of dots that ripples where the pointer moves and where you click. Decorative only: it is hidden for reduced-motion users and paused when the tab is hidden.
export default function WaveField({ fixed = true, spacing = 36 }) {
  const ref = useRef(null)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const c = ref.current, g = c.getContext('2d')
    let W = 0, H = 0, raf = 0, last = 0
    const m = { x: -999, y: -999, vx: 0, vy: 0, amp: 0 }, clicks = []
    const size = () => { const d = Math.min(window.devicePixelRatio || 1, 1.5); W = c.clientWidth; H = c.clientHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0) }
    const move = (e) => { const r = c.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top; m.vx = x - m.x; m.vy = y - m.y; m.x = x; m.y = y; m.amp = Math.min(1, m.amp + Math.hypot(m.vx, m.vy) / 140) }
    const click = (e) => { const r = c.getBoundingClientRect(); clicks.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }) }
    const draw = (now) => {
      raf = requestAnimationFrame(draw)
      if (document.hidden || now - last < 28) return
      last = now; const t = now / 1000
      g.clearRect(0, 0, W, H); m.amp *= 0.95
      while (clicks.length && now - clicks[0].t > 1800) clicks.shift()
      for (let y = spacing / 2; y < H; y += spacing) for (let x = spacing / 2; x < W; x += spacing) {
        const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy)
        let h = Math.sin(d * 0.035 - t * 4) * Math.exp(-d / 190) * m.amp                    // ripples that follow the pointer
        for (const k of clicks) { const age = (now - k.t) / 1000, dd = Math.hypot(x - k.x, y - k.y); h += Math.sin(dd * 0.05 - age * 9) * Math.exp(-Math.abs(dd - age * 360) / 40) * Math.exp(-age * 1.6) }
        h += Math.sin(x * 0.012 + t * 0.9) * Math.cos(y * 0.014 - t * 0.7) * 0.08           // a slow idle swell
        const a = Math.min(0.9, 0.12 + Math.abs(h) * 0.9), r = 1.1 + Math.abs(h) * 3.2
        const u = (x / W + y / H) / 2; g.fillStyle = `hsla(${190 + u * 100 + h * 40},90%,${60 + h * 18}%,${a})`
        g.beginPath(); g.arc(x + dx / (d + 1) * h * 7, y + dy / (d + 1) * h * 7 - h * 5, r, 0, 6.283); g.fill()
      }
    }
    size(); raf = requestAnimationFrame(draw)
    window.addEventListener('resize', size); window.addEventListener('pointermove', move); window.addEventListener('pointerdown', click)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', size); window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', click) }
  }, [spacing])
  return <canvas ref={ref} className={`wavefield ${fixed ? 'fixed' : ''}`} aria-hidden="true" />
}
