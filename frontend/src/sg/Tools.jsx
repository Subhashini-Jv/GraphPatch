import { useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '../services/api'
import { useWorkspace } from '../services/workspace'
import { Card, Empty, Head, Tag } from './parts'

const NeedScan = () => <Card><Empty title="No project selected">Scan one in the Security Scanner first.</Empty></Card>

export function Dependencies() {
  const { scan, scanId } = useWorkspace()
  const [r, setR] = useState(null)
  const [busy, setBusy] = useState(false)
  const run = async () => { setBusy(true); try { setR(await api.libraries(scanId)) } catch (e) { toast.error(e.message) } finally { setBusy(false) } }
  return <><Head title="Dependency checker" desc="Looks up the libraries a project declares in the free OSV.dev database." action={scan && <button className="sg-btn p" disabled={busy} onClick={run}>{busy ? 'Checking…' : 'Check libraries'}</button>} />
    <div className="sg-note warn">Reads Maven and Gradle files only (Java). Python and JavaScript manifests are not read yet. Needs internet access to osv.dev.</div>
    {!scan ? <NeedScan /> : !r ? <Card><Empty title="Not checked yet">Press “Check libraries”.</Empty></Card>
      : <Card title={`${r.libraries} declared librar${r.libraries === 1 ? 'y' : 'ies'} · ${r.vulnerable} with known advisories`}>
        {r.vulns.length ? <table className="sg-tbl"><thead><tr><th>Library</th><th>Version</th><th>Advisory</th></tr></thead><tbody>{r.vulns.map((v, i) => <tr key={i}><td>{v.name}</td><td>{v.version}</td><td><code>{v.id || v.ids || ''}</code> {v.summary}</td></tr>)}</tbody></table> : <Empty title="No known advisories found">for the libraries that were declared.</Empty>}</Card>}</>
}
export function Sarif() {
  const { scan, scanId } = useWorkspace()
  return <><Head title="SARIF export" desc="The findings in SARIF 2.1.0, the format GitHub code scanning, VS Code and most CI tools read." />
    {!scan ? <NeedScan /> : <Card title={scan.name} sub={`${scan.findings.length} finding(s) will be exported`}>
      <p style={{ fontSize: 14, color: '#4b5563', lineHeight: 1.6 }}>Upload the file to GitHub code scanning, or open it in the VS Code SARIF viewer. Each result has the rule (CWE), the file and line, and the taint path as a code flow.</p>
      <a className="sg-btn p" href={api.url(`/api/scan/${scanId}/graphpatch.sarif`)}>Download graphpatch.sarif</a></Card>}</>
}
export function AttackTests() {
  const { scan, scanId } = useWorkspace()
  return <><Head title="Attack test generator" desc="Generates JUnit tests that send a hostile value to each vulnerable method, so a fix can be checked by running them." />
    <div className="sg-note warn">Generated tests are for Java findings. They need the project's build to run; the web app does not run them.</div>
    {!scan ? <NeedScan /> : <Card title={scan.name} sub={`${scan.findings.filter(f => f.file.endsWith('.java')).length} Java finding(s)`}>
      <a className="sg-btn p" href={api.url(`/api/scan/${scanId}/attack-tests.zip`)}>Download attack-tests.zip</a></Card>}</>
}
export function Precommit() {
  return <><Head title="Pre-commit security" desc="A Git hook that blocks a commit when a staged file has a taint finding." />
    <div className="sg-note warn">The hook checks staged Java files. Python and JavaScript files are not checked by the hook yet.</div>
    <Card title="Install" sub="Run these in your repository">
      <div className="sg-log">{'$ python -m graphpatch_v2.precommit --install\n$ git commit -m "change"   # blocked if a staged .java file has a finding\n$ python -m graphpatch_v2.precommit --all   # check every file once'.split('\n').map((l, i) => <div key={i}>{l}</div>)}</div>
      <p style={{ fontSize: 13.5, color: '#4b5563', lineHeight: 1.6 }}>The whole project is scanned (calls between files matter) but only findings in staged files are reported, unless <code>--all</code> is given. Skip a commit once with <Tag tone="n">git commit --no-verify</Tag>.</p></Card></>
}
