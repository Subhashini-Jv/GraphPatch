import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Activity, ArrowRight, Bot, Code2, FlaskConical, FolderGit2, GitBranch, Radar, ScanSearch, ShieldCheck, Volume2 } from 'lucide-react'
import { EmptyState, ScanPicker } from '../components/UI'
import holo from '../assets/patchbot-holo.jpg'
import { useBot } from '../services/bot'
import { api, cweShort, timeAgo } from '../services/api'
import { speak, useVoice } from '../services/voice'
import { useWorkspace } from '../services/workspace'

const STAGE_OF = { graph: 1, planner: 2, coder: 3, critic: 3, check: 4 }
const AREAS = [
  { to: '/repositories', icon: FolderGit2, t: 'Repositories & Scans', d: 'Connect a project and run the taint analysis' },
  { to: '/taint-graph', icon: GitBranch, t: 'Attack Path Intelligence', d: 'Source-to-sink graph, replay, before and after' },
  { to: '/agents', icon: Bot, t: 'AI Agent Control Room', d: 'Planner, Coder and Critic at work' },
  { to: '/patch-review', icon: Code2, t: 'Patch Studio', d: 'Review the diff and the patched code' },
  { to: '/validation', icon: ShieldCheck, t: 'Validation Lab', d: 'Gates, held-out oracles and verdicts' },
  { to: '/reports', icon: FlaskConical, t: 'Research & Evidence', d: 'Forensics, Experiment Lab, report generator' },
]

