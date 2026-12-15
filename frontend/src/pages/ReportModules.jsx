import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, Play, Printer } from 'lucide-react'
import { EmptyState, InfoBanner, PageHeader, Panel, RiskBadge, ScanPicker, StatCard, StatusPill } from '../components/UI'
import { api, changedFiles, cweShort, tone } from '../services/api'
import { useWorkspace } from '../services/workspace'
import { MODULES } from './reportsData'

const axis = { tick: { fill: '#78cc9b', fontSize: 10 }, axisLine: false, tickLine: false }
const tip = { cursor: { fill: '#203228' }, contentStyle: { background: '#1f3026', border: '1px solid #34483c', fontSize: 11 } }
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—')
const Chart = ({ data, x, y, color = '#35db7a', h = 200 }) => <div className="chart-box" style={{ height: h }}><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
  <CartesianGrid stroke="#28392f" vertical={false} /><XAxis dataKey={x} {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tip} /><Bar dataKey={y} fill={color} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
const SC = (p) => <StatCard note="" {...p} />
const Need = ({ what }) => <EmptyState title={`No ${what} yet`} description="Pick a scanned project (Repositories → Scan). Repair data appears after you run Repair on the Agents page." />
const Real = () => <div className="real-tag">Real data from your runs</div>
const Paper = () => <div className="real-tag paper">Published in the paper (not from your runs)</div>

// ------------------------------------------------------------------ 1 attack paths
function Paths({ scan }) {
  const f = scan?.findings || []
  const [sel, setSel] = useState(0)
  const p = f[sel]
  const clusters = useMemo(() => { const m = {}; f.forEach(x => { const k = `${cweShort(x.cwe)} · ${x.sink}`; (m[k] = m[k] || []).push(x) }); return Object.entries(m).sort((a, b) => b[1].length - a[1].length) }, [f])
  if (!f.length) return <Need what="taint paths" />
  const depth = f.map(x => x.nodes.length)
  return <><div className="stats-grid"><SC label="Paths" value={f.length} tone="blue" note="source-to-sink" /><SC label="Longest path" value={Math.max(...depth)} tone="purple" note="nodes" /><SC label="Methods affected" value={new Set(f.map(x => x.cls + x.method)).size} tone="amber" note={`${new Set(f.map(x => x.file)).size} files`} /><SC label="Pattern clusters" value={clusters.length} tone="green" note="same CWE and sink" /></div>
    <div className="two-column"><Panel title="Select a path" subtitle="Click a path to see its hops"><div className="pick-list">{f.map((x, i) => <button key={x.key} className={i === sel ? 'on' : ''} onClick={() => setSel(i)}><b>{x.cls}.{x.method}:{x.line}</b><span>{cweShort(x.cwe)} → <code>{x.sink}</code></span></button>)}</div></Panel>
      <Panel title="Path evidence" subtitle={p ? `${p.file} · ${p.nodes.length} nodes` : ''} action={<RiskBadge risk={p?.risk} />}><div className="chain">{p?.nodes.map((n, i) => <div key={i} className={`hop ${n.kind}`}><small>{n.kind.toUpperCase()}{n.line ? ` · line ${n.line}` : ''}</small><code>{n.text}</code></div>)}</div></Panel></div>
    <Panel title="Root-cause clusters" subtitle="Recurring patterns grouped by CWE and sink"><table className="data-table"><thead><tr><th>Pattern</th><th>Paths</th><th>Methods</th></tr></thead><tbody>{clusters.map(([k, v]) => <tr key={k}><td><code>{k}</code></td><td>{v.length}</td><td className="muted">{[...new Set(v.map(x => `${x.cls}.${x.method}`))].slice(0, 4).join(', ')}</td></tr>)}</tbody></table></Panel></>
}

