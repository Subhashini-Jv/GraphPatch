import { useRef, useState } from 'react'
import { Send } from 'lucide-react'
import { patchbotChat } from '../services/api'
import { useWorkspace } from '../services/workspace'
import { Card, Head } from './parts'

const ASK = ['What does path traversal mean?', 'How does the rule fix work?', 'What does the scan not check?', 'Why is Python marked lightweight?']
export default function Assistant() {
  const { scanId } = useWorkspace()
  const [msgs, setMsgs] = useState([{ r: 'bot', t: 'Hi, I am PatchBot. Ask me about a finding, a fix, or what the scanner can and cannot check.' }])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef(null)
  const send = async (m) => {
    const q = (m ?? text).trim(); if (!q || busy) return
    setText(''); setMsgs(x => [...x, { r: 'me', t: q }]); setBusy(true)
    try { const a = await patchbotChat(q, scanId); setMsgs(x => [...x, { r: 'bot', t: a.reply || a.answer || a.message || JSON.stringify(a) }]) }
    catch (e) { setMsgs(x => [...x, { r: 'bot', t: `I could not answer: ${e.message}` }]) } finally { setBusy(false); setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth' }), 50) }
  }
  return <><Head title="PatchBot assistant" desc="Ask about the selected project's findings and fixes." />
    <Card><div className="sg-chat">{msgs.map((m, i) => <div key={i} className={m.r}>{m.t}</div>)}{busy && <div className="bot">…</div>}<span ref={end} /></div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>{ASK.map(a => <button key={a} className="sg-btn s" onClick={() => send(a)}>{a}</button>)}</div>
      <div style={{ display: 'flex', gap: 10 }}><input className="sg-in" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} placeholder="Ask PatchBot…" /><button className="sg-btn p" onClick={() => send()}><Send size={15} /></button></div></Card></>
}
