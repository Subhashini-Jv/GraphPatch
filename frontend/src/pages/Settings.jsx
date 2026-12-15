import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Bot, Code2, Cpu, Database, FlaskConical, Play, Settings2 } from 'lucide-react'
import { Field, InfoBanner, JobLog, PageHeader, Panel, StatusPill } from '../components/UI'
import { api, tone } from '../services/api'
import { useWorkspace } from '../services/workspace'
import { play, setAudio, useAudio } from '../services/audio'
import { setCollage, useCollage } from '../components/CollageFX'
import { getAccent, setAccent, setMuted, speak, useVoice } from '../services/voice'

function ModelPanel({ status, refresh, online }) {
  const [provider, setProvider] = useState('gemini'), [model, setModel] = useState(''), [key, setKey] = useState('')
  const [fb, setFb] = useState(true), [busy, setBusy] = useState(false)
  useEffect(() => { if (status) { setProvider(status.provider || 'gemini'); setModel(status.model || ''); setFb((status.chain || []).length > 1) } }, [status?.provider, status?.model, (status?.chain || []).length])
  const save = async () => {
    setBusy(true)
    try { const body = { provider, model: model.trim(), fallback: fb }; if (key.trim()) body.api_key = key.trim(); await api.config(body); setKey(''); await refresh(); toast.success('Model settings saved for this session') }
    catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  const chain = status?.chain || []
  return <Panel title="Model and key" subtitle="Free to use: a free Google AI Studio key is enough">
    <div className="form-stack">
      <Field label="Provider"><select value={provider} onChange={e => { setProvider(e.target.value); if (e.target.value === 'gemini') setModel('gemini-3.8-flash') }}>{(status?.providers || ['gemini']).map(p => <option key={p} value={p}>{p}{p === 'ollama' ? ' (local, no key)' : ''}</option>)}</select></Field>
      <Field label="Model" hint={provider === 'gemini' ? 'Free-tier Gemini models: ' + (status?.free_models || []).join(', ') : provider === 'ollama' ? 'The name of a model you pulled in Ollama (for example a Gemma or Qwen coder model)' : ''}><input list="gp-models" value={model} onChange={e => setModel(e.target.value)} /><datalist id="gp-models">{(status?.free_models || []).map(m => <option key={m} value={m} />)}</datalist></Field>
      {provider !== 'ollama' && <Field label="API key" hint="Kept in the server's memory for this session only; never saved to disk or shown again. To keep it, set the environment variable before starting the server."><input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} placeholder={status?.key_set ? 'a key is already set' : 'paste your key'} /></Field>}
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={fb} onChange={e => setFb(e.target.checked)} /> When a free model is rate-limited, switch to the next free model automatically</label>
      <button className="button primary" disabled={!online || busy || !model.trim()} onClick={save}>Save</button>
      <div className="callout"><Bot size={17} /><span>{chain.length > 1 ? <>Order the agents will try: <b>{chain.join(' → ')}</b>. Different models can give different repairs; every result records the model that produced it.</> : <>The agents will use <b>{status?.model || '—'}</b> only.</>} The free tier has rate limits and Google may use free-tier prompts to improve its products, so do not send private code on it.</span></div>
    </div></Panel>
}

