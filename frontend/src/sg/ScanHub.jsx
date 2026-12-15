import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Code2, Github, Package, UploadCloud } from 'lucide-react'
import { api, cweShort, langList, timeAgo } from '../services/api'
import { useWorkspace } from '../services/workspace'
import { Card, Empty, Head, Tag } from './parts'

const CWES = [['all', 'All ten catalogues'], ['CWE-022', 'CWE-22 Path traversal'], ['CWE-078', 'CWE-78 OS command injection'], ['CWE-079', 'CWE-79 Cross-site scripting'], ['CWE-094', 'CWE-94 Code injection'], ['CWE-089', 'CWE-89 SQL injection (extension)'], ['CWE-601', 'CWE-601 Open redirect (extension)'], ['CWE-328', 'CWE-328 Weak hash (extension)'], ['CWE-338', 'CWE-338 Insecure random (extension)'], ['CWE-295', 'CWE-295 TLS check disabled (extension)'], ['CWE-798', 'CWE-798 Hard-coded secret (extension)']]
const PLACE = {
  java: 'public class Upload {\n  void save(String name, byte[] data) throws Exception {\n    new java.io.FileOutputStream(new java.io.File("/uploads", name)).write(data);\n  }\n}',
  python: 'import os\nfrom flask import request\n\ndef ping():\n    host = request.args.get("host")\n    os.system("ping -c 1 " + host)',
  javascript: "const { exec } = require('child_process');\napp.get('/ping', (req, res) => {\n  exec('ping -c 1 ' + req.query.host, (e, out) => res.send(out));\n});",
}
const TIER = { evaluated: ['g', 'Repair evaluated'], lightweight: ['y', 'Lightweight scan'], future: ['n', 'Future support'] }

export default function ScanHub() {
  const { online, scans, addScan, setScanId } = useWorkspace()
  const nav = useNavigate()
  const input = useRef(null)
  const [langs, setLangs] = useState([])
  const [lang, setLang] = useState('java')
  const [src, setSrc] = useState('sample')
  const [cwe, setCwe] = useState('all')
  const [url, setUrl] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { fetch('/api/languages').then(r => r.json()).then(setLangs).catch(() => {}) }, [online])
  const cur = langs.find(l => l.id === lang)

  const run = async (fn, label) => {
    setBusy(true)
    const t = toast.loading(`Scanning ${label}…`)
    try {
      const meta = await fn()
      addScan(meta)
      toast.success(`${meta.name}: ${meta.findings.length} finding(s) in ${meta.files} file(s)`, { id: t })
      nav('/analysis')
    } catch (e) { toast.error(e.message, { id: t }) } finally { setBusy(false) }
  }
  const onFile = e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(() => api.scanZip(f, cwe), f.name) }
  const sample = () => run(async () => { const r = await fetch(`/api/sample?lang=${lang}`); if (!r.ok) throw new Error('Could not load the sample'); return api.scanZip(new File([await r.blob()], `demo-${lang}.zip`, { type: 'application/zip' }), cwe) }, `the ${cur?.name || ''} sample`)

  return <>
    <Head title="Security scanner" desc="Pick a language, bring in code (ZIP, GitHub link, pasted code or a ready-made vulnerable sample), and scan it with the taint graph." />
    <div className="sg-steps">{['Upload', 'Detect language', 'Scan', 'Explain', 'AI remediation', 'Validate', 'Re-scan and report'].map(s => <span key={s}>{s}</span>)}</div>
    <div className="sg-grid g12">
      <Card title="1. Language" sub="Each language says what it can really do">
        <div className="sg-lang">{(langs.length ? langs : []).map(l => <button key={l.id} disabled={l.tier === 'future'} className={lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)}>
          <b>{l.name}</b><Tag tone={TIER[l.tier][0]}>{l.label}</Tag><small>{l.note}</small></button>)}</div>
      </Card>
      <Card title="2. Bring in code" sub={`Scanning as ${cur?.name || 'Java'}; the detector also recognises the language from file names`}>
        <div className="sg-tabs">{[['sample', 'Sample'], ['zip', 'ZIP'], ['github', 'GitHub'], ['code', 'Paste code']].map(([k, l]) => <button key={k} className={src === k ? 'on' : ''} onClick={() => setSrc(k)}>{l}</button>)}</div>
        <label className="sg-field"><span>Vulnerability catalogues</span><select className="sg-in" value={cwe} onChange={e => setCwe(e.target.value)}>{CWES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <input ref={input} type="file" accept=".zip,application/zip" hidden onChange={onFile} />
        {src === 'sample' && <><div className="sg-note"><Package size={18} />A small vulnerable {cur?.name} project with {lang === 'java' ? '8 bugs: 3 path traversal (zip slip and a file download), 2 SQL injection, a weak hash, an insecure random token and a hard-coded password' : '12 bugs: path traversal, command injection, XSS, code injection, 2 SQL injection, a weak hash, an insecure random token, a disabled TLS check, a hard-coded secret and an open redirect'}, made for trying the scan and the repair.</div>
          <button className="sg-btn p" disabled={!online || busy || cur?.tier === 'future'} onClick={sample}><Package size={16} /> Scan the {cur?.name} sample</button></>}
        {src === 'zip' && <div style={{ textAlign: 'center', border: '2px dashed #cfd8d3', borderRadius: 14, padding: 28 }}><UploadCloud size={30} color="#16a34a" /><p style={{ color: '#6b7280', fontSize: 14 }}>A .zip of a Java, Python or JavaScript project, up to 60 MB.</p><button className="sg-btn p" disabled={!online || busy} onClick={() => input.current?.click()}>Choose a ZIP</button></div>}
        {src === 'github' && <><label className="sg-field"><span>Public GitHub repository</span><input className="sg-in" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://github.com/owner/repo" /></label>
          <button className="sg-btn p" disabled={!online || busy || !url.trim()} onClick={() => run(() => api.scanGithub(url.trim(), cwe), url.trim())}><Github size={16} /> Download and scan</button></>}
        {src === 'code' && <><label className="sg-field"><span>{cur?.name} source code</span><textarea className="sg-in" value={code} onChange={e => setCode(e.target.value)} placeholder={PLACE[lang] || PLACE.java} /></label>
          <button className="sg-btn p" disabled={!online || busy || !code.trim()} onClick={() => run(() => api.scanCode(code, cwe, lang), 'pasted code')}><Code2 size={16} /> Scan code</button></>}
      </Card>
    </div>
    <Card title="Scan history" sub="Open a project in Code Analysis to see its findings">
      {scans.length ? <table className="sg-tbl"><thead><tr><th>Project</th><th>Files</th><th>CWEs</th><th>Findings</th><th>Scanned</th><th /></tr></thead><tbody>
        {scans.map(s => <tr key={s.id}><td><b>{s.name}</b><div className="mono">{s.id}</div></td><td>{s.files}<div className="mono">{langList(s.languages)}</div></td><td>{(s.cwes || []).map(cweShort).join(', ')}</td><td>{s.findings}</td><td>{timeAgo(s.created)}</td>
          <td><button className="sg-btn s" onClick={() => { setScanId(s.id); nav('/analysis') }}>Findings</button></td></tr>)}</tbody></table>
        : <Empty title="No scans yet">Pick a language above and scan its sample.</Empty>}
    </Card>
  </>
}
