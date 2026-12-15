import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import blank from '../assets/patchbot-blank.png'

// The same PatchBot picture, with the face drawn live on top as SVG and moved by GSAP.
// Each mood sets the numbers below (eye size, tilt, gaze, mouth curves, brows, blush); GSAP tweens between them.
// The body is one picture, so body language is whole-body motion (bounce, tilt, sway), not new arm poses.
const BASE = { rx: 24, ry: 34, lry: 34, rry: 34, tilt: 0, dx: 0, dy: 0, joyL: 0, joyR: 0, w: 34, ut: 6, lt: 40, mr: 0, blush: .12, bl: 0, br: 0, bly: 0, bry: 0, bo: 0 }
export const MOODS = {
  idle: {}, happy: { blush: .35 }, greeting: { blush: .6, w: 38, lt: 46 },
  scanning: { rx: 26, ry: 36, lry: 36, rry: 36, dx: 9, w: 18, ut: 0, lt: 0, bl: -8, br: 8, bo: .9, bly: 4, bry: 4 },
  thinking: { dx: -9, dy: -12, rry: 28, w: 15, ut: -3, lt: 3, mr: 10, br: 14, bry: -10, bo: .9 },
  coding: { rx: 27, ry: 11, lry: 11, rry: 11, w: 26, ut: 14, lt: 14, bl: -6, br: 6, bo: .8, bly: 2, bry: 2 },
  critic: { lry: 34, rry: 11, w: 22, ut: 0, lt: 0, br: -16, bo: .9, bry: -6, mr: -5 },
  checking: { rx: 28, ry: 42, lry: 42, rry: 42, w: 13, ut: -15, lt: 15, bo: .6, bly: -8, bry: -8 },
  success: { joyL: 1, joyR: 1, w: 46, ut: 2, lt: 58, blush: 1 },
  worried: { tilt: 14, w: 26, ut: -17, lt: -6, bl: 20, br: -20, bo: 1, bly: -3, bry: -3 },
  sleepy: { ry: 6, lry: 6, rry: 6, w: 16, ut: 8, lt: 8, blush: .2 },
  surprised: { rx: 28, ry: 46, lry: 46, rry: 46, w: 15, ut: -24, lt: 24, bo: .8, bly: -14, bry: -14 },
  wink: { joyR: 1, w: 38, lt: 46, blush: .7 },
}
export const MOOD_NAMES = Object.keys(MOODS)

