import { useEffect, useRef, useState } from 'react'
import { Hand, Music2, PartyPopper, RotateCw } from 'lucide-react'
import Robot3D from './Robot3D'
import { ACTIONS as LABEL, useBot } from '../services/bot'

const BTN = [['wave', Hand, 'Wave'], ['dance', Music2, 'Dance'], ['spin', RotateCw, 'Spin'], ['success', PartyPopper, 'Celebrate']]

// The 3D PatchBot. Its pose follows real events (a running repair, a failed or passed check) and PatchBot speaking; the buttons are for demos.
export default function HoloBot3D({ thinking = false, talking = false, height = 340 }) {
  const [act, setAct] = useState('idle')
  const t = useRef(null)
  const ev = useBot().action
  const run = (a) => { clearTimeout(t.current); setAct(a); t.current = setTimeout(() => setAct('idle'), 4500) }
  useEffect(() => () => clearTimeout(t.current), [])
  const mode = ev !== 'idle' ? ev : thinking ? 'thinking' : act !== 'idle' ? act : 'idle'
  return <div className={`holobot h3d ev-${ev}`}>
    <div className="hb-stage3" style={{ height }}><Robot3D mode={mode} talking={talking} /></div>
    <div className="hb-actions">{BTN.map(([k, I, l]) => <button key={k} onClick={() => run(k)} className={act === k ? 'on' : ''}><I size={14} /> {l}</button>)}</div>
    <small className="hb-state">{ev !== 'idle' ? LABEL[ev] : talking ? 'Speaking' : 'Drag to turn PatchBot'}</small>
  </div>
}
