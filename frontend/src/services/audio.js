// GraphPatch sound identity: every sound is synthesised with the Web Audio API (no audio files), soft and short.
// Sounds are optional, default to 35% volume, and only play for real events (a stage starting, a gate result), never on small clicks.
import { useSyncExternalStore } from 'react'

const KEY = 'gp.audio'
const load = () => { try { return { sfx: true, ambient: false, volume: 0.35, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { sfx: true, ambient: false, volume: 0.35 } } }
let st = load(), snap = { ...st }
const ls = new Set()
const commit = () => { snap = { ...st }; try { localStorage.setItem(KEY, JSON.stringify(st)) } catch { /* private mode */ } ls.forEach(l => l()) }
export const useAudio = () => useSyncExternalStore(cb => { ls.add(cb); return () => ls.delete(cb) }, () => snap)

let ctx = null, master = null, amb = null
function ensure() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext
    if (!C) return null
    ctx = new C(); master = ctx.createGain(); master.gain.value = st.volume * 0.5
    const echo = ctx.createDelay(); echo.delayTime.value = 0.18
    const fb = ctx.createGain(); fb.gain.value = 0.28; const wet = ctx.createGain(); wet.gain.value = 0.35
    master.connect(ctx.destination); master.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})   // browsers require a user gesture first
  return ctx
}
// unlock audio on the first click or key press
if (typeof window !== 'undefined') ['pointerdown', 'keydown'].forEach(e => window.addEventListener(e, () => { if (st.sfx || st.ambient) ensure(); if (st.ambient) startAmbient() }, { once: true }))

function tone(freq, t, dur, { type = 'sine', gain = 0.5, to = null, attack = 0.01 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05)
}
const SOUNDS = {
  arrival: (t) => { tone(2349, t, 0.18, { gain: 0.12 }); tone(784, t + 0.08, 0.45, { gain: 0.4 }); tone(1175, t + 0.3, 0.7, { gain: 0.4 }) },     // PatchBot arrival: two-note holographic chime
  think: (t) => { [0, 0.28, 0.56].forEach((d, i) => tone(330 + i * 40, t + d, 0.3, { gain: 0.22 })); tone(1568, t + 0.2, 0.6, { gain: 0.05 }) },
  scan: (t) => { tone(240, t, 0.9, { type: 'sawtooth', to: 1800, gain: 0.07 }); tone(1800, t + 0.85, 0.25, { gain: 0.12 }) },                    // attack path detected: scanning pulse
  repair: (t) => { [0, 0.07, 0.15, 0.21, 0.3, 0.37].forEach((d, i) => tone(1500 + (i % 3) * 260, t + d, 0.05, { type: 'square', gain: 0.05 })); tone(880, t + 0.55, 0.3, { gain: 0.22 }) },
  success: (t) => { tone(659, t, 0.35, { gain: 0.32 }); tone(880, t + 0.12, 0.4, { gain: 0.32 }); tone(1319, t + 0.26, 0.6, { gain: 0.28 }) },
  warning: (t) => { tone(150, t, 0.3, { gain: 0.45 }); tone(125, t + 0.28, 0.4, { gain: 0.45 }) },
  verified: (t) => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.13, 0.9 - i * 0.08, { gain: 0.3 })) },                       // evaluation complete
  plausible: (t) => { tone(523, t, 0.5, { gain: 0.3 }); tone(659, t + 0.2, 0.7, { gain: 0.26 }) },
  rejected: (t) => { tone(262, t, 0.5, { gain: 0.35 }); tone(196, t + 0.25, 0.8, { gain: 0.35 }) },
}
export function play(name) {
  if (!st.sfx || !SOUNDS[name]) return
  const c = ensure(); if (!c || c.state !== 'running') return
  master.gain.setTargetAtTime(st.volume * 0.5, c.currentTime, 0.01)
  SOUNDS[name](c.currentTime + 0.02)
}
export const playVerdict = (v) => play({ verified: 'verified', plausible: 'plausible', rejected: 'rejected' }[String(v).toLowerCase()] || 'plausible')

function startAmbient() {
  const c = ensure(); if (!c || amb) return
  const g = c.createGain(); g.gain.value = 0.0001; g.connect(c.destination)
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 0.25; lfo.connect(lg)
  const oscs = [55, 82.4, 110.6].map(f => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const og = c.createGain(); og.gain.value = 0.5; o.connect(og); og.connect(g); lg.connect(og.gain); o.start(); return o })
  lfo.start(); g.gain.setTargetAtTime(st.volume * 0.05, c.currentTime, 1.5)
  amb = { g, oscs, lfo }
}
function stopAmbient() { if (!amb) return; const { g, oscs, lfo } = amb; g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4); setTimeout(() => { oscs.forEach(o => o.stop()); lfo.stop() }, 1500); amb = null }

export function setAudio(patch) {
  st = { ...st, ...patch }; commit()
  if (master && ctx) master.gain.setTargetAtTime(st.volume * 0.5, ctx.currentTime, 0.02)
  if (amb) amb.g.gain.setTargetAtTime(st.volume * 0.05, ctx.currentTime, 0.3)
  if ('ambient' in patch) patch.ambient ? startAmbient() : stopAmbient()
}
if (st.ambient) { /* resumes after the first gesture (see listener above) */ }
