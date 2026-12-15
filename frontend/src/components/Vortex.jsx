import { useEffect, useRef } from 'react'

// A rotating 3D torus of points. It tilts toward the pointer and swells with a travelling wave, like a particle vortex.
export default function Vortex() {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current, g = c.getContext('2d'), still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const pts = []; for (let i = 0; i < 1500; i++) pts.push([Math.random() * 6.283, Math.random() * 6.283, Math.random()])
    let W = 0, H = 0, raf = 0, px = 0, py = 0, tx = 0, ty = 0
    const size = () => { const d = Math.min(window.devicePixelRatio || 1, 1.5); W = c.clientWidth; H = c.clientHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0) }
    const move = (e) => { const r = c.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width - .5) * 2; py = ((e.clientY - r.top) / r.height - .5) * 2 }
    const draw = (now) => {
      raf = requestAnimationFrame(draw); if (document.hidden) return
      const t = still ? 0 : now / 1000; tx += (px - tx) * 0.06; ty += (py - ty) * 0.06
      g.clearRect(0, 0, W, H); const cx = W / 2, cy = H / 2, S = Math.min(W, H) * 0.3
      const ax = 1.0 + ty * 0.7, ay = t * 0.35 + tx * 1.1, sa = Math.sin(ax), ca = Math.cos(ax), sb = Math.sin(ay), cb = Math.cos(ay)
      for (const [u, v, k] of pts) {
        const wv = 1 + Math.sin(u * 5 + t * 2.2) * 0.14 + Math.sin(v * 3 - t * 1.6) * 0.06, R = 1.5 * wv, r = 0.62 * (0.55 + k * 0.45)
        let x = (R + r * Math.cos(v)) * Math.cos(u + t * 0.25), y = (R + r * Math.cos(v)) * Math.sin(u + t * 0.25), z = r * Math.sin(v)
        let y2 = y * ca - z * sa, z2 = y * sa + z * ca; let x2 = x * cb + z2 * sb, z3 = -x * sb + z2 * cb
        const f = 4.2 / (4.2 + z3), X = cx + x2 * S * f, Y = cy + y2 * S * f, a = 0.25 + 0.6 * ((z3 + 2.2) / 4.4)
        g.fillStyle = `hsla(${200 + (u / 6.283) * 90 + z3 * 14},95%,${62 + z3 * 6}%,${Math.max(.08, a)})`; g.fillRect(X, Y, 1.6 * f + .6, 1.6 * f + .6)
      }
    }
    size(); raf = requestAnimationFrame(draw); window.addEventListener('resize', size); window.addEventListener('pointermove', move)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', size); window.removeEventListener('pointermove', move) }
  }, [])
  return <canvas ref={ref} className="vortex" aria-hidden="true" />
}