// ------------------------------------------------------------------ 2 heatmap
function Heatmap({ scan }) {
  const f = scan?.findings || []
  if (!f.length) return <Need what="findings" />
  const byFile = {}; f.forEach(x => { const e = byFile[x.file] = byFile[x.file] || { file: x.file, n: 0, max: 0, methods: {} }; e.n++; e.max = Math.max(e.max, x.risk?.score || 0); e.methods[x.cls + '.' + x.method] = Math.max(e.methods[x.cls + '.' + x.method] || 0, x.risk?.score || 0) })
  const rows = Object.values(byFile).sort((a, b) => b.max - a.max)
  const shade = (s) => `rgba(${s >= 75 ? '239,68,68' : s >= 50 ? '249,115,22' : s >= 25 ? '234,179,8' : '59,130,246'},${0.25 + s / 140})`
  return <><Panel title="Risk by file" subtitle="Colour is the highest risk score in the file; width is the number of paths"><div className="heat">{rows.map(r => <div key={r.file} className="heat-row"><code title={r.file}>{r.file.split('/').slice(-2).join('/')}</code><div><i style={{ width: `${Math.min(100, 20 + r.n * 18)}%`, background: shade(r.max) }}>{r.n} path{r.n > 1 ? 's' : ''} · {r.max}</i></div></div>)}</div></Panel>
    <Panel title="Risk by method" subtitle="Highest score per method"><div className="heat-cells">{rows.flatMap(r => Object.entries(r.methods)).sort((a, b) => b[1] - a[1]).map(([m, s]) => <span key={m} style={{ background: shade(s) }} title={`${m}: ${s}`}>{m.split('.').pop()}<b>{s}</b></span>)}</div></Panel></>
}

// ------------------------------------------------------------------ 3 agents
function Agents({ fix }) {
  if (!fix) return <Need what="repair run" />
  const ev = fix.events || []
  const by = ['planner', 'coder', 'critic', 'check'].map(s => ({ stage: s, events: ev.filter(e => e.stage === s).length }))
  const uses = (fix.usage_log || []).reduce((m, u) => { m[u.role] = (m[u.role] || 0) + 1; return m }, {})
  return <><div className="stats-grid"><SC label="Planner" value={uses.planner ?? (fix.plan ? 1 : 0)} tone="blue" note="plans written" /><SC label="Coder" value={uses.coder ?? fix.tries.length} tone="purple" note="patch attempts" /><SC label="Critic" value={uses.critic ?? Math.max(0, fix.tries.length - 1)} tone="amber" note="interventions" /><SC label="Iterations" value={`${fix.tries.length}/${fix.max_iters || 3}`} tone="green" note={fix.engine === 'rule' ? 'rule engine, no model' : 'loop budget'} /></div>
    {ev.length ? <Panel title="Events per stage" subtitle="From the saved run"><Chart data={by} x="stage" y="events" /></Panel> : <InfoBanner>This repair was saved before event logging existed. Run Repair again to fill this page.</InfoBanner>}
    <Panel title="Planner's plan"><pre className="code-block" style={{ padding: 12, whiteSpace: 'pre-wrap' }}>{fix.plan}</pre></Panel></>
}

// ------------------------------------------------------------------ 4 patches
const Diff = ({ text }) => <pre className="code-block diff">{(text || '(no diff)').split('\n').map((l, i) => <div key={i} className={l.startsWith('+') && !l.startsWith('+++') ? 'add' : l.startsWith('-') && !l.startsWith('---') ? 'del' : ''}>{l || ' '}</div>)}</pre>
function Patches({ fix }) {
  const [n, setN] = useState(null)
  if (!fix) return <Need what="patch" />
  const t = fix.tries.find(x => x.try === n) || fix.tries[fix.tries.length - 1]
  const added = (t.diff || '').split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++')).length, removed = (t.diff || '').split('\n').filter(l => l.startsWith('-') && !l.startsWith('---')).length
  const closed = t.status === 'closed'
  return <><div className="stats-grid"><SC label="Attempts" value={fix.tries.length} tone="blue" /><SC label="Lines added" value={added} tone="green" /><SC label="Lines removed" value={removed} tone="red" /><SC label="Files changed" value={changedFiles(t.diff).length} tone="purple" note={changedFiles(t.diff).join(', ')} /></div>
    <Panel title="Patch history" subtitle="Every attempt, with the reason it was rejected"><div className="seg-row">{fix.tries.map(x => <button key={x.try} className={x.try === t.try ? 'on' : ''} onClick={() => setN(x.try)}>Attempt {x.try} <StatusPill tone={tone(x.status)}>{x.status}</StatusPill></button>)}</div>
      {!closed && <div className="note-box"><b>Why rejected ({t.stage}):</b><pre style={{ whiteSpace: 'pre-wrap', margin: '6px 0 0' }}>{t.feedback}</pre></div>}<Diff text={t.diff} /></Panel>
    <Panel title="Evidence for this patch" subtitle="Evidence and open risks, not a confidence score"><ul className="evidence"><li className={closed ? 'ok' : 'no'}>{closed ? `Taint re-scan: the ${fix.paths_before} selected path(s) are gone` : `Taint re-scan: ${t.remaining ?? '?'} path(s) remain`}</li><li className={t.stage !== 'apply' && t.stage !== 'syntax' ? 'ok' : 'no'}>Edits applied and the changed files parse</li><li className="open">Not checked here: compile (G1) and the project's tests (G2) run in the benchmark harness</li><li className="open">Not checked here: held-out oracles (graph-versus-fix, PoV tests). A patch is never called Verified on the graph check alone</li></ul></Panel></>
}

