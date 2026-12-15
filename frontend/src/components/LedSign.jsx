import { useEffect, useRef } from 'react'

// LED dot-matrix sign: text is rasterised, sampled on a grid and drawn as glowing LEDs that scroll.
export default function LedSign({ text, height = 34, color = '#50e08c' }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'), still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const PITCH = 4, ROWS = Math.floor(height / PITCH)
    const off = document.createElement('canvas'), og = off.getContext('2d', { willReadFrequently: true })
    const msg = `   ${text}   ✦   `
    off.height = ROWS; og.font = `700 ${ROWS - 1}px "DM Sans", sans-serif`
    off.width = Math.ceil(og.measureText(msg).width) + 2
    og.font = `700 ${ROWS - 1}px "DM Sans", sans-serif`; og.textBaseline = 'middle'; og.fillStyle = '#fff'; og.fillText(msg, 0, ROWS / 2 + 1)
    const px = og.getImageData(0, 0, off.width, ROWS).data, W = off.width
    let raf, x = 0, last = performance.now()
    const size = () => { cv.width = cv.clientWidth * devicePixelRatio; cv.height = height * devicePixelRatio; g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0) }
    size(); addEventListener('resize', size)
    const draw = now => {
      const dt = now - last; last = now; if (!still) x = (x + dt * 0.035) % W
      const cols = Math.ceil(cv.clientWidth / PITCH)
      g.clearRect(0, 0, cv.clientWidth, height)
      for (let c = 0; c < cols; c++) for (let r = 0; r < ROWS; r++) {
        const sx = Math.floor(x + c) % W, on = px[(r * W + sx) * 4 + 3] > 110
        g.beginPath(); g.arc(c * PITCH + PITCH / 2, r * PITCH + PITCH / 2, 1.35, 0, 6.283)
        if (on) { g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 6 } else { g.fillStyle = 'rgba(120,200,153,.10)'; g.shadowBlur = 0 }
        g.fill()
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size) }
  }, [text, height, color])
  return <div className="led-sign" role="marquee" aria-label={text}><canvas ref={ref} style={{ width: '100%', height }} aria-hidden="true" /></div>
}
