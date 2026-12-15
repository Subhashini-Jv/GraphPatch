import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Activity, Code2, GitBranch, Music2, RotateCw, ShieldCheck, Sparkles, Hand } from 'lucide-react'
import bot from '../assets/patchbot.png'
import { ACTIONS as BOT_LABEL, useBot } from '../services/bot'

// Body motion per action. Only 'think' and 'talk' follow real events (a running repair, PatchBot speaking); the rest are on-demand.
const MOTION = {
  idle: { y: [0, -8, 0], rotate: 0, scale: 1, transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } },
  wave: { y: [0, -6, 0], rotate: [0, -6, 6, -6, 6, 0], transition: { duration: 1.6, repeat: Infinity } },
  dance: { y: [0, -26, 0, -26, 0], rotate: [-10, 10, -10, 10, -10], scale: [1, 1.06, 1, 1.06, 1], x: [-14, 14, -14, 14, -14], transition: { duration: 1.1, repeat: Infinity, ease: 'easeInOut' } },
  spin: { rotateY: [0, 360], y: [0, -14, 0], transition: { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } },
  investigating: { x: [0, 10, 0], rotate: [0, 5, 0], transition: { duration: 1.6, repeat: Infinity } },
  explaining: { rotate: [-3, 3, -3], y: [0, -6, 0], transition: { duration: 1.4, repeat: Infinity } },
  working: { y: [0, -3, 0, -3, 0], scale: [1, 1.02, 1], transition: { duration: .5, repeat: Infinity } },
  reviewing: { rotate: [0, -8, 0], x: [0, -8, 0], transition: { duration: 2, repeat: Infinity } },
  warning: { x: [0, -8, 8, -8, 8, 0], transition: { duration: .6, repeat: 3 } },
  success: { y: [0, -22, 0], scale: [1, 1.08, 1], transition: { duration: .7, repeat: Infinity } },
  talk: { scale: [1, 1.05, 1], y: [0, -4, 0], transition: { duration: .45, repeat: Infinity } },
  think: { rotate: [-3, 3, -3], y: [0, -5, 0], transition: { duration: 1.4, repeat: Infinity } },
}
const ACTIONS = [['wave', Hand, 'Wave'], ['dance', Music2, 'Dance'], ['spin', RotateCw, 'Spin']]

export default function HoloBot({ thinking = false, talking = false, size = 300 }) {
  const [act, setAct] = useState('idle')
  const t = useRef(null)
  const run = (a) => { clearTimeout(t.current); setAct(a); t.current = setTimeout(() => setAct('idle'), 4500) }
  useEffect(() => () => clearTimeout(t.current), [])
  const ev = useBot().action
  const state = ev !== 'idle' && MOTION[ev] ? ev : thinking ? 'think' : talking ? 'talk' : act
  return <div className={`holobot ${state} ev-${ev}`}>
    <div className="hb-stage" style={{ height: size }}>
      <i className="hb-ring a" /><i className="hb-ring b" /><i className="hb-beam" />
      {[ShieldCheck, Code2, GitBranch, Activity].map((I, i) => <span key={i} className={`hb-chip c${i}`}><I size={18} /></span>)}
      <motion.img key={state === 'spin' ? 'spin' : 'body'} src={bot} alt="PatchBot" draggable={false} style={{ height: size * 0.82 }} animate={MOTION[state]} onClick={() => run('wave')} />
      <i className="hb-base" />
      {state === 'dance' && <><Sparkles className="hb-fx f1" size={20} /><Music2 className="hb-fx f2" size={20} /><Sparkles className="hb-fx f3" size={16} /></>}
    </div>
    <div className="hb-actions">{ACTIONS.map(([k, I, l]) => <button key={k} onClick={() => run(k)} className={act === k ? 'on' : ''}><I size={14} /> {l}</button>)}</div>
    <small className="hb-state">{BOT_LABEL[ev] && ev !== 'idle' ? BOT_LABEL[ev] : state === 'talk' ? 'Speaking' : state === 'idle' ? 'Click PatchBot or an action' : state}</small>
  </div>
}