// ------------------------------------------------------------------ 5 gates
function Gates({ fix, bench }) {
  const rows = (bench?.cves || []).flatMap(c => Object.entries(c.runs).map(([mode, r]) => ({ cve: c.cve, mode, ...r })))
  const st = rows.reduce((m, r) => { const k = r.stage || r.status; m[k] = (m[k] || 0) + 1; return m }, {})
  const cell = (t, g) => { const ord = ['apply', 'syntax', 'graph'], fi = ord.indexOf(t.stage), me = ord.indexOf(g); return t.status === 'closed' ? ['pass', 'ok'] : me < fi ? ['pass', 'ok'] : me === fi ? ['fail', 'no'] : ['skipped', 'open'] }
  return <>{fix ? <Panel title="Gates per iteration" subtitle="Your last repair (web workspace gates)"><table className="data-table"><thead><tr><th>Attempt</th><th>Edits apply</th><th>Java parses</th><th>Taint re-scan (G3)</th></tr></thead><tbody>{fix.tries.map(t => <tr key={t.try}><td>{t.try}</td>{['apply', 'syntax', 'graph'].map(g => { const [w, c] = cell(t, g); return <td key={g}><span className={`gate-chip ${c}`}>{w}</span></td> })}</tr>)}</tbody></table></Panel> : <Need what="repair run" />}
    <Panel title="Benchmark: where runs stopped" subtitle="CWE-Bench-Java runs from results/runs.jsonl (G1 compile, G2 tests, G3 graph)">{rows.length ? <Chart data={Object.entries(st).map(([k, v]) => ({ stage: k, runs: v }))} x="stage" y="runs" color="#68e49c" /> : <EmptyState title="No benchmark runs recorded" description="Run the harness (run_qwen.sh) to fill this chart." />}</Panel></>
}

// ------------------------------------------------------------------ 6 forensics
function Forensics({ fix }) {
  if (!fix?.events?.length) return <Need what="event timeline" />
  return <Panel title="Event timeline" subtitle={`${fix.events.length} events · ${fix.seconds ?? '?'} s`}><div className="timeline">{fix.events.map((e, i) => <div key={i} className={`tl ${e.stage}`}><small>{e.t}s</small><b>{e.stage}</b><p>{String(e.text).slice(0, 400)}</p></div>)}</div></Panel>
}

