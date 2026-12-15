import { Link } from 'react-router-dom'
import { api, LANG_LABEL, cweShort } from '../services/api'
import { useWorkspace } from '../services/workspace'
import { polyglot } from './lang'
import { Card, Empty, Gauge, Head, STATUS, Tag, perFinding } from './parts'

export default function Results() {
  const { scan, fix, scanId } = useWorkspace()
  if (!scan || !fix) return <><Head title="Remediation results" /><Card><Empty title="No repair to show">Run a repair on a scanned project first.<div style={{ marginTop: 10 }}><Link className="sg-btn p" to="/repair">Go to AI Auto Repair</Link></div></Empty></Card></>
  const per = perFinding(scan, fix)
  const before = scan.findings.length
  const fixed = per.filter(p => p.status === 'fixed_rescan').length
  const after = before - fixed
  const counts = Object.keys(STATUS).map(k => [k, per.filter(p => p.status === k).length])
  const byLang = {}
  per.forEach(p => { const l = polyglot(p.file); (byLang[l] ||= { total: 0, fixed: 0 }); byLang[l].total++; if (p.status === 'fixed_rescan') byLang[l].fixed++ })
  return <>
    <Head title="Remediation results" desc={`${scan.name} · ${fix.engine === 'rule' ? 'rule fix' : 'AI agents'} · checked by re-scan only`}
      action={<><a className="sg-btn" href={api.url(`/api/scan/${scanId}/patched.zip`)}>Download patched project</a><Link className="sg-btn p" to="/patch-review">Review the patch</Link></>} />
    {after === 0 ? <div className="sg-note">No vulnerabilities detected by the available checks. This is not a proof that the code is secure: it means the scanner's ten catalogues (path traversal, command injection, XSS, code injection, SQL injection, weak hash, insecure random, disabled TLS check, hard-coded secret and open redirect) found nothing in the patched code.</div>
      : <div className="sg-note warn">{after} finding(s) still need attention. They are listed below with the reason.</div>}
    <div className="sg-grid g3">
      <Card title="Before and after"><div style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>{[['Before', before], ['After', after]].map(([k, v]) => <div key={k}><div style={{ font: '800 40px Manrope,sans-serif' }}>{v}</div><div style={{ color: '#6b7280', fontSize: 13 }}>{k}</div></div>)}</div></Card>
      <Card title="Remediation rate"><Gauge value={before ? (fixed / before) * 100 : null} label="of the findings fixed" sub={`${fixed} of ${before}`} /></Card>
      <Card title="By language">{Object.entries(byLang).map(([l, v]) => <div key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', fontSize: 14 }}><span>{LANG_LABEL[l]} {l !== 'java' && <Tag tone="n">lightweight</Tag>}</span><b>{v.fixed} / {v.total}</b></div>)}</Card>
    </div>
    <Card title="Every finding" sub="Statuses are never rounded up">
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>{counts.filter(([, n]) => n).map(([k, n]) => <Tag key={k} tone={STATUS[k].tone}>{STATUS[k].label}: {n}</Tag>)}</div>
      <table className="sg-tbl"><thead><tr><th>Where</th><th>CWE</th><th>Language</th><th>Status</th></tr></thead><tbody>
        {per.map(p => <tr key={p.key}><td><b>{p.file.split('/').pop()}</b><div className="mono">line {p.line}</div></td><td>{cweShort(p.cwe)}</td><td>{LANG_LABEL[polyglot(p.file)]}</td><td><Tag tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Tag>{p.status !== 'fixed_rescan' && <div className="mono" style={{ marginTop: 4 }}>{STATUS[p.status].note}</div>}</td></tr>)}</tbody></table>
    </Card>
  </>
}
