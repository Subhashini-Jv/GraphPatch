import { useEffect, useState } from 'react'

// Red collage: an opt-in cut-paper look (torn edges, taped cards, halftone red, stop-motion jitter).
const KEY = 'gp.collage'
export const getCollage = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
export function setCollage(on) {
  try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* ignore */ }
  document.documentElement.classList.toggle('fx-collage', on)
  window.dispatchEvent(new Event('gp-collage'))
}
export function useCollage() {
  const [on, set] = useState(getCollage)
  useEffect(() => { const f = () => set(getCollage()); window.addEventListener('gp-collage', f); return () => window.removeEventListener('gp-collage', f) }, [])
  return on
}
export default function CollageFX() {
  useEffect(() => { document.documentElement.classList.toggle('fx-collage', getCollage()) }, [])
  return null
}
