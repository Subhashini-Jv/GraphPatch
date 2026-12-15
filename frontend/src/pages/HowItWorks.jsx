import { useState } from 'react'
import { motion } from 'framer-motion'

// "How it works": an animated, interactive walkthrough that lives inside the app (no video).
const rise = { initial: { opacity: 0, y: 36 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: .3 }, transition: { duration: .7, ease: [.16, 1, .3, 1] } }

function Traversal() {
  const [v, setV] = useState('report.pdf')
  const parts = ['srv', 'uploads']
  v.split('/').forEach(p => { if (p === '..') parts.pop(); else if (p && p !== '.') parts.push(p) })
  const out = '/' + parts.join('/'), ok = out.startsWith('/srv/uploads/')
  return <div className="hw-card">
    <label className="hw-sub" htmlFor="hw-in">A web app serves files from /srv/uploads/. Try a requested name (toy example, not GraphPatch output):</label>
    <input id="hw-in" className="hw-mono" value={v} onChange={e => setV(e.target.value)} />
    <div className="hw-row">{['report.pdf', '../../etc/passwd', 'a/../../secret.key'].map(x => <button key={x} className="button secondary small" onClick={() => setV(x)}>{x}</button>)}</div>
    <div className="hw-mono">Server opens: <b>{out}</b><br /><span className={ok ? 'ok' : 'bad'}>{ok ? 'Stays inside /srv/uploads/' : 'Escapes the upload folder'}</span></div>
  </div>
}

function Graph() {
  const [g, setG] = useState(false)
  return <div className="hw-card">
    <svg viewBox="0 0 900 220" className="hw-svg" role="img" aria-label="Taint graph: source, guard, sink">
      <path d={g ? 'M170 110 H330' : 'M170 110 H330 M470 110 H640'} className="hw-flow" />
      <rect x="40" y="75" width="130" height="70" rx="14" className="hw-node" /><text x="105" y="108" className="hw-t">Source</text><text x="105" y="128" className="hw-s">request param</text>
      <rect x="330" y="75" width="140" height="70" rx="14" className="hw-node" style={{ stroke: g ? '#34d399' : undefined, strokeDasharray: g ? 0 : '6 5' }} /><text x="400" y="108" className="hw-t">{g ? 'Guard' : 'No guard'}</text><text x="400" y="128" className="hw-s">{g ? 'path normalised' : 'path not checked'}</text>
      <rect x="640" y="75" width="130" height="70" rx="14" className="hw-node" style={{ stroke: g ? '#34d399' : '#fb7185' }} /><text x="705" y="108" className="hw-t">Sink</text><text x="705" y="128" className="hw-s">new File(path)</text>
      <text x="450" y="195" className="hw-t" style={{ fill: g ? '#34d399' : '#fb7185', fontSize: 17 }}>{g ? 'Path is cut: the tainted value never reaches the sink' : 'Tainted path reaches the sink'}</text>
    </svg>
    <button className="button secondary small" aria-pressed={g} onClick={() => setG(!g)}>{g ? 'Remove the guard' : 'Add a path-normalising guard'}</button>
  </div>
}

function Agents() {
  const A = [['Planner', 'Reads the taint path and decides where and how to cut it.'], ['Coder', 'Writes the patch that follows the plan.'], ['Critic', 'Reviews the patch and sends it back if it falls short (at most K = 3 rounds).']]
  const [i, setI] = useState(0)
  return <div className="hw-card">
    <div className="hw-row">{A.map((a, n) => <button key={a[0]} className={`hw-agent ${i === n ? 'on' : ''}`} onClick={() => setI(n)}><b>{a[0]}</b><span>{a[1]}</span></button>)}</div>
    <div className="hw-bar"><motion.i animate={{ width: `${(i + 1) * 33.3}%` }} /></div>
  </div>
}