// ------------------------------------------------------------------ 7 benchmark
const PAPER = [['Single agent', 3], ['Rule-based', 5], ['Multi-agent without graph', 5], ['GraphPatch', 6]]
function Benchmark({ bench }) {
  const summary = bench?.summary || []
  return <>{summary.length ? <Panel title="Your benchmark runs" subtitle="results/runs.jsonl"><Real /><table className="data-table"><thead><tr><th>Approach</th><th>Judged</th><th>Verified</th><th>Plausible</th><th>Rejected</th><th>Median tokens</th></tr></thead><tbody>{summary.map(s => <tr key={s.mode}><td><b>{s.name}</b></td><td>{s.judged}</td><td>{s.verified} <span className="muted">({pct(s.verified, s.judged)})</span></td><td>{s.plausible}</td><td>{s.rejected}</td><td>{s.median_tokens}</td></tr>)}</tbody></table></Panel> : <InfoBanner>No benchmark runs are recorded on this machine, so only the paper's published numbers are shown below.</InfoBanner>}
    <Panel title="Paper results" subtitle="Verified fixes out of 9 judged CVEs"><Paper /><div className="hbars">{PAPER.map(([k, v]) => <div key={k}><span>{k}</span><div><i className={k === 'GraphPatch' ? 'hot' : ''} style={{ width: `${v / 9 * 100}%` }} /></div><b>{v}/9</b></div>)}</div><p className="muted-p">The differences are not statistically significant (Wilson intervals and McNemar test in the paper).</p></Panel></>
}

// ------------------------------------------------------------------ 8 oracles
function Oracles({ bench }) {
  const rows = (bench?.cves || []).flatMap(c => Object.entries(c.runs).map(([mode, r]) => ({ cve: c.cve, mode, ...r }))).filter(r => r.status)
  if (!rows.length) return <EmptyState title="No oracle results recorded" description="Held-out oracles run in the benchmark harness. They are never shown to the agents." />
  const ok = (v) => v === true ? <StatusPill tone="success">pass</StatusPill> : v === false ? <StatusPill tone="danger">fail</StatusPill> : <span className="muted">n/a</span>
  return <Panel title="Verdict evidence" subtitle="Verified needs the oracles; passing G1 to G3 alone only reaches Plausible"><Real /><table className="data-table"><thead><tr><th>CVE</th><th>Mode</th><th>Graph-vs-fix</th><th>PoV tests</th><th>Verdict</th></tr></thead><tbody>{rows.map(r => <tr key={r.cve + r.mode}><td><b>{r.cve}</b></td><td>{r.mode}</td><td>{ok(r.graph_eval_ok)}</td><td>{ok(r.pov_ok)}</td><td><StatusPill tone={tone(r.status)}>{r.status}</StatusPill></td></tr>)}</tbody></table></Panel>
}

// ------------------------------------------------------------------ 9 impact
function Impact({ scan, fix }) {
  if (!scan) return <Need what="scan" />
  const files = new Set((scan.findings || []).map(f => f.file)), changed = changedFiles(fix?.diff)
  const meths = (scan.findings || []).filter(f => changed.includes(f.file))
  return <><div className="stats-grid"><SC label="Files scanned" value={scan.files} tone="blue" /><SC label="Files with paths" value={files.size} tone="amber" /><SC label="Files patched" value={changed.length} tone="green" note={fix ? '' : 'no repair yet'} /><SC label="Scope" value={scan.files ? pct(changed.length, scan.files) : '—'} tone="purple" note="of scanned files" /></div>
    <Panel title="What the patch touches" subtitle="Files and methods with a taint path">{changed.length ? <table className="data-table"><thead><tr><th>File</th><th>Methods with paths</th></tr></thead><tbody>{changed.map(c => <tr key={c}><td><code>{c}</code></td><td>{[...new Set(meths.filter(m => m.file === c).map(m => m.cls + '.' + m.method))].join(', ') || '—'}</td></tr>)}</tbody></table> : <EmptyState title="No patch applied" description="Run Repair to see its scope." />}</Panel>
    <InfoBanner>A map of which tests cover the changed code needs test coverage data, which only the benchmark harness (G2) collects, so it is not shown here.</InfoBanner></>
}

// ------------------------------------------------------------------ 10 resources
function Resources({ fix, bench }) {
  const med = bench?.summary || []
  if (!fix && !med.length) return <Need what="resource data" />
  const log = fix?.usage_log || []
  return <>{fix && <><div className="stats-grid"><SC label="Tokens" value={fix.tokens ?? 0} tone="blue" note={fix.prompt_tokens != null ? `${fix.prompt_tokens} in · ${fix.completion_tokens} out` : ''} /><SC label="Model calls" value={fix.llm_calls ?? 0} tone="purple" /><SC label="Model time" value={fix.llm_seconds != null ? `${fix.llm_seconds}s` : '—'} tone="amber" /><SC label="Run time" value={fix.seconds != null ? `${fix.seconds}s` : '—'} tone="green" note={fix.model || ''} /></div>
    {log.length > 0 && <Panel title="Calls" subtitle="One row per model call"><table className="data-table"><thead><tr><th>#</th><th>Role</th><th>Prompt tokens</th><th>Reply tokens</th><th>Finish</th></tr></thead><tbody>{log.map((u, i) => <tr key={i}><td>{i + 1}</td><td>{u.role}</td><td>{u.prompt_tokens ?? '—'}</td><td>{u.completion_tokens ?? '—'}</td><td>{u.finish_reason ?? '—'}</td></tr>)}</tbody></table></Panel>}
    {fix.engine === 'rule' && <InfoBanner>The rule engine uses no model, so tokens and calls are zero.</InfoBanner>}</>}
    {med.length > 0 && <Panel title="Benchmark cost" subtitle="Median per CVE"><table className="data-table"><thead><tr><th>Approach</th><th>Median tokens</th><th>Median time</th><th>Tokens / verified fix</th></tr></thead><tbody>{med.map(s => <tr key={s.mode}><td>{s.name}</td><td>{s.median_tokens}</td><td>{s.median_seconds}s</td><td>{s.tokens_per_fix ?? '—'}</td></tr>)}</tbody></table></Panel>}
    <InfoBanner>No money cost is shown: it depends on your provider's price list, which GraphPatch does not know.</InfoBanner></>
}

// ------------------------------------------------------------------ 11 audit
function Audit({ scan, fix, scanId }) {
  if (!scan) return <Need what="run to audit" />
  const links = [['SARIF', `graphpatch.sarif`], ['HTML report', 'report.html'], ['Attack tests (JUnit)', 'attack-tests.zip'], ...(fix ? [['Patched project', 'patched.zip']] : [])]
  return <><Panel title="Run identity"><dl className="kv-dl">{[['Scan ID', scan.id], ['Project', scan.name], ['CWE scope', (scan.cwes || []).join(', ')], ['Files scanned', scan.files], ['Scan time', `${scan.seconds}s`], ['Repair engine', fix ? fix.engine : 'not run'], ['Model', fix?.model || (fix?.engine === 'rule' ? 'none' : '—')], ['Loop budget', fix?.max_iters ?? '—'], ['Repair result', fix ? fix.status : '—']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></Panel>
    <Panel title="Evidence export" subtitle="Everything below is generated from this run"><div className="export-grid">{links.map(([l, f]) => <a key={f} className="button secondary" href={api.url(`/api/scan/${scanId}/${f}`)} target="_blank" rel="noreferrer"><Download size={15} /> {l}</a>)}</div></Panel></>
}

// ------------------------------------------------------------------ 12 generator
function Generator({ scan, fix, bench }) {
  const md = useMemo(() => {
    if (!scan) return ''
    const L = [`# GraphPatch report: ${scan.name}`, '', `Generated ${new Date().toLocaleString()} from scan ${scan.id}.`, '', '## 1. Scope', `- Files scanned: ${scan.files}`, `- CWE scope: ${(scan.cwes || []).join(', ')}`, `- Taint paths found: ${scan.findings.length}`, '', '## 2. Findings']
    scan.findings.forEach(f => L.push(`- ${f.cls}.${f.method}:${f.line} (${f.file}) ${cweShort(f.cwe)} → ${f.sink}, risk ${f.risk?.score} (${f.risk?.level})`))
    L.push('', '## 3. Repair')
    if (fix) { L.push(`- Engine: ${fix.engine}; attempts: ${fix.tries.length}; final status: ${fix.status}`, `- Paths before: ${fix.paths_before}; after: ${fix.paths_after}`); fix.tries.forEach(t => L.push(`  - Attempt ${t.try}: ${t.status} at ${t.stage}`)) } else L.push('- No repair was run.')
    L.push('', '## 4. Benchmark (this machine)')
    ;(bench?.summary || []).length ? bench.summary.forEach(s => L.push(`- ${s.name}: ${s.verified} verified, ${s.plausible} plausible, ${s.rejected} rejected of ${s.judged} judged`)) : L.push('- No benchmark runs recorded.')
    L.push('', '## 5. Limitations', '- The web workspace checks parsing and the taint graph only; compile (G1), tests (G2) and the held-out oracles run in the benchmark harness.', '- A patch that passes the graph check is not called Verified without the oracles.', '- Paper results (6/9 vs 3/5/5) are not statistically significant.')
    return L.join('\n')
  }, [scan, fix, bench])
  if (!scan) return <Need what="data to report on" />
  const dl = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })); a.download = `graphpatch-${scan.id}.md`; a.click() }
  return <Panel title="Report preview" subtitle="Built only from your scan, repair and benchmark data" action={<span className="seg-row"><button className="button secondary" onClick={dl}><Download size={15} /> Markdown</button><button className="button secondary" onClick={() => window.print()}><Printer size={15} /> Print / PDF</button></span>}><pre className="code-block" style={{ padding: 14, whiteSpace: 'pre-wrap' }}>{md}</pre></Panel>
}