export default function PatchBotFace({ mood = 'idle', size = 200, talking = false, className = '' }) {
  const root = useRef(null), body = useRef(null), p = useRef({ ...BASE }), tl = useRef(null)
  const E = (id) => root.current?.querySelector(id)
  const paint = () => {
    const v = p.current, r = root.current; if (!r) return
    const set = (id, a) => { const el = r.querySelector(id); if (el) for (const k in a) el.setAttribute(k, a[k]) }
    const L = [205, 255], R = [355, 255]
    for (const [id, c, ry, tilt, joy] of [['#eL', L, v.lry, -v.tilt, v.joyL], ['#eR', R, v.rry, v.tilt, v.joyR]]) {
      const open = 1 - joy
      set(id, { cx: c[0] + v.dx, cy: c[1] + v.dy, rx: v.rx * open, ry: Math.max(.5, ry * open), transform: `rotate(${tilt} ${c[0]} ${c[1]})`, opacity: open })
      set(id + 'h', { cx: c[0] + v.dx - 7, cy: c[1] + v.dy - ry * .45 * open, rx: 7 * open, ry: 9 * open, opacity: open })
      set(id + 'h2', { cx: c[0] + v.dx + 8, cy: c[1] + v.dy + ry * .35 * open, rx: 3.5 * open, ry: 4 * open, opacity: open })
      set(id + 'j', { d: `M${c[0] - 24} ${c[1] + 12} Q${c[0]} ${c[1] - 30} ${c[0] + 24} ${c[1] + 12}`, opacity: joy })
    }
    const cx = 272, cy = 322, w = v.w, op = v.mr
    const top = cy + v.ut, bot = cy + v.lt
    set('#mouth', { d: `M${cx - w} ${cy} Q${cx} ${top * 2 - cy} ${cx + w} ${cy} Q${cx} ${bot * 2 - cy} ${cx - w} ${cy}Z`, transform: `rotate(${op} ${cx} ${cy})` })
    set('#tongue', { d: `M${cx - w * .45} ${cy + (bot - cy) * .72} Q${cx} ${cy + (bot - cy) * .35} ${cx + w * .45} ${cy + (bot - cy) * .72} Q${cx} ${cy + (bot - cy) * 1.0} ${cx - w * .45} ${cy + (bot - cy) * .72}Z`, opacity: Math.min(1, Math.max(0, (v.lt - v.ut - 26) / 20)) })
    set('#blL', { opacity: v.blush }); set('#blR', { opacity: v.blush })
    set('#brL', { d: `M${L[0] - 26 + v.dx} ${186 + v.bly + v.bl * .6} L${L[0] + 26 + v.dx} ${186 + v.bly - v.bl * .6}`, opacity: v.bo }); set('#brR', { d: `M${R[0] - 26 + v.dx} ${186 + v.bry - v.br * .6} L${R[0] + 26 + v.dx} ${186 + v.bry + v.br * .6}`, opacity: v.bo })
  }
  useEffect(() => { paint() }, [])
  // mood -> face
  useEffect(() => {
    const target = { ...BASE, ...MOODS[mood] }
    gsap.to(p.current, { ...target, duration: .45, ease: 'back.out(1.6)', onUpdate: paint })
    // whole-body motion for this mood
    tl.current?.kill(); gsap.set(body.current, { clearProps: 'all' })
    const t = gsap.timeline({ repeat: -1, yoyo: true, defaults: { ease: 'sine.inOut' } }); tl.current = t
    const m = { idle: [() => t.to(body.current, { y: -7, duration: 1.4 })], happy: [() => t.to(body.current, { y: -9, rotate: 2, duration: 1 })],
      greeting: [() => t.to(body.current, { y: -8, rotate: -4, duration: .5, ease: 'power1.inOut' })],
      scanning: [() => t.fromTo(body.current, { x: -8, rotate: -2 }, { x: 8, rotate: 2, duration: 1.1 })],
      thinking: [() => t.to(body.current, { rotate: -5, y: -4, duration: 1.6 })], coding: [() => t.to(body.current, { y: 3, duration: .22, ease: 'none' })],
      critic: [() => t.to(body.current, { rotate: 4, x: 3, duration: 1.8 })], checking: [() => t.to(body.current, { scale: 1.05, duration: .5 })],
      success: [() => t.to(body.current, { y: -22, rotate: 6, duration: .38, ease: 'power2.out' })], worried: [() => t.fromTo(body.current, { x: -3 }, { x: 3, duration: .08, ease: 'none', repeat: 5, yoyo: true }).to({}, { duration: 1.2 })],
      sleepy: [() => t.to(body.current, { rotate: 6, y: 4, duration: 2.4 })], surprised: [() => t.fromTo(body.current, { scale: .96 }, { scale: 1.08, duration: .3, ease: 'back.out(3)' })],
      wink: [() => t.to(body.current, { rotate: -4, y: -6, duration: 1 })] }
    ;(m[mood] || m.idle)[0]()
    return () => { t.kill() }
  }, [mood])
  // blinking (not while eyes are already closed/joyful)
  useEffect(() => {
    let alive = true, h
    const blink = () => { if (!alive) return; const v = p.current; if (v.joyL < .5 && v.ry > 12) { const o = { l: v.lry, r: v.rry }; gsap.timeline().to(v, { lry: 2, rry: 2, duration: .07, onUpdate: paint }).to(v, { lry: o.l, rry: o.r, duration: .12, onUpdate: paint }) } h = setTimeout(blink, 2200 + Math.random() * 2600) }
    h = setTimeout(blink, 1800); return () => { alive = false; clearTimeout(h) }
  }, [])
  // talking: the mouth opens and closes while PatchBot speaks
  useEffect(() => {
    if (!talking) return
    const v = p.current, base = { lt: v.lt, ut: v.ut }, tw = gsap.to(v, { lt: base.lt + 16, duration: .17, yoyo: true, repeat: -1, ease: 'sine.inOut', onUpdate: paint })
    return () => { tw.kill(); gsap.to(v, { lt: (MOODS[mood]?.lt ?? BASE.lt), duration: .2, onUpdate: paint }) }
  }, [talking, mood])
  const fx = { success: '✨', thinking: '?', surprised: '!', worried: '💧', sleepy: 'z', checking: '🔍', coding: '⌨', scanning: '📡', critic: '🧐' }[mood]
  return <div ref={root} className={`pbface ${mood} ${className}`} style={{ width: size, height: size * 640 / 588 }}>
    <div ref={body} className="pbf-body"><img src={blank} alt="PatchBot" draggable={false} />
      <svg viewBox="0 0 588 640" aria-hidden="true">
        <defs><linearGradient id="eyeg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#167f42" /><stop offset="1" stopColor="#1f4830" /></linearGradient><linearGradient id="mg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#235538" /><stop offset="1" stopColor="#178444" /></linearGradient></defs>
        <ellipse id="blL" cx="150" cy="300" rx="26" ry="13" fill="#7ee8aa" opacity=".12" filter="blur(6px)" /><ellipse id="blR" cx="402" cy="300" rx="26" ry="13" fill="#7ee8aa" opacity=".12" filter="blur(6px)" />
        <path id="brL" stroke="#235337" strokeWidth="7" strokeLinecap="round" opacity="0" /><path id="brR" stroke="#235337" strokeWidth="7" strokeLinecap="round" opacity="0" />
        {['L', 'R'].map(s => <g key={s}><ellipse id={`e${s}`} fill="url(#eyeg)" stroke="#2ad672" strokeWidth="2.5" /><ellipse id={`e${s}h`} fill="#fff" /><ellipse id={`e${s}h2`} fill="#cdeedb" /><path id={`e${s}j`} fill="none" stroke="#235337" strokeWidth="9" strokeLinecap="round" opacity="0" /></g>)}
        <path id="mouth" fill="url(#mg)" stroke="#235337" strokeWidth="4" strokeLinejoin="round" /><path id="tongue" fill="#8eebb5" opacity="0" />
      </svg>
      {fx && <span className="pbf-fx" key={mood}>{fx}</span>}
    </div></div>
}