export default function CommandCenter() {
  const { online, status, scans, scanId, setScanId, scan, fix, job } = useWorkspace()
  const voice = useVoice()
  const botAct = useBot().action
  const running = job?.status === 'running'
  const events = (running || (job && job.status !== 'running' && job.events?.length) ? job.events : fix?.events) || []
  const last = events[events.length - 1]
  const activeStage = running && last ? STAGE_OF[last.stage] ?? null : null
  const f = scan?.findings || []
  const t = fix?.tries?.[fix.tries.length - 1]
  const closed = fix?.status === 'closed'

  // each stage reflects real state: nothing is lit unless the backend has produced it
  const stages = [
    { k: 'Scan', d: scan ? `${scan.files} files · ${scan.seconds}s` : 'no project selected', st: scan ? 'done' : 'idle' },
    { k: 'Attack paths', d: scan ? `${f.length} taint path${f.length === 1 ? '' : 's'}` : '—', st: scan ? (f.length ? 'warn' : 'done') : 'idle' },
    { k: 'Planner', d: fix ? (fix.engine === 'rule' ? 'rule engine' : 'plan written') : '—', st: fix ? 'done' : 'idle' },
    { k: 'Coder', d: fix ? `${fix.tries.length} attempt${fix.tries.length === 1 ? '' : 's'}` : '—', st: fix ? 'done' : 'idle' },
    { k: 'Gates', d: t ? (closed ? 'taint re-scan passed' : `failed at ${t.stage}`) : '—', st: t ? (closed ? 'done' : 'fail') : 'idle' },
    { k: 'Verdict', d: closed ? 'graph-checked; oracles needed' : fix ? 'not accepted' : '—', st: closed ? 'warn' : fix ? 'fail' : 'idle' },
  ].map((s, i) => ({ ...s, st: activeStage === i ? 'active' : s.st }))

  const total = scans.reduce((n, s) => n + s.findings, 0)
  const next = !online ? ['Start the backend', 'python -m graphpatch_v2.server', null]
    : !scans.length ? ['Scan your first project', 'Upload a zip, paste a GitHub URL, or load the sample.', '/repositories']
    : !scan ? ['Select a project', 'Pick one in the box above to light up the pipeline.', null]
    : f.length && !fix ? ['Repair the paths', `${f.length} taint path(s) are open in ${scan.name}.`, '/agents']
    : fix && !closed ? ['Inspect why the patch was rejected', 'The Critic feedback and diff are in Patch Studio.', '/patch-review']
    : fix && closed ? ['Check the evidence', 'Compare the graphs before and after, then open the Validation Lab.', '/reports/beforeafter']
    : ['Nothing open', 'This project has no taint paths.', null]

  const brief = () => {
    if (!online) return speak('The backend is offline. Start it, and I can brief you on your projects.')
    const parts = [`You have ${scans.length} scanned project${scans.length === 1 ? '' : 's'} with ${total} taint path${total === 1 ? '' : 's'} in total.`]
    if (scan) parts.push(`${scan.name} has ${f.length}.`)
    if (fix) parts.push(closed ? `The latest repair removed the selected paths after ${fix.tries.length} attempt${fix.tries.length === 1 ? '' : 's'}. That is a graph result, not a verified verdict.` : `The latest repair was rejected at the ${t?.stage} check.`)
    speak(parts.join(' '))
  }

  const top = f.slice().sort((a, b) => (b.risk?.score || 0) - (a.risk?.score || 0))[0]
  const nodes = top?.nodes || []
  const crit = f.filter(x => ['critical', 'high'].includes(x.risk?.level)).length
  const AG = { graph: 'Graph', planner: 'Planner', coder: 'Coder', critic: 'Critic', check: 'Gates' }

  return <div className="cc2">
    <header className="cc2-head">
      <div><span className="eyebrow">COMMAND CENTER</span><h1>Investigate. Repair. <em>Prove it.</em></h1>
        <p>Follow an attack path, watch the agents work, and inspect the evidence behind each result. Every figure comes from your backend.</p></div>
      <div className="cc2-ctl"><ScanPicker scans={scans} value={scanId} onChange={setScanId} label="Project" />
        <button className="button secondary" onClick={brief}><Volume2 size={16} /> Brief me</button></div>
    </header>

    <section className="cc2-kpis" aria-label="Key figures">
      {[['Taint paths', scan ? f.length : '—', scan ? `in ${scan.name}` : 'select a project'], ['Critical / high', scan ? crit : '—', 'by explainable risk score'], ['Repair attempts', fix ? fix.tries.length : '—', fix ? (fix.engine === 'rule' ? 'rule engine' : 'agent loop') : 'no repair yet'], ['Graph check (G3)', closed ? 'Passed' : fix ? 'Failed' : '—', closed ? 'path cut; oracles still needed' : 'taint re-scan']].map(([k, v, n]) => <div className="cc2-kpi" key={k}><small>{k}</small><b>{v}</b><span>{n}</span></div>)}
    </section>

    <section className="cc2-pipe" aria-label="Pipeline">{stages.map((st, i) => <div key={st.k} className={`cc2-step ${st.st}`}><i>{i + 1}</i><b>{st.k}</b><span>{st.d}</span></div>)}</section>

    <div className="cc2-main">
      <div className="panel cc2-path">
        <div className="panel-head"><div><h2>Top attack path</h2><p>{top ? `${top.cls}.${top.method}, line ${top.line} · ${cweShort(top.cwe)} · risk ${top.risk?.score}` : 'Select a scanned project to see its path'}</p></div>
          {top && <Link className="button secondary small" to="/taint-graph">Open graph <ArrowRight size={14} /></Link>}</div>
        {nodes.length ? <ol className="cc2-flow">{nodes.slice(0, 6).map((n, i) => <motion.li key={i} className={n.kind} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.12 }}>
          <small>{n.kind}{n.line ? ` · line ${n.line}` : ''}</small><span>{String(n.text).slice(0, 90)}</span></motion.li>)}
          {closed && <li className="cut"><small>repair</small><span>Path cut by the patch (graph re-scan passed)</span></li>}</ol>
          : <EmptyState icon={Radar} title="No path to show" description={scan ? 'This project has no taint paths.' : 'Pick a project above, or scan one in Repositories.'} />}
      </div>

      <div className="panel cc2-log">
        <div className="panel-head"><div><h2>Agent decisions</h2><p>{running ? 'Streaming from the running repair' : fix ? 'Last repair of this project' : 'No repair yet'}</p></div></div>
        {events.length ? <ul className="cc2-feed">{events.slice(-7).map((e, i) => <li key={i}><span className={`av ${e.stage}`}>{(AG[e.stage] || e.stage || '?')[0]}</span><div><b>{AG[e.stage] || e.stage}<em>{e.t}s</em></b><p>{String(e.text).slice(0, 150)}</p></div></li>)}</ul>
          : <EmptyState icon={Activity} title="Nothing yet" description="Run a repair in the AI Agent Control Room. Decisions appear here as they happen." />}
        <Link className="panel-link" to="/reports/forensics">Execution forensics <ArrowRight size={14} /></Link>
      </div>
    </div>

    <div className="cc2-bottom">
      <div className="panel cc2-next"><img src={holo} alt="PatchBot, the GraphPatch assistant" className={`${running || botAct !== 'idle' ? 'busy' : ''}`} />
        <div><small>NEXT BEST ACTION</small><h3>{next[0]}</h3><p>{next[1]}</p>{next[2] && <Link className="button primary" to={next[2]}>Continue <ArrowRight size={15} /></Link>}</div></div>
      <div className="panel"><div className="panel-head"><div><h2>Workspaces</h2><p>{scans[0] ? `Last scan ${timeAgo(scans[0].created)}` : 'No scans yet'}</p></div></div>
        <div className="cc2-areas">{AREAS.map(({ to, icon: Icon, t }) => <Link key={to} to={to}><Icon size={17} />{t}</Link>)}<Link to="/overview"><ScanSearch size={17} />Portfolio analytics</Link></div></div>
    </div>
  </div>
}