// ------------------------------------------------------------------ 13 compare
function Compare({ scans, scanId }) {
  const [b, setB] = useState('')
  const [A, setA] = useState(null), [B, setBd] = useState(null)
  const load = async (id) => { if (!id) return null; const [s, f] = await Promise.all([api.scan(id), api.fixResult(id).catch(() => null)]); return { s, f } }
  useEffect(() => { load(scanId).then(setA).catch(() => setA(null)) }, [scanId])
  useEffect(() => { load(b).then(setBd).catch(() => setBd(null)) }, [b])
  const col = (d) => d ? [['Project', d.s.name], ['Findings', d.s.findings.length], ['Highest risk', Math.max(0, ...d.s.findings.map(f => f.risk?.score || 0))], ['Repair engine', d.f?.engine || '—'], ['Attempts', d.f?.tries.length ?? '—'], ['Result', d.f?.status || '—'], ['Paths left', d.f?.paths_after ?? '—'], ['Tokens', d.f?.tokens ?? '—']] : []
  const ra = col(A), rb = col(B)
  return <><div className="toolbar-row"><span className="muted">A: {A?.s.name || 'select on the right of the header'}</span><ScanPicker scans={scans.filter(s => s.id !== scanId)} value={b} onChange={setB} label="Compare with (B)" /></div>
    {A && B ? <Panel title="Side by side" subtitle="Use this to compare runs with different settings, such as iteration limits. Each run is separate."><table className="data-table"><thead><tr><th></th><th>A</th><th>B</th></tr></thead><tbody>{ra.map(([k, v], i) => <tr key={k}><td className="muted">{k}</td><td>{v}</td><td>{rb[i][1]}</td></tr>)}</tbody></table></Panel> : <EmptyState title="Pick two runs" description="Select project A in the header and project B here." />}</>
}

