import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Send, Volume2, VolumeX, RotateCcw, X, Minus } from 'lucide-react'
import { useBot } from '../services/bot'
import { useMood } from '../services/mood'
import Mascot from './Mascot'
import { patchbotChat } from '../services/api'
import { replay, setMuted, speak, stopSpeaking, useVoice } from '../services/voice'
import { useWorkspace } from '../services/workspace'
import { useLocation } from 'react-router-dom'
import { tipFor } from './PageGuide'

const CHIPS = ['What is GraphPatch?', 'What is path traversal?', 'What does G3 mean?', 'What does Verified mean?', 'Why did a patch fail?']
const HELLO = "Hi, I'm PatchBot, your guide to GraphPatch. Ask me about taint graphs, the three agents, the validation gates or the verdicts."

export default function PatchBot() {
  const { pathname } = useLocation()
  const [tip, setTip] = useState('')
  useEffect(() => { const t = tipFor(pathname); setTip(t); const id = setTimeout(() => setTip(""), 6500); return () => clearTimeout(id) }, [pathname])
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [msgs, setMsgs] = useState([])
  const [busy, setBusy] = useState(false)
  const end = useRef(null)
  const { scanId } = useWorkspace()
  const voice = useVoice()
  const { mood: routeMood } = useMood()

  useEffect(() => { if (open && !msgs.length) { setMsgs([{ r: 'bot', t: HELLO }]); speak(HELLO) } }, [open])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, busy])

  async function send(text) {
    const q = (text ?? input).trim()
    if (!q || busy) return
    setInput(''); setMsgs(m => [...m, { r: 'user', t: q }]); setBusy(true)
    try {
      const a = await patchbotChat(q, scanId)
      setMsgs(m => [...m, { r: 'bot', t: a.answer, src: a.source }]); speak(a.answer)
    } catch {
      setMsgs(m => [...m, { r: 'bot', t: "Sorry, I couldn't reach the GraphPatch backend. Start it with: python -m graphpatch_v2.server" }])
    } finally { setBusy(false) }
  }

  const ev = useBot().action
  const state = busy ? 'thinking' : voice.speaking ? 'talking' : ev === 'success' ? 'success' : ['working', 'investigating', 'explaining', 'reviewing'].includes(ev) ? 'thinking' : 'idle'
  return <div className="pb-root">
    <AnimatePresence>
      {open && <motion.div className="pb-window" initial={{ opacity: 0, y: 30, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: .96 }}>
        <header><div className="pb-title"><Mascot state={state} mood={busy ? 'thinking' : voice.speaking ? 'happy' : routeMood} talking={voice.speaking} size={54} /><div><b>PatchBot</b><small><i className="live" /> {busy ? 'Thinking…' : voice.speaking ? 'Speaking…' : 'AI assistant online'}</small></div></div>
          <div className="pb-ctl">
            <button title="Replay" onClick={replay}><RotateCcw size={15} /></button>
            <button title={voice.muted ? 'Unmute voice' : 'Mute voice'} onClick={() => setMuted(!voice.muted)}>{voice.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
            <button title="Minimize" onClick={() => { stopSpeaking(); setOpen(false) }}><Minus size={16} /></button>
          </div></header>
        <div className="pb-msgs">
          {msgs.map((m, i) => <div key={i} className={`pb-msg ${m.r}`}>{m.t}{m.src === 'model' && <small>answered by the model from the project knowledge</small>}</div>)}
          {busy && <div className="pb-msg bot typing"><b /><b /><b /></div>}
          <div ref={end} />
        </div>
        <div className="pb-chips">{CHIPS.map(c => <button key={c} onClick={() => send(c)}>{c}</button>)}</div>
        <footer><input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} placeholder="Ask PatchBot anything…" />
          <button className="send" onClick={() => send()} disabled={busy}><Send size={16} /></button></footer>
        <div className="pb-note">PatchBot explains. It never repairs code or decides verdicts.</div>
      </motion.div>}
    </AnimatePresence>
    {!open && <div className="pb-dock" title={tip || 'Ask PatchBot'}>

      <motion.button className="pb-launch" aria-label="Ask PatchBot" onClick={() => { setTip(''); setOpen(true) }} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: .5, type: 'spring' }} whileHover={{ scale: 1.06 }}>
        <Mascot mood={tip ? 'happy' : 'idle'} state="idle" size={64} /></motion.button></div>}
  </div>
}