export default function Settings() {
  const collage = useCollage()
  const [mood, setMood] = useState('happy')
  const { online, status, job, follow, refresh } = useWorkspace()
  const au = useAudio(), vo = useVoice()
  const [accent, setAcc] = useState(getAccent())
  const [cve, setCve] = useState('')
  const [mode, setMode] = useState('full')
  const [cves, setCves] = useState([])
  useEffect(() => { if (online) api.benchmark().then(b => setCves((b.cves || []).map(c => c.cve))).catch(() => {}) }, [online])
  const benchJob = job?.kind === 'benchmark' ? job : null
  const running = job?.status === 'running'
  const run = async () => {
    try { follow(await api.benchmarkRun(cve.trim(), mode)) } catch (e) { toast.error(e.message) }
  }
  const modes = status?.modes || {}

  return <><PageHeader eyebrow="WORKSPACE CONFIGURATION" title="Settings" description="What the backend is configured with, and the CWE-Bench-Java benchmark harness."/>
    {online === false && <InfoBanner>The backend is offline. Start it with <b>python -m graphpatch_v2.server</b>.</InfoBanner>}
    <ModelPanel status={status} refresh={refresh} online={online} />
    <div className="two-column">
      <Panel title="Model provider" subtitle="Used by the Planner, Coder and Critic">
        <div className="settings-row"><div className="settings-icon"><Bot size={18}/></div><div><b>Model</b><span>{status?.model || '—'}</span></div><StatusPill tone={status?.key_set ? 'success' : 'warning'}>{status ? (status.key_set ? 'ready' : 'no key') : 'unknown'}</StatusPill></div>
        <div className="settings-row"><div className="settings-icon"><Settings2 size={18}/></div><div><b>Backend</b><span>GraphPatch {status?.version || '—'} · results in {status?.results_dir || '—'}</span></div><StatusPill tone={online ? 'success' : 'danger'}>{online ? 'online' : 'offline'}</StatusPill></div>
        <pre className="code-block" style={{ padding: 12, whiteSpace: 'pre-wrap' }}>{`# Gemini (the paper's runs)
export GEMINI_API_KEY=...
# PowerShell: $env:GEMINI_API_KEY="..."

# or Qwen2.5-Coder through Ollama, no key
export GP_LLM_PROVIDER=ollama
export GP_LLM_MODEL=qwen2.5-coder-24k   # see README: ollama create ...

python -m graphpatch_v2.server`}</pre></Panel>
      <Panel title="Benchmark run" subtitle="Run one CWE-Bench-Java CVE through the harness (needs Docker or a JDK and the dataset)">
        <div className="form-stack">
          <Field label="CVE" hint="Pick one of the paper's CVEs (graphpatch_v2/paper_cves.txt)"><input list="gp-cves" value={cve} onChange={e => setCve(e.target.value)} placeholder="CVE-YYYY-NNNNN"/><datalist id="gp-cves">{cves.map(c => <option key={c} value={c}/>)}</datalist></Field>
          <Field label="Approach"><select value={mode} onChange={e => setMode(e.target.value)}>{(Object.keys(modes).length ? Object.entries(modes) : [['full', 'GraphPatch']]).map(([k, v]) => <option key={k} value={k}>{k} · {v}</option>)}</select></Field>
          <button className="button primary" disabled={!online || running || !/^CVE-\d{4}-\d+$/.test(cve.trim())} onClick={run}><Play size={15}/> Run</button>
          {benchJob && <><StatusPill tone={tone(benchJob.status)}>{benchJob.title} · {benchJob.status}</StatusPill><JobLog job={benchJob}/></>}
          <div className="callout"><FlaskConical size={17}/><span>For the whole table use <b>run_qwen.sh</b> / <b>run_qwen.ps1</b>; add <b>--paper-mode</b> to switch off every enhancement beyond the paper.</span></div>
        </div></Panel>
    </div>
    <Panel title="Analysis configuration" subtitle="Fixed by the paper's method">
      <div className="settings-row"><div className="settings-icon"><Database size={18}/></div><div><b>Java parser</b><span>javalang · the paper's analysis (fields, calls between methods), evaluated on CWE-Bench-Java</span></div><span className="settings-tag">Research stack</span></div>
      <div className="settings-row"><div className="settings-icon"><Database size={18}/></div><div><b>Python and JavaScript</b><span>Tree-sitter grammars + catalogues/python.yaml, javascript.yaml · per-function analysis, not evaluated in the paper</span></div><span className="settings-tag">Extension</span></div>
      <div className="settings-row"><div className="settings-icon"><Cpu size={18}/></div><div><b>Taint analysis</b><span>Data flow · field flow · call edges · recognized guards</span></div><span className="settings-tag">Research stack</span></div>
      <div className="settings-row"><div className="settings-icon"><Code2 size={18}/></div><div><b>Iteration budget</b><span>Maximum repair iterations: K = 3</span></div><span className="settings-tag">Paper default</span></div></Panel>
  </>
}