// ------------------------------------------------------------------ 14 replay
function Replay({ scan, fix, scanId }) {
  const f = scan?.findings || []
  const [sel, setSel] = useState(0), [step, setStep] = useState(-1), [run, setRun] = useState(false), [after, setAfter] = useState(null)
  const p = f[sel]
  useEffect(() => { setStep(-1); setRun(false) }, [sel, scanId])
  useEffect(() => { if (scanId && fix) api.graph(scanId).then(g => setAfter(g.after_keys || null)).catch(() => setAfter(null)); else setAfter(null) }, [scanId, fix])
  useEffect(() => { if (!run || !p) return; if (step >= p.nodes.length - 1) { setRun(false); return } const t = setTimeout(() => setStep(s => s + 1), 900); return () => clearTimeout(t) }, [run, step, p])
  if (!f.length) return <Need what="taint paths" />
  const last = p.nodes.length - 1
  const state = after == null ? null : after.includes(p.key) ? 'remains' : 'removed'
  return <><div className="two-column"><Panel title="Path" subtitle="Real source-to-sink path from the scan"><div className="pick-list">{f.map((x, i) => <button key={x.key} className={i === sel ? 'on' : ''} onClick={() => setSel(i)}><b>{x.cls}.{x.method}:{x.line}</b><span>{cweShort(x.cwe)} → <code>{x.sink}</code></span></button>)}</div></Panel>
    <Panel title="Replay" subtitle={p.file} action={<span className="seg-row"><button className="button secondary" onClick={() => { setStep(0); setRun(true) }}><Play size={14} /> {step >= 0 ? 'Replay' : 'Play'}</button></span>}>
      <div className="chain replay">{p.nodes.map((n, i) => <div key={i} className={`hop ${n.kind} ${i <= step ? 'lit' : ''} ${i === step ? 'now' : ''}`}><small>{n.kind.toUpperCase()}{n.line ? ` · line ${n.line}` : ''}</small><code>{n.text}</code>{i === last - 1 && last > 0 && <em className="brk">Break here: a containment check between this step and the sink stops the flow</em>}</div>)}</div>
      {step >= last && <div className="note-box"><b>Reached the sink.</b> Untrusted data arrived at <code>{p.sink}</code> without a sanitiser on the path.</div>}
      {state && <div className={`result-box ${state === 'removed' ? 'good' : 'bad'}`}><div><small>After the latest repair</small><b>{state === 'removed' ? 'This path is gone after patching' : 'This path still exists after patching'}</b></div></div>}</Panel></div></>
}

