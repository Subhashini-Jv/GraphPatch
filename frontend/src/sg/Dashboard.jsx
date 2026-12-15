import { Link, useNavigate } from 'react-router-dom'
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { ArrowRight, Check, FolderGit2, Play, ScanSearch, ShieldAlert, ShieldCheck, Wrench, Target } from 'lucide-react'
import { useWorkspace } from '../services/workspace'
import { LANG_LABEL, cweShort, timeAgo } from '../services/api'
import { Spark, SEV_COLOR, cap } from './parts'

const fixedOf = (s) => (s.fix && s.fix.status === 'closed' ? Math.max(0, (s.fix.paths_before || 0) - (s.fix.paths_after || 0)) : 0)

export default function Dashboard() {
  const { scans, online, setScanId } = useWorkspace()
  const nav = useNavigate()
  const old = [...scans].reverse()
  const found = scans.reduce((n, s) => n + s.findings, 0)
  const fixed = scans.reduce((n, s) => n + fixedOf(s), 0)
  const left = found - fixed
  const sev = { critical: 0, high: 0, medium: 0, low: 0 }
  scans.forEach(s => Object.entries(s.levels || {}).forEach(([k, n]) => { sev[k] += n }))
  const langs = {}
  scans.forEach(s => Object.entries(s.languages || {}).forEach(([k, n]) => { langs[k] = (langs[k] || 0) + n }))
  const langTotal = Object.values(langs).reduce((a, b) => a + b, 0) || 1
  const langData = Object.entries(langs).map(([k, n]) => ({ name: LANG_LABEL[k] || k, files: n }))
  const pct = found ? (100 * fixed) / found : null
  const recent = scans.flatMap(s => (s.top || []).map(t => ({ ...t, scan: s }))).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 4)
  const acts = scans.slice(0, 4).flatMap(s => [
    s.fix && { k: `r${s.id}`, t: s.fix.status === 'closed' ? 'Repair finished' : 'Repair needs attention', d: `${s.fix.engine === 'rule' ? 'Rule fix' : 'AI agents'} on ${s.name}: ${s.fix.paths_before ?? '?'} → ${s.fix.paths_after ?? '?'} paths`, ok: s.fix.status === 'closed', when: '' },
    { k: `s${s.id}`, t: 'Scan completed', d: `${s.findings} finding(s) in ${s.name}`, ok: false, when: timeAgo(s.created) },
  ].filter(Boolean)).slice(0, 4)
  const kpis = [
    ['Projects scanned', scans.length, 'in this workspace', FolderGit2, old.map((_, i) => i + 1)],
    ['Vulnerabilities found', found, 'taint paths in all scans', ShieldAlert, old.map(s => s.findings)],
    ['Successfully fixed', fixed, 'closed by repair, re-scan clean', Wrench, old.map(fixedOf)],
    ['Remaining findings', left, 'still open after repair', Target, old.map(s => s.findings - fixedOf(s))],
  ]
  const sevData = Object.entries(sev).map(([k, n]) => ({ name: cap(k), key: k, value: n }))
  const sevTotal = found || 0
  return <div className="sg-dash">
    <div className="sg-h" style={{ marginBottom: 16 }}><div><h1>Security dashboard</h1><p>Detect, explain and automatically repair code vulnerabilities using AI agents.</p></div>
      <div style={{ display: 'flex', gap: 10 }}><Link className="sg-btn" to="/scanner">Scan history</Link><Link className="sg-btn p" to="/scanner"><Play size={15} /> Scan a project</Link></div></div>
    {online === false && <div className="sg-note warn">The backend is offline. Start it with <b>python -m graphpatch_v2.server</b>.</div>}
    <div className="sg-grid g4" style={{ marginBottom: 16 }}>{kpis.map(([l, v, n, I, sp]) => <section key={l} className="sg-card sg-k"><div className="sg-k-top"><i><I size={20} /></i><div><span>{l}</span><b>{v}</b></div></div><div className="sg-k-bot"><small>{n}</small><div style={{ width: 120 }}><Spark data={sp} color={l === 'Vulnerabilities found' ? '#d94848' : '#16a34a'} /></div></div></section>)}</div>
    <div className="sg-grid g3" style={{ marginBottom: 16 }}>
      <section className="sg-card"><h3>Vulnerability severity</h3>
        {found ? <div className="sg-sev"><div style={{ width: 170, height: 170, position: 'relative' }}><ResponsiveContainer><PieChart><Pie data={sevData} dataKey="value" innerRadius={52} outerRadius={80} stroke="#fff" strokeWidth={2}>{sevData.map(d => <Cell key={d.key} fill={SEV_COLOR[d.key]} />)}</Pie></PieChart></ResponsiveContainer>
          <div className="sg-donut"><b>{sevTotal}</b><small>Findings</small></div></div>
          <div className="sg-legend" style={{ marginTop: 0, flex: 1 }}>{sevData.map(d => <div key={d.key}><span><i style={{ background: SEV_COLOR[d.key] }} />{d.name}</span><b>{d.value} <small style={{ color: '#9ca3af', fontWeight: 500 }}>({Math.round(100 * d.value / sevTotal)}%)</small></b></div>)}</div></div>
          : <p className="sg-mu">No findings yet. Scan a project to see its severity.</p>}</section>
      <section className="sg-card"><h3>Remediation progress</h3>
        <div className="sg-big">{pct === null ? '—' : `${Math.round(pct * 10) / 10}%`}</div><div className="sg-mu">{found ? `${fixed} of ${found} findings fixed (re-scan only)` : 'Nothing to fix yet'}</div>
        <div className="sg-prog"><span style={{ width: `${pct || 0}%` }} /></div>
        <div className="sg-attn"><ShieldCheck size={20} color="#16a34a" /><span>{!found ? 'Scan a project to begin.' : left === 0 ? 'No vulnerabilities detected by the available checks.' : `${left} finding(s) still require attention after repair.`}</span></div></section>
      <section className="sg-card"><h3>Language distribution</h3>
        {langData.length ? <div style={{ height: 160 }}><ResponsiveContainer><BarChart data={langData} layout="vertical" margin={{ left: 0, right: 10 }}><XAxis type="number" hide /><YAxis dataKey="name" type="category" width={80} stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} /><Bar dataKey="files" radius={5} barSize={18} label={{ position: 'right', fontSize: 12, fill: '#374151' }}>{langData.map((_, i) => <Cell key={i} fill={['#22c55e', '#4ade80', '#86efac'][i % 3]} />)}</Bar></BarChart></ResponsiveContainer></div>
          : <p className="sg-mu">No source files scanned yet.</p>}<div className="sg-mu" style={{ fontSize: 12 }}>Source files scanned ({langTotal === 1 && !langData.length ? 0 : langTotal} in total)</div></section>
    </div>
    <div className="sg-grid g21">
      <section className="sg-card"><div className="sg-sec"><h3>Recent vulnerabilities</h3><Link to="/analysis" onClick={() => scans[0] && setScanId(scans[0].id)}>View all findings <ArrowRight size={14} /></Link></div>
        {recent.length ? <table className="sg-tbl"><thead><tr><th>ID</th><th>Vulnerability (CWE)</th><th>File &amp; location</th><th>Severity</th><th>Status</th></tr></thead><tbody>
          {recent.map((r, i) => { const done = fixedOf(r.scan) > 0 && r.scan.fix?.paths_after === 0; return <tr key={r.key} className="click" onClick={() => { setScanId(r.scan.id); nav(`/analysis/finding?key=${encodeURIComponent(r.key)}`) }}>
            <td><b>GP-{String(i + 1).padStart(3, '0')}</b></td><td><b>{r.cwe_name} ({cweShort(r.cwe)})</b><div className="mono">{r.cls}.{r.method}</div></td><td>{(r.file || '').split('/').pop()}:{r.line}</td>
            <td><span className={`tag ${({ critical: 'r', high: 'o', medium: 'y', low: 'g' })[r.level] || 'n'}`}>{cap(r.level)}</span></td>
            <td>{done ? <span className="tag g"><Check size={11} style={{ verticalAlign: -1 }} /> Fixed</span> : <span className="tag n">Open</span>}</td></tr> })}</tbody></table>
          : <p className="sg-mu">Nothing scanned yet. <Link to="/scanner" style={{ color: '#15803d' }}>Scan a sample project</Link></p>}</section>
      <section className="sg-card"><div className="sg-sec"><h3>Recent activity</h3><Link to="/results">View all <ArrowRight size={14} /></Link></div>
        {acts.length ? acts.map(a => <div className="sg-agent" key={a.k}><i>{a.ok ? <Check size={18} /> : <ScanSearch size={18} />}</i><div style={{ flex: 1 }}><b>{a.t}</b><small>{a.d}</small></div><small style={{ color: '#9ca3af' }}>{a.when}</small></div>) : <p className="sg-mu">No activity yet.</p>}</section>
    </div>
  </div>
}
