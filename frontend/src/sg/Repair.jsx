import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { BrainCircuit, Bot, Code2, MessageSquareText, ShieldCheck, Wrench } from 'lucide-react'
import { useWorkspace } from '../services/workspace'
import { Card, Empty, Head, Tag } from './parts'

const first = (t) => (t || '').split('\n').find(l => l.trim())?.slice(0, 110) || ''

export default function Repair() {
  const { scans, scanId, setScanId, scan, fix, job, startFix, status, online } = useWorkspace()
  const nav = useNavigate()
  const [engine, setEngine] = useState('rule')
  const j = job?.kind === 'fix' ? job : null
  const running = j?.status === 'running'
  const events = j?.events || fix?.events || []
  const has = (st) => events.some(e => e.stage === st)
  const done = !running && fix
  const final = fix?.tries?.[fix.tries.length - 1]
  const n = scan?.findings.length || 0
  const steps = [
    ['Plan', engine === 'rule' ? 'The rules choose the fix' : 'Planner reads the paths', has('planner') || (done && fix.engine === 'rule')],
    ['Patch', 'Coder writes the edits', has('coder') || done],
    ['Validate', 'Apply, parse, re-scan', has('check') || done],
    ['Critique', 'Only when a patch is rejected', has('critic')],
    ['Result', done ? (final?.status === 'closed' ? 'Every selected path closed' : 'Some paths remain') : 'Waiting', done],
  ]
  const start = async () => { try { await startFix(engine) } catch (e) { toast.error(e.message) } }
  const agents = [['Planner', BrainCircuit, 'planner', 'Reads the paths and plans the fix'], ['Coder', Code2, 'coder', 'Writes the edits'], ['Validator', ShieldCheck, 'check', 'Applies edits, parses, re-scans'], ['Critic', MessageSquareText, 'critic', 'Explains a rejected patch']]
  return <>
    <Head title="AI auto repair" desc="Planner, Coder and Critic work on the findings; every patch is checked by re-running the scan. Rule fix needs no model."
      action={<><button className="sg-btn p" disabled={!scan || running || !n} onClick={start}>{running ? 'Repairing…' : `Fix all ${n || ''} finding${n === 1 ? '' : 's'}`}</button>{done && <Link className="sg-btn" to="/results">See results</Link>}</>} />
    {online && !status?.key_set && <div className="sg-note warn">No model API key is set on the backend, so the agent engine is unavailable. The rule fix works without one (set GEMINI_API_KEY and restart to use the agents).</div>}
    <Card>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'end' }}>
        <label className="sg-field" style={{ margin: 0 }}><span>Project</span><select className="sg-in" style={{ width: 280 }} value={scanId || ''} onChange={e => setScanId(e.target.value)}><option value="">{scans.length ? 'Select a scanned project' : 'No projects scanned yet'}</option>{scans.map(s => <option key={s.id} value={s.id}>{s.name} · {s.findings}</option>)}</select></label>
        <div className="sg-tabs" style={{ margin: 0 }}><button className={engine === 'rule' ? 'on' : ''} onClick={() => setEngine('rule')}><Wrench size={14} style={{ verticalAlign: -2 }} /> Rule fix (no model)</button><button className={engine === 'agents' ? 'on' : ''} disabled={!status?.key_set} onClick={() => setEngine('agents')}><Bot size={14} style={{ verticalAlign: -2 }} /> AI agents</button></div>
      </div>
      <p style={{ fontSize: 13, color: '#6b7280', margin: '12px 0 0' }}>{engine === 'rule' ? 'Java path traversal gets a containment check. Python and JavaScript get the standard safe call (basename, quote, escape) or the data-only form of the dangerous call. Java findings of other types need the agents.' : 'The Planner, Coder and Critic loop from the paper (up to 3 tries). It repairs one kind of finding per run.'}</p>
    </Card>
    <div className="sg-pipe" style={{ marginTop: 18 }}>{steps.map(([t, s, ok]) => <div key={t} className={ok ? (t === 'Result' && final?.status !== 'closed' ? 'fail' : 'done') : running && !ok ? 'active' : ''}><b>{t}</b><small>{s}</small></div>)}</div>
    <div className="sg-grid g12">
      <Card title="Agents" sub="Each agent's last activity is inspectable in the log">
        {agents.map(([nme, I, st, d]) => { const ev = [...events].reverse().find(e => e.stage === st || (st === 'check' && e.stage === 'graph')); return <div className="sg-agent" key={nme}><i><I size={18} /></i><div><b>{nme}</b><small>{ev ? first(ev.text) : d}</small></div></div> })}
      </Card>
      <Card title="Log" sub={running ? 'Live' : fix ? 'Last repair of this project' : 'No repair yet'} action={fix && <Tag tone={fix.status === 'closed' ? 'g' : 'r'}>{fix.status}</Tag>}>
        {events.length ? <div className="sg-log">{events.map((e, i) => <div key={i}><b>[{e.stage}]</b> {e.text}</div>)}{running && <div>working…</div>}</div>
          : <Empty title="No repair yet">{scan ? 'Press the green button.' : 'Scan a project first.'}</Empty>}
        {done && <p style={{ fontSize: 12.5, color: '#6b7280', marginBottom: 0 }}>Checked by re-scan only; the web app does not build the project or run its tests. <a href="#" onClick={e => { e.preventDefault(); nav('/patch-review') }} style={{ color: '#15803d' }}>Review the patch</a></p>}
      </Card>
    </div>
  </>
}
