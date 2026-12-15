import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, FileJson } from 'lucide-react'
import { api, cweShort, LANG_LABEL } from '../services/api'
import { useWorkspace } from '../services/workspace'
import { polyglot } from './lang'
import { Card, Empty, Head, SEV_TAG, Tag, cap, sevOf } from './parts'

export default function Analysis() {
  const { scans, scanId, setScanId, scan } = useWorkspace()
  const nav = useNavigate()
  const [cwe, setCwe] = useState('all')
  const [sev, setSev] = useState('all')
  const list = useMemo(() => (scan?.findings || []).filter(f => (cwe === 'all' || f.cwe === cwe) && (sev === 'all' || sevOf(f) === sev)), [scan, cwe, sev])
  const cwes = [...new Set((scan?.findings || []).map(f => f.cwe))]
  return <>
    <Head title="Code analysis" desc="Every source-to-sink path the scanner found, with its risk. Open one to see the code, the attack path and the recommended fix."
      action={scan && <><a className="sg-btn" href={api.url(`/api/scan/${scanId}/report.html`)} target="_blank" rel="noreferrer"><Download size={15} /> HTML report</a><a className="sg-btn" href={api.url(`/api/scan/${scanId}/graphpatch.sarif`)}><FileJson size={15} /> SARIF</a></>} />
    <Card>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <select className="sg-in" style={{ width: 280 }} value={scanId || ''} onChange={e => setScanId(e.target.value)}><option value="">{scans.length ? 'Select a scanned project' : 'No projects scanned yet'}</option>{scans.map(s => <option key={s.id} value={s.id}>{s.name} · {s.findings} finding(s)</option>)}</select>
        <select className="sg-in" style={{ width: 200 }} value={cwe} onChange={e => setCwe(e.target.value)}><option value="all">All CWEs</option>{cwes.map(c => <option key={c} value={c}>{cweShort(c)}</option>)}</select>
        <select className="sg-in" style={{ width: 160 }} value={sev} onChange={e => setSev(e.target.value)}><option value="all">All severities</option>{['critical', 'high', 'medium', 'low'].map(s => <option key={s} value={s}>{cap(s)}</option>)}</select>
      </div>
      {!scan ? <Empty title="No project selected">Scan one in the Security Scanner first.</Empty>
        : !list.length ? <Empty title={scan.findings.length ? 'Nothing matches the filters' : 'No vulnerabilities detected by the available checks'}>{scan.findings.length ? '' : 'This is not a proof that the code is secure: the scanner only knows ten kinds of vulnerability (CWE-22, 78, 79, 94, 89, 328, 338, 295, 798 and 601).'}</Empty>
        : <table className="sg-tbl"><thead><tr><th>Severity</th><th>CWE</th><th>Language</th><th>Location</th><th>Sink</th></tr></thead><tbody>
          {list.map(f => <tr key={f.key} className="click" onClick={() => nav(`/analysis/finding?key=${encodeURIComponent(f.key)}`)}>
            <td><Tag tone={SEV_TAG[sevOf(f)]}>{cap(sevOf(f))} · {f.risk?.score}</Tag></td><td>{cweShort(f.cwe)} <div className="mono">{f.cwe_name}</div></td><td>{LANG_LABEL[polyglot(f.file)] || 'Java'}</td>
            <td><b>{f.cls}.{f.method}</b><div className="mono">{f.file.split('/').pop()}:{f.line}</div></td><td><code>{f.sink}</code></td></tr>)}</tbody></table>}
    </Card>
  </>
}
