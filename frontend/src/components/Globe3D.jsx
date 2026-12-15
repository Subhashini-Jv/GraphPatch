import { useEffect, useRef } from 'react'

// A small rotating globe of particles for the motion bands. Its points ripple outward in a travelling wave.
export default function Globe3D() {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current, g = c.getContext('2d'), still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const P = []; for (let i = 0; i < 420; i++) { const y = 1 - (i / 419) * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; P.push([Math.cos(a) * r, y, Math.sin(a) * r]) }
    let raf = 0, W = 0, H = 0
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0) }
    const draw = (now) => {
      raf = requestAnimationFrame(draw); if (document.hidden) return
      const t = still ? 0 : now / 1000; g.clearRect(0, 0, W, H); const R = Math.min(H * .42, W * .45), cx = W / 2, cy = H / 2, ca = Math.cos(t * .6), sa = Math.sin(t * .6), tilt = .35, ct = Math.cos(tilt), st = Math.sin(tilt)
      for (const [x, y, z] of P) {
        const w = 1 + Math.sin(y * 6 - t * 2.4) * .06, x1 = x * ca + z * sa, z1 = -x * sa + z * ca, y1 = y * ct - z1 * st, z2 = y * st + z1 * ct
        const f = 2.6 / (2.6 + z2), a = .15 + .85 * ((z2 + 1) / 2)
        g.fillStyle = `hsla(${190 + (y + 1) * 55},95%,${60 + z2 * 12}%,${a})`; g.fillRect(cx + x1 * R * w * f, cy + y1 * R * w * f, 1.5 * f + .5, 1.5 * f + .5)
      }
    }
    size(); raf = requestAnimationFrame(draw); addEventListener('resize', size); return () => { cancelAnimationFrame(raf); removeEventListener('resize', size) }
  }, [])
  return <canvas ref={ref} className="globe3d" aria-hidden="true" />
}