// ------------------------------------------------------------------ 15 before / after
function BeforeAfter({ scan, fix, scanId }) {
  const [g, setG] = useState(null)
  useEffect(() => { setG(null); if (scanId) api.graph(scanId).then(setG).catch(() => {}) }, [scanId, fix])
  if (!scan?.findings?.length) return <Need what="taint paths" />
  if (!fix || !g?.after_keys) return <EmptyState title="No patched graph yet" description="Run Repair on the Agents page. The patched project is re-scanned and its graph appears here." />
  const f = scan.findings, left = f.filter(x => g.after_keys.includes(x.key)), gone = f.filter(x => !g.after_keys.includes(x.key))
  const List = ({ items, cls }) => <div className="pick-list">{items.length ? items.map(x => <div key={x.key} className={`ba-item ${cls}`}><b>{x.cls}.{x.method}:{x.line}</b><span>{cweShort(x.cwe)} → <code>{x.sink}</code></span></div>) : <span className="muted">None</span>}</div>
  return <><div className="stats-grid"><SC label="Before" value={f.length} tone="red" note="taint paths" /><SC label="Removed" value={gone.length} tone="green" /><SC label="Remaining" value={left.length} tone={left.length ? 'amber' : 'green'} /><SC label="Graph nodes" value={`${g.summary?.nodes ?? '—'} → ${g.after?.nodes ?? '—'}`} tone="blue" /></div>
    <div className="two-column"><Panel title="Before patch" subtitle="Original project"><List items={f} cls="before" /></Panel><Panel title="After patch" subtitle="Patched project, re-scanned"><div className="ba-sub">Removed</div><List items={gone} cls="gone" /><div className="ba-sub">Still present</div><List items={left} cls="left" /></Panel></div>
    <InfoBanner>This is the same taint analysis run on the patched code. A removed path is evidence, not proof of safety: compile, tests and held-out oracles still decide the final verdict.</InfoBanner></>
}

// ------------------------------------------------------------------ 16 explainability
function Explain({ scan, fix }) {
  if (!fix) return <Need what="repair run" />
  const crit = (fix.events || []).filter(e => e.stage === 'critic' && !/is explaining/.test(e.text)).map(e => e.text)
  const sinks = [...new Set((scan?.findings || []).map(x => x.sink))].join(', ')
  return <><Panel title="What was vulnerable"><p className="muted-p">{fix.paths_before} taint path(s) reach {sinks || 'a sensitive sink'} without a sanitiser.</p></Panel>
    <Panel title="Planner: where and why" subtitle={fix.engine === 'rule' ? 'Rule engine, no model' : 'Remediation plan'}><pre className="code-block" style={{ padding: 12, whiteSpace: 'pre-wrap' }}>{fix.plan}</pre></Panel>
    {fix.tries.map((t, i) => { const a = (t.diff || '').split('\n'); const add = a.filter(l => l.startsWith('+') && !l.startsWith('+++')).length, del = a.filter(l => l.startsWith('-') && !l.startsWith('---')).length
      return <Panel key={t.try} title={`Attempt ${t.try}`} subtitle={`${changedFiles(t.diff).join(', ') || 'no files changed'} · +${add} −${del}`} action={<StatusPill tone={tone(t.status)}>{t.status}</StatusPill>}>
        <ul className="evidence"><li className="open"><b>Coder changed:</b> {add} line(s) added, {del} removed</li><li className={t.status === 'closed' ? 'ok' : 'no'}><b>Evidence:</b> {t.status === 'closed' ? 'the taint re-scan no longer finds the selected path(s)' : `${t.stage} check failed; ${t.remaining ?? '?'} path(s) remain`}</li>{t.status !== 'closed' && <li className="open"><b>Critic:</b> {crit[i] ? crit[i].slice(0, 500) : 'no critique recorded for this attempt'}</li>}</ul><Diff text={t.diff} /></Panel> })}</>
}