function Gates() {
  const [st, setSt] = useState(['waiting', 'waiting', 'waiting']); const [vd, setVd] = useState('')
  const run = bad => { setSt(['waiting', 'waiting', 'waiting']); setVd(''); [0, 1, 2].forEach(n => setTimeout(() => { setSt(s => s.map((x, k) => k === n ? (bad && n === 2 ? 'fail' : 'pass') : x)); if (n === 2) setVd(bad ? 'Rejected: sent back to the loop' : 'All gates passed') }, 500 + n * 900)) }
  return <div className="hw-card">
    <div className="hw-row">{[['G1', 'Compile'], ['G2', 'Tests'], ['G3', 'Graph']].map((g, n) => <motion.div key={g[0]} animate={{ scale: st[n] === 'waiting' ? 1 : [1, 1.06, 1] }} className={`hw-gate ${st[n]}`}><b>{g[0]}</b><small>{g[1]}</small><em>{st[n] === 'waiting' ? 'waiting' : st[n] === 'pass' ? 'passed' : 'path still reaches the sink'}</em></motion.div>)}</div>
    <div className="hw-row"><button className="button secondary small" onClick={() => run(false)}>Run a good patch</button><button className="button secondary small" onClick={() => run(true)}>Run a patch that breaks the graph check</button></div>
    <div className={`hw-verdict ${vd.startsWith('Rej') ? 'bad' : 'ok'}`} aria-live="polite">{vd}</div>
    <p className="hw-sub">An illustration of the gate order. The paper also grades results with held-out oracles as Verified, Plausible or Rejected.</p>
  </div>
}

function Evidence() {
  const R = [['GraphPatch', 6, 'hw-hi'], ['Baseline A', 3, ''], ['Baseline B', 5, ''], ['Baseline C', 5, '']]
  return <div className="hw-card">
    {R.map(([n, v, c], i) => <div className="hw-br" key={n}><span>{n}</span><motion.div className={c} initial={{ width: 0 }} whileInView={{ width: `${v / 9 * 100}%` }} viewport={{ once: true }} transition={{ duration: 1.1, delay: i * .12 }} /><b>{v}{i === 0 ? ' of 9' : ''}</b></div>)}
    <p className="hw-sub">As reported in the paper: 6 of 9 cases against 3, 5 and 5 for the baselines. The difference is not statistically significant. Bars are scaled to 9; baseline labels are generic. Only Java was evaluated.</p>
  </div>
}

const STEPS = [
  ['1 · The problem', 'A file name from a stranger should never leave its folder.', 'Path traversal (CWE-22) happens when untrusted input builds a file path.', <Traversal />],
  ['2 · The graph', 'GraphPatch follows the data, from source to sink.', 'It parses Java into a taint graph. A source is only a vulnerability if the data reaches a sink without passing a guard.', <Graph />],
  ['3 · The agents', 'Three agents plan, patch and review.', 'The loop tries again after a failed review, up to three rounds.', <Agents />],
  ['4 · The gates', 'A patch must survive three gates.', 'G1 compiles it, G2 runs the tests, G3 re-checks the graph to confirm the path is cut.', <Gates />],
  ['5 · The evidence', 'Promising, and honestly small.', 'GraphPatch is a research prototype that targets path traversal.', <Evidence />],
]

export default function HowItWorks() {
  return <div className="hw">
    <motion.header {...rise} className="hw-hero">
      <span className="eyebrow">HOW GRAPHPATCH WORKS</span>
      <h1>Find. Repair. <em>Prove.</em></h1>
      <p>Five steps, each one interactive. Scroll, then click.</p>
      <svg viewBox="0 0 900 40" preserveAspectRatio="none" className="hw-line" aria-hidden="true"><motion.path d="M0 30 L260 30 L330 10 L620 10 L700 28 L900 28" fill="none" stroke="#50e08c" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 3, ease: 'easeOut' }} /></svg>
    </motion.header>
    {STEPS.map(([tag, h, p, el]) => <motion.section key={tag} {...rise} className="hw-step"><span className="eyebrow">{tag}</span><h2>{h}</h2><p>{p}</p>{el}</motion.section>)}
  </div>
}
