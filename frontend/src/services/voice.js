// PatchBot's voice. Fixed lines (welcome, tour, page tips, event lines) are pre-recorded with a natural neural female voice and
// ship in static/voice, so they sound the same on every machine. Any other text (chat answers, live numbers) falls back to the
// browser's text-to-speech, preferring a natural or online female English voice.
import { useSyncExternalStore } from 'react'

const NATURAL = /(natural|online|neural|premium|enhanced)/i
const FEMALE = /(zira|aria|jenny|samantha|karen|susan|moira|tessa|fiona|hazel|libby|sonia|natasha|female|google uk english female|google us english)/i
const state = { speaking: false, muted: (() => { try { return localStorage.getItem('gp.muted') === '1' } catch { return false } })(), text: '' }
const listeners = new Set()
const emit = () => listeners.forEach(l => l())
const snapshot = () => state
// useSyncExternalStore needs a new object per change
let snap = { ...state }
const refresh = () => { snap = { ...state }; emit() }

export const voiceSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export const getAccent = () => { try { return localStorage.getItem('gp.accent') || 'en-US' } catch { return 'en-US' } }
export const setAccent = (a) => { try { localStorage.setItem('gp.accent', a) } catch { /* private mode */ } }
export const voiceNames = () => voiceSupported() ? window.speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)) : []

function pickVoice() {
  if (!voiceSupported()) return null
  const accent = getAccent()
  const all = window.speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang))
  const same = all.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(accent.toLowerCase()))
  const pool = same.length ? same : all
  return pool.find(v => NATURAL.test(v.name) && FEMALE.test(v.name)) || pool.find(v => NATURAL.test(v.name)) || pool.find(v => FEMALE.test(v.name)) || pool[0] || null
}

// ---- recorded lines ----
const hash = (t) => { let x = 5381; for (const ch of t) x = ((x * 33) ^ ch.codePointAt(0)) >>> 0; return x.toString(16) }
const norm = (t) => t.replace(/[`*#]/g, '').trim()
let manifest = null
const manifestReady = typeof fetch === 'function' ? fetch('/static/voice/manifest.json').then(r => r.ok ? r.json() : {}).then(m => { manifest = m }).catch(() => { manifest = {} }) : Promise.resolve()
let clip = null
const stopClip = () => { if (clip) { clip.onended = clip.onerror = null; clip.pause(); clip = null } }

function speakBrowser(text, onEnd) {
  if (!voiceSupported()) { onEnd && onEnd(); refresh(); return }
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const v = pickVoice()
  if (v) u.voice = v
  u.lang = getAccent(); u.rate = 1; u.pitch = 1.05
  u.onstart = () => { state.speaking = true; refresh() }
  u.onend = u.onerror = () => { state.speaking = false; refresh(); onEnd && onEnd() }
  window.speechSynthesis.speak(u)
}

export function speak(text, onEnd) {
  state.text = text
  if (state.muted || !text) { onEnd && onEnd(); refresh(); return }
  const t = norm(text), my = ++seq
  stopClip(); if (voiceSupported()) window.speechSynthesis.cancel()
  manifestReady.then(() => {
    if (my !== seq) return                                  // a newer line replaced this one
    const f = manifest && manifest[hash(t)]
    if (!f) return speakBrowser(t, onEnd)
    const a = new Audio('/static/voice/' + f); clip = a
    const done = () => { if (clip === a) clip = null; state.speaking = false; refresh(); onEnd && onEnd() }
    a.onplay = () => { state.speaking = true; refresh() }
    a.onended = done
    a.onerror = () => { stopClip(); state.speaking = false; speakBrowser(t, onEnd) }
    a.play().catch(() => { clip = null; state.speaking = false; refresh(); onEnd && onEnd() })   // the browser blocks audio before a click
  })
}
let seq = 0

export function stopSpeaking() {
  seq++; stopClip()
  if (voiceSupported()) window.speechSynthesis.cancel()
  state.speaking = false; refresh()
}

export function replay() { speak(state.text) }

export function setMuted(m) {
  state.muted = m
  try { localStorage.setItem('gp.muted', m ? '1' : '0') } catch { /* private mode */ }
  if (m) stopSpeaking(); else refresh()
}

export function useVoice() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => snap)
}

if (voiceSupported()) window.speechSynthesis.onvoiceschanged = () => {}   // voices load lazily in Chrome
