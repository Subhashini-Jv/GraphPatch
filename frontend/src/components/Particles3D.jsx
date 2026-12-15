import { useEffect, useRef } from 'react'

// A 3D particle field behind every screen: points in a deep box, perspective-projected, drifting toward the viewer, with faint links
// between near neighbours. The whole cloud turns slowly and leans toward the pointer (parallax). Decorative only.
export default function Particles3D() {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current, g = c.getContext('2d'), still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const N = 150, P = [...Array(N)].map(() => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * 2 - 1, h: 190 + Math.random() * 110 }))
    let W = 0, H = 0, raf = 0, px = 0, py = 0, tx = 0, ty = 0, last = 0
    const size = () => { const d = Math.min(devicePixelRatio || 1, 1.5); W = c.clientWidth; H = c.clientHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0) }
    const move = (e) => { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5 }
    const draw = (now) => {
      raf = requestAnimationFrame(draw); if (document.hidden || now - last < 33) return; last = now
      const t = still ? 0 : now / 1000; tx += (px - tx) * .05; ty += (py - ty) * .05
      g.clearRect(0, 0, W, H)
      const ay = t * .08 + tx * .9, ax = ty * .6, ca = Math.cos(ay), sa = Math.sin(ay), cb = Math.cos(ax), sb = Math.sin(ax), S = Math.max(W, H) * .62
      const pr = P.map(p => {
        if (!still) { p.z += .0016; if (p.z > 1) p.z -= 2 }
        const x1 = p.x * ca + p.z * sa, z1 = -p.x * sa + p.z * ca, y1 = p.y * cb - z1 * sb, z2 = p.y * sb + z1 * cb
        const f = 1.6 / (1.6 + z2); return { X: W / 2 + x1 * S * f, Y: H / 2 + y1 * S * f * .8, f, z: z2, h: p.h }
      })
      g.lineWidth = 1
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const a = pr[i], b = pr[j], dx = a.X - b.X, dy = a.Y - b.Y, d2 = dx * dx + dy * dy
        if (d2 < 7000) { g.strokeStyle = `hsla(${a.h},90%,65%,${(1 - d2 / 7000) * .22 * Math.min(a.f, b.f)})`; g.beginPath(); g.moveTo(a.X, a.Y); g.lineTo(b.X, b.Y); g.stroke() }
      }
      for (const p of pr) { g.fillStyle = `hsla(${p.h},95%,70%,${Math.min(.9, .25 + p.f * .4)})`; g.beginPath(); g.arc(p.X, p.Y, 1 + p.f * 1.8, 0, 6.283); g.fill() }
    }
    size(); raf = requestAnimationFrame(draw); addEventListener('resize', size); addEventListener('pointermove', move)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('pointermove', move) }
  }, [])
  return <canvas ref={ref} className="particles3d" aria-hidden="true" />
}
