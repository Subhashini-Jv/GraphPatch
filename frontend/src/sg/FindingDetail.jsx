import { useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, Bot, GitBranch, Wrench } from 'lucide-react'
import { LANG_LABEL, cweShort } from '../services/api'
import { useWorkspace } from '../services/workspace'
import { polyglot } from './lang'
import { ADVICE, Card, Empty, Head, SEV_TAG, Tag, cap, causeOf, sevOf } from './parts'

export default function FindingDetail() {
  const [q] = useSearchParams()
  const { scan, startFix, status, job } = useWorkspace()
  const nav = useNavigate()
  const f = scan?.findings.find(x => x.key === q.get('key')) || scan?.findings[0]
  const running = job?.status === 'running'
  if (!f) return <><Head title="Finding detail" /><Card><Empty title="No finding selected">Open one from Code Analysis.</Empty></Card></>
  const lang = polyglot(f.file)
  const idx = scan.findings.indexOf(f) + 1
  const go = async (engine) => { try { await startFix(engine, [f.key]); nav('/repair') } catch (e) { toast.error(e.message) } }
  const ruleOk = lang !== 'java' || ['CWE-022', 'CWE-089', 'CWE-328', 'CWE-338', 'CWE-798'].includes(f.cwe)
  return <>
    <Head title={`GP-${String(idx).padStart(3, '0')} · ${f.cwe_name}`} desc={`${f.cls}.${f.method} in ${f.file}, line ${f.line}`}
      action={<><button className="sg-btn" onClick={() => nav('/analysis')}><ArrowLeft size={15} /> All findings</button><button className="sg-btn" onClick={() => nav(`/taint-graph?key=${encodeURIComponent(f.key)}`)}><GitBranch size={15} /> Graph</button>
        <button className="sg-btn" disabled={running || !ruleOk} title={ruleOk ? 'Rule-based fix, no model' : 'No rule for this Java CWE; use the agents'} onClick={() => go('rule')}><Wrench size={15} /> Rule fix</button>
        <button className="sg-btn p" disabled={running || !status?.key_set} title={status?.key_set ? 'Planner, Coder, Critic' : 'Needs a model API key on the backend'} onClick={() => go('agents')}><Bot size={15} /> Start AI repair</button></>} />
    <div className="sg-grid g4">{[['ID', `GP-${String(idx).padStart(3, '0')}`], ['Severity', <Tag tone={SEV_TAG[sevOf(f)]}>{cap(sevOf(f))} · {f.risk?.score}</Tag>], ['CWE', cweShort(f.cwe)], ['Language', LANG_LABEL[lang]]].map(([k, v]) => <Card key={k}><div className="sg-kpi"><span>{k}</span><b style={{ fontSize: 22 }}>{v}</b></div></Card>)}</div>
    <div className="sg-grid g2">
      <Card title="Vulnerable code" sub={`${f.file}:${f.line}`}>
        {f.snippet ? <div className="sg-code">{f.snippet.lines.map((l, i) => { const n = f.snippet.start + i; return <div key={n} className={f.snippet.highlight.includes(n) ? 'hl' : ''}><span>{n}</span><span>{l || ' '}</span></div> })}</div> : <Empty title="No snippet" />}
      </Card>
      <Card title="Attack path" sub="Source → path construction → sink">
        <ol className="sg-flow">{f.nodes.map((n, i) => <li key={i} className={n.kind}><small>{n.kind === 'step' ? 'path construction' : n.kind}{n.line ? ` · line ${n.line}` : ''}</small>{n.text}</li>)}</ol>
      </Card>
    </div>
    <div className="sg-grid g2">
      <Card title="Cause"><p style={{ margin: 0, lineHeight: 1.65, fontSize: 14 }}>{causeOf(f)}</p>
        <ul style={{ color: '#4b5563', fontSize: 13, lineHeight: 1.7, paddingLeft: 18 }}>{(f.risk?.why || []).map((w, i) => <li key={i}>{w}</li>)}</ul></Card>
      <Card title="Recommended remediation"><p style={{ margin: 0, lineHeight: 1.65, fontSize: 14 }}>{ADVICE[f.cwe]}</p>
        {lang !== 'java' && <div className="sg-note warn" style={{ marginTop: 14, marginBottom: 0 }}>{LANG_LABEL[lang]} uses the lightweight scan. The rule fix is checked by a re-scan only; it is not part of the paper's evaluation, which covers Java.</div>}</Card>
    </div>
  </>
}