// ------------------------------------------------------------------ 17 experiment lab
function Lab({ scans, scanId, setScanId }) {
  const { status, follow, refresh } = useWorkspace()
  const [runs, setRuns] = useState([]), [eng, setEng] = useState('rule'), [it, setIt] = useState(3), [err, setErr] = useState('')
  const load = () => scanId ? api.runs(scanId).then(r => setRuns(r.runs)).catch(() => setRuns([])) : setRuns([])
  useEffect(() => { load() }, [scanId])
  const go = async () => { setErr(''); try { const v = await api.fix(scanId, { engine: eng, keys: null, max_iters: it }); follow(v, () => { load(); refresh() }) } catch (e) { setErr(e.message) } }
  return <><Panel title="New run" subtitle="Each run is saved separately so settings can be compared"><div className="toolbar-row"><ScanPicker scans={scans} value={scanId} onChange={setScanId} label="Project" />
    <label className="field compact"><span>Engine</span><select value={eng} onChange={e => setEng(e.target.value)}><option value="rule">Rule (no model)</option><option value="agents" disabled={!status?.key_set}>Agents{status?.key_set ? '' : ' (needs API key)'}</option></select></label>
    <label className="field compact"><span>Iteration limit</span><select value={it} onChange={e => setIt(Number(e.target.value))} disabled={eng === 'rule'}>{[1, 2, 3, 4, 5].map(n => <option key={n}>{n}</option>)}</select></label>
    <button className="button primary" disabled={!scanId} onClick={go}><Play size={14} /> Run</button></div>{err && <div className="note-box">{err}</div>}</Panel>
    <Panel title="Saved runs" subtitle="Oldest first">{runs.length ? <table className="data-table"><thead><tr><th>#</th><th>Engine</th><th>Limit</th><th>Attempts</th><th>Result</th><th>Paths left</th><th>Tokens</th><th>Time</th></tr></thead><tbody>{runs.map((r, i) => <tr key={r.id}><td>{i + 1}</td><td>{r.engine}{r.model ? ` · ${r.model}` : ''}</td><td>{r.max_iters ?? '—'}</td><td>{r.tries.length}</td><td><StatusPill tone={tone(r.status)}>{r.status}</StatusPill></td><td>{r.paths_after ?? '—'}</td><td>{r.tokens ?? 0}</td><td>{r.seconds != null ? `${r.seconds}s` : '—'}</td></tr>)}</tbody></table> : <EmptyState title="No runs yet" description="Run a repair above. Results are real; nothing is simulated." />}</Panel>
    <InfoBanner>With a model, results vary between runs. Compare several runs before drawing a conclusion. Passing the graph check is not a Verified verdict.</InfoBanner></>
}

const VIEWS = { replay: Replay, beforeafter: BeforeAfter, explain: Explain, lab: Lab, paths: Paths, heatmap: Heatmap, agents: Agents, patches: Patches, gates: Gates, forensics: Forensics, benchmark: Benchmark, oracles: Oracles, impact: Impact, resources: Resources, audit: Audit, generator: Generator, compare: Compare }
const NEEDS_SCAN = new Set(['replay', 'beforeafter', 'explain', 'paths', 'heatmap', 'agents', 'patches', 'gates', 'forensics', 'impact', 'resources', 'audit', 'generator', 'compare'])

export function ReportModule() {
  const { id } = useParams()
  const m = MODULES.find(x => x.id === id)
  const { online, scans, scanId, setScanId, scan, fix } = useWorkspace()
  const [bench, setBench] = useState(null)
  useEffect(() => { if (online) api.benchmark().then(setBench).catch(() => {}) }, [online])
  if (!m) return <Navigate to="/reports" replace />
  const View = VIEWS[id]
  return <><PageHeader eyebrow={`REPORT ${m.n} OF ${MODULES.length}`} title={m.title} description={m.blurb} />
    {online === false && <InfoBanner>The backend is offline. Start it with <b>python -m graphpatch_v2.server</b>.</InfoBanner>}
    {NEEDS_SCAN.has(id) && id !== 'compare' && id !== 'lab' && id !== 'replay' && <div className="toolbar-row"><ScanPicker scans={scans} value={scanId} onChange={setScanId} label="Project" /></div>}
    {id === 'replay' && <div className="toolbar-row"><ScanPicker scans={scans} value={scanId} onChange={setScanId} label="Project" /></div>}
    {id === 'compare' && <div className="toolbar-row"><ScanPicker scans={scans} value={scanId} onChange={setScanId} label="Project A" /></div>}
    <View scan={scan} fix={fix} bench={bench} scans={scans} scanId={scanId} setScanId={setScanId} /></>
}

export function ReportsHub() {
  return <><PageHeader eyebrow="SECURITY INTELLIGENCE" title="Reports" description="Seventeen focused pages. Each uses real scan, repair and benchmark data; nothing is invented." />
    <div className="holo-hero"><div><h2>Pick one report</h2><p>Each report is its own page in the sidebar. Values appear only after a real scan or repair; paper results are labeled as such.</p></div></div>
    <div className="tour-grid">{MODULES.map(({ id, n, title, blurb, icon: Icon }) => <Link key={id} to={`/reports/${id}`} className="tour-card real"><span><Icon size={20} /></span><small>REPORT {n}</small><b>{title}</b><p>{blurb}</p></Link>)}</div></>
}
