import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, ArrowLeft, Bug, CheckCircle2, Code2, FileSearch, FolderOpen, GitBranch, Bot, ShieldCheck, Volume2, VolumeX, RotateCcw, Lightbulb, XCircle, Workflow } from 'lucide-react'
import Mascot from '../components/Mascot'
import heroImg from '../assets/patchbot-holo.jpg'
import successImg from '../assets/patchbot-success.jpg'
import { replay, setMuted, speak, stopSpeaking, useVoice } from '../services/voice'
import WaveField from '../components/WaveField'
import Vortex from '../components/Vortex'
import FlowStrip from '../components/FlowStrip'
import Kinetic from '../components/Kinetic'
import { play, playVerdict } from '../services/audio'

/* ---------- shared pieces ---------- */
export const ONBOARD = ['intro', 'traversal', 'agents', 'gates', 'done']

export function Illustrative({ children = 'Illustrative example · not a real scan result' }) {
  return <span className="illus"><Lightbulb size={13} /> {children}</span>
}

export function Narrator({ text, auto = true, mood }) {
  const v = useVoice()
  useEffect(() => { if (auto) speak(text); return () => stopSpeaking() }, [text])
  const state = mood || (v.speaking ? 'talking' : 'idle')
  return <div className="narrator">
    <Mascot state={state} size={92} />
    <div className="bubble"><div className="bubble-top"><b>PatchBot says</b>
      <span><button title="Replay narration" onClick={() => speak(text)}><RotateCcw size={14} /></button>
        <button title={v.muted ? 'Unmute' : 'Mute'} onClick={() => setMuted(!v.muted)}>{v.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button></span></div>
      <p>{text}</p></div></div>
}

function Reveal({ children, delay = 0 }) {
  return <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay, duration: .45 }}>{children}</motion.div>
}

function Dots({ step }) {
  return <div className="dots-row">{ONBOARD.map((s, i) => <i key={s} className={i === step ? 'on' : i < step ? 'done' : ''} />)}</div>
}

/* ---------- onboarding screens ---------- */
function Intro() {
  const caps = [[GitBranch, 'Taint Graph', 'Understand vulnerable data flows.'], [Bot, 'AI Agents', 'Plan, generate and review patches.'],
    [ShieldCheck, 'Validation', 'Check whether patches pass validation.'], [Code2, 'Code Patches', 'Compare original and patched code.']]
  return <>
    <h1 className="lh"><Kinetic text="Let's get to know GraphPatch!" /></h1>
    <p className="ls">Your intelligent security companion is ready to guide you.</p>
    <Narrator text="What if AI could find a vulnerability and fix it automatically? That is exactly what GraphPatch is designed to explore! It uses graph-based security analysis and multiple AI agents to generate and verify code patches." />
    <FlowStrip />
    <h3 className="lh3">What can you explore?</h3>
    <div className="cap-grid">{caps.map(([I, t, d], i) => <Reveal key={t} delay={i * .08}><div className="cap-card"><span><I size={22} /></span><b>{t}</b><p>{d}</p></div></Reveal>)}</div>
  </>
}

function Traversal() {
  const base = '/app/uploads'
  const [name, setName] = useState('report.txt')
  const resolved = useMemo(() => {
    const parts = []
    for (const p of (name.startsWith('/') ? name : base + '/' + name).split('/')) { if (!p || p === '.') continue; if (p === '..') parts.pop(); else parts.push(p) }
    return '/' + parts.join('/')
  }, [name])
  const escapes = !(resolved === base || resolved.startsWith(base + '/'))
  return <>
    <h1 className="lh">What is Path Traversal?</h1>
    <p className="ls">Let's understand how an attacker could access files outside an application's intended directory.</p>
    <Narrator text="Let's talk about a common security vulnerability called Path Traversal, also known as CWE-22. It happens when untrusted user input reaches a sensitive file operation without proper checking. GraphPatch analyzes how that input travels through the code. It builds a taint graph to identify vulnerable paths from the source to the sink. Then it uses AI agents to generate a repair and checks whether the vulnerable path has been closed." />
    <div className="cwe-tag">CWE-22 · Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal')</div>
    <div className="two-col">
      <div className="panel"><h3 className="ph">Try it: a file download</h3><Illustrative>Interactive example · simulated, nothing is executed</Illustrative>
        <p className="muted-p">The application should only serve files inside <code>{base}</code>. Type a file name:</p>
        <input className="try-input" value={name} onChange={e => setName(e.target.value)} spellCheck={false} />
        <div className="chips-row">{['report.txt', '../secret.txt', '../../etc/passwd'].map(x => <button key={x} onClick={() => setName(x)}>{x}</button>)}</div>
        <div className={`result-box ${escapes ? 'bad' : 'good'}`}>{escapes ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
          <div><small>The program would open</small><code>{resolved}</code>
            <b>{escapes ? 'Outside the allowed folder: path traversal!' : 'Inside the allowed folder.'}</b></div></div>
        <div className="folder"><FolderOpen size={18} /> {base}<span>allowed directory</span></div></div>
      <div className="panel"><h3 className="ph">How the vulnerability happens</h3>
        <ol className="flow-steps">
          <li><i>1</i><div><b>Source: untrusted input</b><p>The user supplies a file name through a request.</p></div></li>
          <li><i>2</i><div><b>Data flow: the path is passed through code</b><p>The value travels through methods without adequate protection.</p></div></li>
          <li><i>3</i><div><b>Sink: sensitive file operation</b><p>It reaches an operation such as creating or opening a file.</p></div></li>
        </ol>
        <div className="detect-verify"><div><Bug size={17} /><b>Detect</b><p>Find vulnerable data paths.</p></div><div><ShieldCheck size={17} /><b>Verify</b><p>Check whether a candidate patch closes the path.</p></div></div></div>
    </div>
    <div className="note-box"><b>Research note.</b> GraphPatch's graph analysis is approximate. A path counts as closed when it passes through a recognized sanitizer or guard. Passing the graph, compilation and test gates is not proof of a correct fix; the paper uses separate held-out oracles for the final assessment.</div>
  </>
}

const AGENTS = [
  { n: '01', t: 'Planner Agent', s: 'Analyzes and plans', d: 'Reads the CWE description, the vulnerable paths and the selected code context. It decides where each vulnerable path should be broken.', o: 'Repair strategy', c: 'blue' },
  { n: '02', t: 'Coder Agent', s: 'Generates the patch', d: 'Uses the strategy to write code changes as SEARCH/REPLACE edits, locating the target code before applying the patch.', o: 'Candidate code patch', c: 'violet' },
  { n: '03', t: 'Critic Agent', s: 'Reviews failures', d: 'Called only when a validation gate fails. Examines the diff and the failure evidence and returns structured feedback.', o: 'Root cause and repair instructions', c: 'cyan' },
]
function Agents() {
  const [sel, setSel] = useState(0)
  return <>
    <h1 className="lh">Three Agents. One Goal.</h1>
    <p className="ls">Meet the AI team that plans, generates and reviews security patches.</p>
    <Narrator text="Now, let's meet the three AI agents behind GraphPatch. First, the Planner analyzes the vulnerability and decides where the vulnerable data flow should be broken. Next, the Coder generates the code patch based on that plan. Finally, the Critic reviews the result whenever a validation gate fails. It identifies the problem and sends clear feedback to the Coder. This process can repeat until the patch passes the required gates or the iteration limit is reached." />
    <div className="agent-grid">{AGENTS.map((a, i) => <button key={a.n} className={`agent-card ${a.c} ${sel === i ? 'sel' : ''}`} onClick={() => setSel(i)}>
      <small>{a.n}</small><b>{a.t}</b><em>{a.s}</em><p>{a.d}</p><span>Output: {a.o}</span></button>)}</div>
    <div className="panel"><h3 className="ph">How do they collaborate? <small className="tag">Repair feedback loop</small></h3>
      <div className="loop">
        <div className={`lnode ${sel === 0 ? 'hot' : ''}`}>Planner<small>Plan</small></div><i>→</i>
        <div className={`lnode ${sel === 1 ? 'hot' : ''}`}>Coder<small>Patch</small></div><i>→</i>
        <div className="lnode gates">Validation gates<small>Compile · Tests · Security graph</small></div><i>→</i>
        <div className={`lnode ${sel === 2 ? 'hot' : ''}`}>Critic<small>Explains failures</small></div></div>
      <div className="loop-back">↩ If a gate fails, the Critic explains the issue and the Coder receives feedback for another attempt, within the iteration budget.</div></div>
    <div className="note-box">PatchBot is a separate guide. It explains what the Planner, Coder and Critic do and shows their real outputs; it never pretends to perform their work.</div>
  </>
}

const GATES = [
  { id: 'G1', t: 'Compile Gate', k: 'Build validation', q: 'Does the modified project compile?', d: 'Checks whether the candidate code builds. If compilation fails, the Critic receives the compiler errors.', ev: 'Compiler errors', icon: Code2 },
  { id: 'G2', t: 'Test Gate', k: 'Functional validation', q: 'Do the existing tests still pass?', d: 'Checks that every test that passed before the patch (the baseline T0) still passes. If a test fails, the Critic receives the failure details.', ev: 'Newly failing tests', icon: CheckCircle2 },
  { id: 'G3', t: 'Security Gate', k: 'Taint graph validation', q: 'Does the vulnerable source-to-sink path remain open?', d: 'Rebuilds the taint graph after the candidate patch and checks whether reported vulnerable paths remain without a recognized sanitizer or guard.', ev: 'Surviving vulnerable path', icon: ShieldCheck },
]
function Gates() {
  const [g, setG] = useState(0)
  const cur = GATES[g]
  return <>
    <h1 className="lh">Is Your Patch Really Secure?</h1>
    <p className="ls">A patch that compiles and passes tests may still contain a security vulnerability. GraphPatch checks three gates.</p>
    <Narrator text="Great! Now let's verify the patch. First, G1 checks whether the project compiles successfully. Second, G2 checks whether the existing tests still pass. Third, G3 rebuilds the taint graph and checks whether the vulnerable path is still open. If any gate fails, the Critic explains the problem and sends feedback to the Coder. Remember, passing all three gates is not the same as proving a patch is correct. GraphPatch uses separate held-out checks to determine its final verdict!" />
    <div className="gate-tabs">{GATES.map((x, i) => <button key={x.id} className={g === i ? 'on' : ''} onClick={() => setG(i)}><b>{x.id}</b><span>{x.t}</span></button>)}</div>
    <AnimatePresence mode="wait"><motion.div key={cur.id} className="panel gate-detail" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <div className="gd-head"><span className="gd-icon"><cur.icon size={24} /></span><div><small>{cur.k}</small><h3>{cur.id} · {cur.t}</h3></div></div>
      <p className="gd-q">{cur.q}</p><p>{cur.d}</p><div className="gd-ev">If it fails, the Critic receives: <b>{cur.ev}</b></div></motion.div></AnimatePresence>
    <div className="two-col">
      <div className="panel ok-card"><CheckCircle2 size={20} /><h3 className="ph">Candidate passes all three gates</h3><p>It can now proceed to the separate held-out evaluation.</p></div>
      <div className="panel bad-card"><XCircle size={20} /><h3 className="ph">If a gate fails</h3><p>The Critic receives the failure details and gives the Coder structured feedback for another attempt, within the iteration budget.</p></div>
    </div>
    <Verdicts />
  </>
}

export function Verdicts() {
  return <div className="panel"><h3 className="ph">What happens after validation?</h3>
    <p className="muted-p">GraphPatch uses separate held-out oracles (comparison with the developers' fix, and proof-of-vulnerability tests where usable) for its final verdict.</p>
    <div className="verdict-grid">
      <div className="verdict v"><b>Verified</b><p>Compiles, introduces no new test failures and passes every applicable held-out oracle.</p></div>
      <div className="verdict p"><b>Plausible</b><p>Compiles and passes tests, but fails a held-out oracle.</p></div>
      <div className="verdict r"><b>Rejected</b><p>Does not satisfy the required compilation and test conditions.</p></div></div>
    <div className="note-box">Passing G1, G2 and G3 alone does not automatically mean Verified. The held-out evaluation decides.</div></div>
}

function Done() {
  const learned = [[GitBranch, 'Taint Graph', 'Understand vulnerable source-to-sink paths.'], [Bot, 'AI Agents', 'Planner, Coder and Critic collaborate on repairs.'], [ShieldCheck, 'Validation Gates', 'Compile, test and security validation.']]
  return <>
    <div className="done-hero"><img src={successImg} alt="PatchBot says well done" /><div>
      <h1 className="lh">You're ready to explore GraphPatch.</h1>
      <p className="ls">You've learned how GraphPatch identifies vulnerable paths, generates candidate repairs and validates security fixes.</p></div></div>
    <Narrator mood="success" text="Amazing! You've completed the GraphPatch introduction. You now understand how taint graphs identify vulnerable paths, how our AI agents collaborate to generate fixes, and how validation gates check those fixes. Now, let's put that knowledge into action! Connect your GitHub repository, choose a branch, and start exploring your code security. I'm PatchBot, and I'll guide you along the way. Let's make your code safer!" />
    <h3 className="lh3">What you've learned</h3>
    <div className="cap-grid three">{learned.map(([I, t, d], i) => <Reveal key={t} delay={i * .15}><div className="cap-card done"><span><I size={22} /></span><b>{t}</b><p>{d}</p><CheckCircle2 className="tick" size={20} /></div></Reveal>)}</div>
    <div className="note-box">No repository has been connected and no scan has been run yet.</div>
  </>
}

const SCREENS = { intro: Intro, traversal: Traversal, agents: Agents, gates: Gates, done: Done }

/* ---------- onboarding shell (full screen, no sidebar) ---------- */
export function Onboarding() {
  const { step } = useParams()
  const nav = useNavigate()
  const i = ONBOARD.indexOf(step)
  if (i < 0) return <Navigate to="/learn/intro" replace />
  const Screen = SCREENS[step]
  const finish = (to) => { try { localStorage.setItem('gp.onboarded', '1') } catch { /* private mode */ } nav(to) }
  return <div className="onboard">
    <header className="ob-top"><Link to="/" className="ob-brand"><span>GP</span><b>GraphPatch</b><small>AI SECURITY PLATFORM</small></Link>
      <div className="ob-mid"><small>Introduction {Math.min(i + 1, 3)} of 3</small><Dots step={i} /></div>
      <button className="ghost-btn" onClick={() => finish('/')}>Skip introduction</button></header>
    <main className="ob-body"><AnimatePresence mode="wait"><motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: .3 }}><Screen /></motion.div></AnimatePresence></main>
    <footer className="ob-foot">
      <button className="ghost-btn" disabled={i === 0} onClick={() => nav(`/learn/${ONBOARD[i - 1]}`)}><ArrowLeft size={16} /> Back</button>
      {step !== 'done' ? <button className="cta" onClick={() => nav(`/learn/${ONBOARD[i + 1]}`)}>Continue <ArrowRight size={17} /></button>
        : <div className="row-actions"><button className="ghost-btn" onClick={() => finish('/')}>Explore Dashboard</button><button className="cta glow" onClick={() => finish('/repositories')}>Connect Repository <ArrowRight size={17} /></button></div>}
    </footer></div>
}

/* ---------- welcome ---------- */
export function Welcome() {
  const nav = useNavigate()
  const text = "Hello! Welcome to GraphPatch. I'm PatchBot, your AI security assistant. I'll help you understand vulnerabilities, explore taint graphs, follow AI-powered code repairs and verify security patches. Ready to explore? Let's get started!"
  const v = useVoice()
  useEffect(() => { const t = setTimeout(() => speak(text), 1800); return () => { clearTimeout(t); stopSpeaking() } }, [])
  const go = (to) => { try { localStorage.setItem('gp.onboarded', '1') } catch { /* private mode */ } nav(to) }
  return <div className="welcome">
    <WaveField />
    <div className="aurora" />
    <motion.div className="w-card" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7 }}>
      <div className="w-copy">
        <span className="w-eyebrow">GRAPHPATCH · AI SECURITY PLATFORM</span>
        <h1>Hey there! <span className="wave">👋</span><br /><Kinetic text="Welcome to GraphPatch" em={1} delay={.3} step={.18} /></h1>
        <p className="w-lead">I'm <b>PatchBot</b>, your AI security assistant.</p>
        <p>I'll help you understand vulnerabilities, explore taint graphs, follow AI-powered code repairs and verify security patches.</p>
        <motion.div className="w-bubble" initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 2.2 }}>
          {v.speaking ? <><i className="eq"><b /><b /><b /><b /></i> Speaking…</> : <>Ready to explore? Let's get started!</>}</motion.div>
        <div className="w-actions"><button className="cta glow" onClick={() => { play('arrival'); go('/learn/intro') }}>Let's Explore GraphPatch <ArrowRight size={18} /></button>
          <button className="ghost-btn" onClick={() => go('/')}>Skip to dashboard</button>
          <button className="ghost-btn" onClick={() => { play('arrival'); speak(text) }} title="Play the greeting"><Volume2 size={16} /> Play greeting</button></div>
        <small className="w-hint">Tip: voice needs one click in most browsers. You can mute PatchBot at any time.</small>
      </div>
      <motion.div className="w-art" initial={{ x: 120, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 60, damping: 14, delay: .2 }}>
        <Vortex /><img src={heroImg} alt="PatchBot, the GraphPatch AI assistant, waving" /></motion.div>
    </motion.div></div>
}

/* ---------- guided tour screens (inside the app layout) ---------- */
function Code({ lines, hl = [] }) {
  return <pre className="codebox">{lines.map((l, i) => <div key={i} className={hl.includes(i + 1) ? 'hl' : ''}><span>{String(i + 1).padStart(2, '0')}</span>{l}</div>)}</pre>
}

const PATH_NODES = [
  { k: 'SOURCE', code: 'request.getParameter("file")', line: 2, why: 'An external value enters the application and may influence a file operation.' },
  { k: 'INTERMEDIATE', code: 'String path = input;', line: 4, why: 'The value is assigned to another variable. Taint follows it.' },
  { k: 'METHOD CALL', code: 'readFile(path)', line: 5, why: 'The value is passed to another method through a call edge.' },
  { k: 'SINK', code: 'new File(path)', line: 6, why: 'A sensitive file operation receives the tainted value.' },
]

function PathTour() {
  const [sel, setSel] = useState(0)
  const n = PATH_NODES[sel]
  return <>
    <Narrator text="Great! We have reached the path inspection stage. Here, you can see exactly where the untrusted input starts and how it travels through the application until it reaches a sensitive file operation. You can inspect every statement, its file location and whether GraphPatch recognizes a sanitizer or security guard. Once you understand the path, we can send the relevant code context to the Planner Agent to decide how to break the vulnerable flow." />
    <div className="two-col">
      <div className="panel"><h3 className="ph">Source-to-sink path <span className="tag warn">Potentially vulnerable</span></h3><Illustrative>Illustrative example only · no repository has been scanned</Illustrative>
        <div className="pnodes">{PATH_NODES.map((x, i) => <button key={x.k} className={`pnode ${x.k === 'SOURCE' ? 'src' : x.k === 'SINK' ? 'snk' : ''} ${sel === i ? 'sel' : ''}`} onClick={() => setSel(i)}><small>{x.k}</small><code>{x.code}</code></button>)}</div>
        <p className="muted-p">{n.why}</p>
        <h4 className="ph2">Path metadata</h4>
        <table className="data-table"><tbody>{[['CWE', 'CWE-22'], ['Source type', 'HTTP request parameter'], ['Sink type', 'File operation'], ['Path status', 'No recognized protection shown'], ['File and line', 'Loaded from the repository in a real scan']].map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody></table></div>
      <div className="panel"><h3 className="ph">Code location inspector</h3><Illustrative>FileController.java · illustrative snippet</Illustrative>
        <Code hl={[n.line]} lines={['String input =', '    request.getParameter("file");', '', 'String path = input;', 'readFile(path);', 'File target = new File(path);']} />
        <p className="muted-p">In a real scan the numbered source lines come from your repository, with the selected statement highlighted.</p>
        <Link className="button secondary small" to="/taint-graph"><GitBranch size={14} /> Open the real Taint Graph Explorer</Link></div>
    </div>
    <div className="panel"><h3 className="ph">Sanitizer and guard inspection</h3><p className="muted-p">The paper defines three recognized forms of protection.</p>
      <div className="three-forms">
        <div><b>Sanitizing calls</b><p><code>File.getName()</code>, <code>Path.getFileName()</code>, and project methods such as <code>sanitize*</code>, <code>normalizeAndCheck*</code> or <code>validate*Path*</code>.</p></div>
        <div><b>Guard conditions</b><p>Canonicalization or containment checks, or validation conditions whose failing branch exits the method or loop.</p></div>
        <div><b>Guard statements</b><p><code>Preconditions.checkArgument(...)</code> and project validation methods that throw when a check fails.</p></div></div></div>
    <div className="panel"><h3 className="ph">What happens on "Send to Planner"?</h3>
      <ol className="flow-steps">{[['Collect vulnerable paths', 'Retrieve the ordered path statements with file and line information.'], ['Build path-sliced context', 'Include imports, class headers, field declarations and the numbered source of the involved methods.'], ['Limit the context', 'At most eight paths and at most twelve methods.'], ['Send to the Planner', 'The Planner receives the CWE description, the paths and the code context, then decides where each path should be broken.']].map(([t, d], i) => <li key={t}><i>{i + 1}</i><div><b>{t}</b><p>{d}</p></div></li>)}</ol></div>
    <NextBar to="/tour/planner" label="Continue to the Planner Agent" />
  </>
}

function PlannerTour() {
  const steps = [['Understand the CWE', 'Read the CWE-22 description and the relevant security requirements.'], ['Inspect vulnerable paths', 'Examine the ordered source-to-sink statements.'], ['Study code context', 'Review imports, class headers, field declarations and the numbered methods of the path-sliced context.'], ['Identify where to break the path', 'Decide which point in each path should be addressed by the repair.'], ['Pass the direction to the Coder', 'Provide the repair strategy for the Coder to implement.']]
  return <>
    <Narrator text="Meet our Planner Agent! The Planner is responsible for understanding the vulnerability before any code changes are made. It studies the CWE description, follows the vulnerable paths and examines the relevant Java code. Then it decides where each unsafe path should be broken and passes its repair strategy to the Coder Agent. Remember, the Planner decides what needs to change. The Coder is responsible for implementing that change!" />
    <div className="two-col">
      <div className="panel"><h3 className="ph">Planner input context</h3>
        <div className="kv-list"><div><small>CWE</small><b>CWE-22 · Path Traversal</b><p>Untrusted data reaches a sensitive file operation without proper sanitization.</p></div>
          <div><small>Vulnerable paths</small><b>Loaded from the analysis</b></div><div><small>Code context</small><b>Path-sliced methods</b></div><div><small>Repository</small><b>A connected repository is required</b></div></div>
        <div className="quote-box"><b>Planner's responsibility</b><p>Where should each vulnerable path be broken?</p></div></div>
      <div className="panel"><h3 className="ph">Planner's reasoning process</h3>
        <ol className="flow-steps">{steps.map(([t, d], i) => <li key={t}><i>{i + 1}</i><div><b>{t}</b><p>{d}</p></div></li>)}</ol></div></div>
    <div className="panel"><h3 className="ph">Example repair strategy</h3><Illustrative>Illustrative example · not an actual Planner output</Illustrative>
      <div className="three-forms"><div><b>Suppose the path is</b><p><code>request.getParameter("file")</code> → <code>String path = input;</code> → <code>new File(path)</code></p></div>
        <div className="span2"><b>Proposed repair direction</b><ul><li>Break the unsafe flow before the sensitive file operation.</li><li>Ensure the resulting path is canonicalized and constrained to the permitted base directory.</li><li>Ensure invalid paths are rejected.</li></ul></div></div>
      <p className="muted-p">This is an explanatory strategy, not a prescribed output format or a real model response.</p></div>
    <div className="panel"><h3 className="ph">Planner → Coder handoff</h3>
      <div className="loop"><div className="lnode hot">Planner<small>Strategy</small></div><i>→ repair instructions →</i><div className="lnode">Coder<small>Implementation</small></div></div>
      <p className="muted-p">The identified break points and the relevant code context are passed to the Coder. To see the real Planner output, run a repair in the <Link to="/agents">AI Agent Workspace</Link>.</p></div>
    <NextBar to="/tour/coder" label="Continue to the Coder Agent" />
  </>
}

function CoderTour() {
  const [view, setView] = useState('replace')
  const orig = ['String path = request.getParameter("file");', 'File target = new File(path);']
  const repl = ['String input = request.getParameter("file");', 'Path base = Paths.get("/safe/root").toRealPath();', 'Path targetPath = base.resolve(input).normalize();', 'if (!targetPath.startsWith(base)) {', '    throw new SecurityException("Invalid path");', '}', 'File target = targetPath.toFile();']
  return <>
    <Narrator text="Now it's time for our Coder Agent! The Planner has decided where the vulnerable data flow should be broken. The Coder now converts those instructions into Java code changes. It creates SEARCH and REPLACE blocks to locate the original code and apply the replacement. If even one search block cannot be matched, the entire patch is discarded. This prevents incomplete changes from being applied. Once a candidate patch is ready, it moves to our three validation gates. If something fails, the Critic helps the Coder improve its next attempt!" />
    <div className="panel"><h3 className="ph">Coder Agent workspace</h3>
      <div className="inputs-row">{[['Planner strategy', 'Pending'], ['Relevant Java methods', 'Path-sliced context'], ['Previous patch', 'Only on retry'], ['Critic feedback', 'Only on retry']].map(([a, b]) => <div key={a}><small>CODER INPUT</small><b>{a}</b><span>{b}</span></div>)}</div>
      <div className="quote-box"><b>Coder's responsibility</b><p>Turn repair instructions into code changes, as a complete candidate patch of SEARCH/REPLACE blocks.</p></div></div>
    <div className="panel"><h3 className="ph">SEARCH/REPLACE patch generation</h3><Illustrative>Illustrative Java example · not a real generated patch</Illustrative>
      <div className="segmented"><button className={view === 'replace' ? 'active' : ''} onClick={() => setView('replace')}>SEARCH / REPLACE</button><button className={view === 'orig' ? 'active' : ''} onClick={() => setView('orig')}>Original code</button></div>
      {view === 'orig' ? <Code lines={orig} /> : <div className="two-col"><div><b className="cap">SEARCH</b><Code lines={orig} /></div><div><b className="cap">REPLACE</b><Code lines={repl} /></div></div>}
      <p className="muted-p">The replacement illustrates a canonicalization and containment-check strategy. A real patch is written against the repository's actual methods and imports.</p></div>
    <div className="two-col">
      <div className="panel"><h3 className="ph">How patch matching works</h3>
        <ol className="flow-steps">{[['Find the SEARCH block', 'Look for the specified original code in the target file.'], ['Match the code', 'Exact match first, then whitespace-tolerant line matching (this implementation also accepts a very close similarity match that is clearly better than any rival).'], ['Apply the replacement', "Replace the matched code with the Coder's new code."], ['Handle a matching failure', 'If any SEARCH block cannot be matched, discard the entire patch. Nothing is applied partially.']].map(([t, d], i) => <li key={t}><i>{i + 1}</i><div><b>{t}</b><p>{d}</p></div></li>)}</ol></div>
      <div className="panel"><h3 className="ph">Patch application decision flow</h3>
        <div className="decision"><div>Receive the Coder's patch</div><i>↓</i><div>Match every SEARCH block</div>
          <div className="branches"><div className="ok"><b>All match</b><p>Apply the patch. The candidate is prepared for validation.</p></div><div className="no"><b>Any fails</b><p>Discard the patch. No partial patch is accepted.</p></div></div><i>↓</i><div>Run the validation gates</div></div></div></div>
    <div className="panel"><h3 className="ph">What happens when validation fails?</h3>
      <ol className="flow-steps">{['The Coder creates a candidate patch.', 'The Validator runs G1, G2 and G3.', 'If a gate fails, the Critic receives the diff and the failure evidence.', 'The Critic returns structured feedback.', 'The Coder receives its previous patch and the feedback, then writes a complete new patch.', 'Repeat within the configured iteration limit K.'].map((t, i) => <li key={t}><i>{i + 1}</i><div><b>{t}</b></div></li>)}</ol>
      <p className="muted-p">The reported experiments used a maximum of K = 3. The application shows the value configured for your run.</p></div>
    <NextBar to="/tour/validation" label="Continue to the Validation Engine" />
  </>
}

function ValidationTour() {
  const [it, setIt] = useState(1)
  const iters = { 1: ['Initial candidate', 'The Coder proposes the first patch and validation begins.'], 2: ['Retry with feedback', 'The Coder writes a new patch using the Critic’s feedback about the first failing gate.'], 3: ['Final allowed attempt', 'With K = 3 this is the last iteration. If a gate still fails, the candidate is reported as unresolved in the loop.'] }
  return <>
    <Narrator text="Your candidate patch is now ready for validation! First, GraphPatch checks whether the project compiles. Next, it runs the tests and compares them with the original baseline to make sure existing functionality is not broken. Finally, the Security Gate rebuilds the taint graph to check whether vulnerable source-to-sink paths still exist. If a gate fails, our Critic Agent examines the evidence and guides the Coder through another repair attempt. And remember, passing these three gates is not the same as proving a patch is correct. GraphPatch performs a separate final evaluation before assigning its verdict!" />
    <div className="panel"><h3 className="ph">Validation overview</h3><p className="muted-p">The patch is applied to a clean checkout, never directly to your original repository. Gates run in order of cost, and the first failing gate and its evidence go to the Critic.</p>
      <div className="gate-row">{[['G1 · Compile', 'Compile main and test sources'], ['G2 · Tests', 'Compare test results with the baseline T0'], ['G3 · Security', 'Rebuild the taint graph and re-evaluate the vulnerable paths'], ['Critic Agent', 'Conditional: called only when a gate fails']].map(([a, b], i) => <div key={a} className={i === 3 ? 'cond' : ''}><b>{a}</b><p>{b}</p><span>{i === 3 ? 'Conditional' : 'Pending'}</span></div>)}</div></div>
    <div className="three-forms">
      <div className="panel"><b>G1 · Compilation check</b><h4 className="ph2">Does the modified project compile?</h4><ul><li>Compile the main sources.</li><li>Compile the test sources.</li><li>Capture compilation errors as failure evidence.</li></ul><small>Build tools: Maven or Gradle.</small></div>
      <div className="panel"><b>G2 · Regression test check</b><h4 className="ph2">Did the patch break existing tests?</h4><ul><li>Run the project's tests.</li><li>Compare with the baseline T0, the tests that passed on the original vulnerable code R.</li><li>Every test that passed before must still pass.</li></ul></div>
      <div className="panel"><b>G3 · Security check</b><h4 className="ph2">Does the vulnerable flow still exist?</h4><ul><li>Rebuild the taint graph on the patched code R′.</li><li>Re-evaluate the original source-to-sink query.</li><li>Pass when no vulnerable path remains: <code>P(R′) = ∅</code>.</li></ul></div></div>
    <div className="panel"><h3 className="ph">What happens when a gate fails?</h3>
      <div className="fail-flow"><div>A validation gate fails</div><i>→</i><div>Capture evidence<small>G1 compiler errors · G2 newly failing tests · G3 surviving vulnerable paths</small></div><i>→</i><div>Critic Agent<small>Root cause and 1–6 instructions with file, method, line and action</small></div><i>→</i><div>Coder gets feedback<small>Writes a complete new patch</small></div></div></div>
    <div className="panel"><h3 className="ph">Iteration control</h3><Illustrative>Illustrative selector · not a live execution</Illustrative>
      <div className="iter"><div className="segmented">{[1, 2, 3].map(n => <button key={n} className={it === n ? 'active' : ''} onClick={() => setIt(n)}>{n}</button>)}</div><b className="iter-n">{it} / 3</b></div>
      <p><b>Iteration {it} · {iters[it][0]}.</b> {iters[it][1]}</p></div>
    <Verdicts />
    <div className="note-box">The three gates are the repair-loop checks. The held-out oracles (graph-versus-fix and proof-of-vulnerability tests) are a separate final stage. A patch is never called Verified just because G1, G2 and G3 pass.</div>
    <NextBar to="/tour/critic" label="Continue to the Critic Agent" />
  </>
}

const CRITIC_CASES = {
  G1: { evidence: ['Compiler errors from the build.', 'Candidate patch diff.'], analysis: 'The candidate does not compile, so it cannot be tested or checked for security.', dir: 'Point to the failing file and line and say what must change so the code builds, for example a missing import or a wrong type.' },
  G2: { evidence: ['Names and output of newly failing tests.', 'Candidate patch diff.'], analysis: 'The candidate changed behaviour that the existing tests rely on.', dir: 'Identify which change broke the test and give an instruction that keeps the security fix but restores the expected behaviour.' },
  G3: { evidence: ['Surviving source-to-sink path.', 'Candidate patch diff.'], analysis: 'A vulnerable data-flow path remains after the patch.', dir: 'Inspect the surviving path and give an instruction to break the unsafe flow with a recognized sanitizer or guard.' },
}
function CriticTour() {
  const [g, setG] = useState('G3')
  const c = CRITIC_CASES[g]
  return <>
    <Narrator text="Meet our Critic Agent! The Critic acts as a reviewer when a candidate patch fails validation. It receives the code changes and the evidence from the failed gate. It then identifies the root cause and provides structured instructions to help the Coder understand what needs to change. These instructions include the affected file, method, line and recommended action. The Coder uses this feedback, together with its previous patch, to generate a complete new candidate. This feedback loop continues within the configured iteration limit. If all attempts are exhausted, GraphPatch retains the last candidate and its evidence for evaluation." />
    <div className="note-box">The Critic is not running continuously. It is called only after a validation gate fails.</div>
    <div className="panel"><h3 className="ph">Critic Agent workspace <span className="tag">Conditional</span></h3>
      <div className="inputs-row">{[['Candidate patch diff', 'Required'], ['Failing gate evidence', 'Required'], ['Surviving vulnerable paths', 'When G3 fails'], ['Failing tests', 'When G2 fails']].map(([a, b]) => <div key={a}><small>INPUT RECEIVED</small><b>{a}</b><span>{b}</span></div>)}</div>
      <div className="quote-box"><b>Critic's objective</b><p>Explain why the candidate failed and how the Coder should correct it.</p></div></div>
    <div className="panel"><h3 className="ph">How the Critic works</h3>
      <ol className="flow-steps">{[['Receive failure evidence', 'The Validator sends the candidate diff and the evidence of the first failing gate.'], ['Identify the root cause', 'The Critic analyses the failure and determines what went wrong.'], ['Generate structured instructions', 'It returns a root cause and between 1 and 6 repair instructions.'], ['Send feedback to the Coder', 'The Coder receives the feedback with its previous patch and writes a complete new patch.']].map(([t, d], i) => <li key={t}><i>{i + 1}</i><div><b>{t}</b><p>{d}</p></div></li>)}</ol></div>
    <div className="two-col">
      <div className="panel"><h3 className="ph">Structured JSON feedback</h3><Illustrative>Illustrative JSON · not actual Critic output</Illustrative>
        <Code lines={['{', '  "root_cause": "The candidate patch does not fully prevent the untrusted path from reaching the file operation.",', '  "instructions": [', '    { "file": "Example.java", "method": "processFile", "line": 42,', '      "action": "Apply a valid containment check before the file operation." },', '    { "file": "Example.java", "method": "processFile", "line": 45,', '      "action": "Ensure the checked path is the one used by the file operation." }', '  ]', '}']} />
        <p className="muted-p">The paper specifies constrained JSON decoding with a root cause and 1 to 6 instructions (file, method, line and action; this implementation also carries the variable). These exact field values and wording are an example.</p></div>
      <div className="panel"><h3 className="ph">Interactive feedback viewer</h3><Illustrative>Illustrative scenarios · not live scan findings</Illustrative>
        <div className="segmented">{Object.keys(CRITIC_CASES).map(k => <button key={k} className={g === k ? 'active' : ''} onClick={() => setG(k)}>{k} {k === 'G1' ? 'Compile' : k === 'G2' ? 'Tests' : 'Security'}</button>)}</div>
        <div className="kv-list"><div><small>Evidence received</small><ul>{c.evidence.map(e => <li key={e}>{e}</li>)}</ul></div><div><small>Critic analysis</small><p>{c.analysis}</p></div><div><small>Possible repair direction</small><p>{c.dir}</p></div><div><small>Feedback destination</small><b>Coder Agent</b></div></div>
        <p className="muted-p">Real feedback is generated from real validator evidence. The interface never invents Critic conclusions.</p></div></div>
    <div className="panel"><h3 className="ph">Critic → Coder retry loop</h3>
      <div className="fail-flow"><div>Coder generates a candidate patch</div><i>→</i><div>Validator runs G1 → G2 → G3<small>All pass: proceed to the separate final evaluation</small></div><i>→</i><div>A gate fails<small>Evidence goes to the Critic</small></div><i>→</i><div>Critic returns root cause and instructions<small>Coder gets previous patch plus explanation, repeat within K</small></div></div>
      <p className="muted-p"><b>Important:</b> on a retry the Coder writes a complete new patch, not a partial correction of the old one.</p></div>
    <NextBar to="/tour/evaluation" label="Continue to the final evaluation" />
  </>
}

function verdictOf(c, t, o) { if (c === 'fail') return 'Rejected'; if (t === 'fail') return 'Rejected'; if (o === 'fail') return 'Plausible'; return 'Verified' }
function EvalTour() {
  const [c, setC] = useState('pass'), [t, setT] = useState('pass'), [o, setO] = useState('pass')
  const v = verdictOf(c, t, o)
  const reason = { Verified: 'All selected conditions satisfy the Verified criteria.', Plausible: 'It compiles and passes tests, but fails an applicable held-out oracle.', Rejected: 'It does not meet the required compilation and test conditions.' }[v]
  const Pick = ({ label, val, set, opts }) => <div className="pick"><small>{label}</small><div className="segmented">{opts.map(([k, l]) => <button key={k} className={val === k ? 'active' : ''} onClick={() => set(k)}>{l}</button>)}</div></div>
  return <>
    <Narrator text="We've reached the final evaluation stage! GraphPatch doesn't simply trust a patch because it compiles or passes existing tests. First, it compares the candidate with the original developer fix to check whether the required vulnerable paths have been removed. Next, where suitable proof-of-vulnerability tests are available, it checks whether the candidate passes those security tests. Based on the validation and applicable evaluation results, GraphPatch assigns one of three verdicts: Verified, Plausible or Rejected. Your final report brings together the patch, validation evidence and evaluation results, so you can review exactly why a verdict was assigned!" />
    <div className="note-box"><b>Passing G1, G2 and G3 does not automatically prove a patch is correct.</b> The final evaluation uses oracles that are kept separate from the AI agents and their repair loop.</div>
    <div className="panel"><h3 className="ph">Final evaluation engine <span className="tag">Awaiting candidate</span></h3>
      <div className="gate-row">{[['Candidate patch', 'Last generated patch, with its diff and validation evidence'], ['Held-out evaluation', 'Separate from the agents'], ['Graph-versus-fix', 'Compare the paths removed by the developer’s fix'], ['PoV tests', 'Run security tests on the vulnerable and fixed versions'], ['Final verdict', 'Not evaluated. It must come from the evaluation backend']].map(([a, b]) => <div key={a}><b>{a}</b><p>{b}</p></div>)}</div></div>
    <div className="two-col">
      <div className="panel"><h3 className="ph">Oracle 1 · Graph-versus-fix</h3><p className="muted-p">Compare the candidate with the developer's fix.</p>
        <ol className="flow-steps"><li><i>1</i><div><b>Developer's original fix</b><p>Establish which vulnerable paths the developer's fix removes. This is fixed before any repair run.</p></div></li><li><i>2</i><div><b>GraphPatch candidate</b><p>Check whether the candidate removes every path that the developer's fix removed.</p></div></li></ol>
        <div className="verdict-grid two"><div className="verdict v"><b>Pass</b><p>All required paths removed.</p></div><div className="verdict r"><b>Fail</b><p>One or more paths remain.</p></div></div></div>
      <div className="panel"><h3 className="ph">Oracle 2 · Proof-of-vulnerability tests</h3><p className="muted-p">These tests come from the developer's fix commit. They are usable only when they compile and show the required behaviour.</p><Illustrative>Illustrative expected behaviour · not a real test run</Illustrative>
        <table className="data-table"><thead><tr><th>Version</th><th>Expected test result</th></tr></thead><tbody><tr><td>Vulnerable code</td><td>Fail</td></tr><tr><td>Developer-fixed code</td><td>Pass</td></tr><tr><td>GraphPatch candidate</td><td><b>Must pass</b></td></tr></tbody></table></div></div>
    <Verdicts />
    <div className="panel"><h3 className="ph">Interactive verdict explorer</h3><Illustrative>Hypothetical outcomes · teaching example, it does not evaluate your repository</Illustrative>
      <div className="picks"><Pick label="Compilation" val={c} set={setC} opts={[['pass', 'Pass'], ['fail', 'Fail']]} /><Pick label="Existing tests" val={t} set={setT} opts={[['pass', 'Pass'], ['fail', 'New failures']]} /><Pick label="Applicable held-out oracles" val={o} set={setO} opts={[['pass', 'Pass'], ['fail', 'Fail']]} /></div>
      <div className={`big-verdict ${v.toLowerCase()}`}><small>HYPOTHETICAL FINAL VERDICT</small><b><Kinetic key={v} text={v} letters /></b><p>{reason}</p></div>
      <button className="button secondary small" onClick={() => { setC('pass'); setT('pass'); setO('pass') }}><RotateCcw size={14} /> Reset example</button></div>
    <div className="panel"><h3 className="ph">Final evaluation report</h3><p className="muted-p">The report is filled only from real backend execution data. See your real reports in <Link to="/reports">Security Reports</Link>.</p>
      <ul className="report-list">{['Original vulnerable path evidence', 'Planner repair strategy', 'Coder patch and code diff', 'Compile and regression test logs', 'Rebuilt taint graph and security results', 'Held-out oracle results', 'Final verdict and supporting evidence'].map(x => <li key={x}><CheckCircle2 size={15} />{x}</li>)}</ul></div>
    <div className="panel warn-card"><h3 className="ph">Research limitations to keep in mind</h3><ul>
      <li>Held-out oracle coverage is not identical across all benchmark cases. Graph-versus-fix applies to the nine evaluated vulnerabilities in the paper; usable PoV tests exist only for certain cases.</li>
      <li>G3 and the graph-versus-fix oracle use the same taint query. This dependence can favor GraphPatch and is a limitation named in the paper.</li></ul></div>
    <NextBar to="/tour/workflow" label="Continue to the complete workflow" />
  </>
}

function WorkflowTour() {
  const nav = useNavigate()
  const bars = [['GraphPatch', 6], ['Single prompt', 3], ['Multi-agent (tests only)', 5], ['Rule baseline', 5]]
  const stages = [['1', 'Repository input', 'Vulnerable Java repository · CVE · CWE · vulnerable methods'], ['2', 'Taint graph construction', 'Parse Java with javalang · propagate taint · identify source-to-sink paths'], ['3', 'Multi-agent repair', 'Planner (strategy) · Coder (patch) · Critic (failure feedback, only when a gate fails)'], ['4', 'Three validation gates', 'G1 Compile · G2 Tests · G3 Security (rebuilt taint graph). Failure → Critic → Coder retry, within K'], ['5', 'Held-out evaluation', 'Graph-versus-fix · applicable PoV tests · Verified / Plausible / Rejected']]
  const contrib = [['Graph-guided code context and security gate', 'A single source-to-sink taint graph selects the code context for the agents and is rebuilt after each candidate patch to check whether vulnerable paths remain.'], ['Multi-agent reflection with path-level feedback', 'Planner, Coder and Critic work together. When a gate fails, the Critic receives concrete evidence, including surviving paths, and returns structured instructions.'], ['Held-out patch evaluation', 'Final verdicts use developer-fix path comparison and applicable proof-of-vulnerability tests that are not shown to the agents.'], ['Zero-cost reproducible approach', 'Open-source parsing and build tools with a provider-neutral model client. The reported experiments used a hosted Gemini no-cost tier; the framework also supports local open-weight models.']]
  return <>
    <Narrator mood="success" text="Congratulations! You've explored the complete GraphPatch workflow. You now understand how GraphPatch builds a taint graph, identifies vulnerable paths, coordinates its Planner, Coder and Critic agents, and validates candidate repairs through three security gates. Finally, independent evaluation helps determine whether a candidate patch is Verified, Plausible or Rejected. Remember, passing tests alone does not mean a vulnerability is fixed. You're ready to explore GraphPatch. Let's connect your repository and begin!" />
    <div className="central-idea"><b>The central idea</b><p>One taint graph serves two purposes: selecting relevant code context for the AI agents, and acting as a security gate that checks whether a candidate patch closes the vulnerable path.</p></div>
    <div className="panel"><h3 className="ph">Complete end-to-end workflow <span className="tag">Architecture overview</span></h3>
      <div className="pipeline">{stages.map(([n, t, d], i) => <div key={n} className="stage"><i>{n}</i><div><b>{t}</b><p>{d}</p></div>{i < stages.length - 1 && <span className="arrow">↓</span>}</div>)}</div>
      <p className="muted-p">Conceptual workflow based on the paper's architecture. This is not a live execution trace.</p></div>
    <div className="panel"><h3 className="ph">Important architecture details</h3><ul className="report-list">
      {['The graph has three edge types: intra-method data flow, field flow within a class, and call edges between analyzed methods.', 'The analysis covers the vulnerable files and up to 60 same-package files.', 'The path-sliced context has at most eight paths and at most 12 methods, with imports, class headers, fields and numbered source.', 'The candidate patch is applied to a clean copy of the repository.', 'The Critic receives the first failing gate’s evidence and sends feedback to the Coder.', 'The reported maximum repair budget was K = 3.'].map(x => <li key={x}><CheckCircle2 size={15} />{x}</li>)}</ul></div>
    <h3 className="lh3">Research contributions</h3>
    <div className="contrib-grid">{contrib.map(([t, d], i) => <div key={t} className="contrib"><i>{i + 1}</i><b>{t}</b><p>{d}</p></div>)}</div>
    <div className="panel"><h3 className="ph">Experimental results from the paper <span className="tag">Published, not your scan</span></h3>
      <div className="kpis">{[['6 / 9', 'GraphPatch verified', 'Evaluated CWE-22 vulnerabilities'], ['25%', 'Test-passing but vulnerable', 'GraphPatch final patches'], ['850 s', 'Median time', 'Per vulnerability'], ['4,974', 'Median input tokens', 'Per vulnerability']].map(([v, l, n]) => <div key={l}><b>{v}</b><span>{l}</span><small>{n}</small></div>)}</div>
      <h4 className="ph2">Verified vulnerabilities out of the same nine cases</h4>
      <div className="hbars">{bars.map(([l, n], i) => <div key={l}><span>{l}</span><div><i className={i === 0 ? 'hot' : ''} style={{ width: `${(n / 9) * 100}%` }} /></div><b>{n} / 9</b></div>)}</div>
      <div className="note-box">The paper reports one run per configuration with one model. The differences are not statistically significant. This is a case study, not proof of general superiority.</div></div>
    <div className="panel"><h3 className="ph">Research scope and limitations</h3>
      <table className="data-table"><thead><tr><th>Area</th><th>What the paper establishes</th></tr></thead><tbody>{[['Language', 'Java'], ['Main vulnerability class', 'CWE-22'], ['Evaluation set', 'Nine vulnerabilities'], ['Parser', 'javalang'], ['Graph scope', 'Vulnerable files and up to 60 same-package files'], ['Cross-package flows', 'Not followed'], ['Libraries and reflection', 'Not followed'], ['Evaluation', 'Case-by-case study'], ['Statistical significance', 'Differences not significant']].map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
      <h4 className="ph2">Additional limitations</h4><ul>
        <li>Taint analysis is approximate and flow-insensitive within a method. It is not a sound analysis.</li><li>The graph-versus-fix oracle shares the G3 taint query, which can favor GraphPatch.</li><li>PoV tests are not available or usable for every benchmark case.</li><li>Experiments used one run per configuration and one Gemini model.</li><li>Effectiveness beyond Java CWE-22 has not been established.</li></ul></div>
    <div className="done-hero small"><img src={successImg} alt="PatchBot thumbs up" /><div><h2>You're ready to explore GraphPatch!</h2>
      <ul className="report-list"><li><CheckCircle2 size={15} />Research concept understood</li><li><CheckCircle2 size={15} />AI agent roles explored</li><li><CheckCircle2 size={15} />Validation and evaluation explained</li></ul>
      <p className="muted-p">No repository has been scanned yet.</p>
      <button className="cta glow" onClick={() => { try { localStorage.setItem('gp.onboarded', '1') } catch { /* private mode */ } nav('/repositories') }}>Connect Repository <ArrowRight size={17} /></button>
      <Link className="ghost-btn" to="/">Enter GraphPatch Dashboard</Link></div></div>
  </>
}

function NextBar({ to, label }) { return <div className="next-bar"><Link className="cta" to={to}>{label} <ArrowRight size={17} /></Link></div> }

const TOUR = { path: ['Vulnerable Path Details', 'Screen 12', PathTour], planner: ['Planner Agent: Repair Strategy', 'Screen 13', PlannerTour], coder: ['Coder Agent: Automated Code Repair', 'Screen 14', CoderTour], validation: ['GraphPatch Validation Engine', 'Screen 15', ValidationTour], critic: ['Critic Agent: Intelligent Failure Analysis', 'Screen 16', CriticTour], evaluation: ['Final Patch Evaluation and Verdict', 'Screen 17', EvalTour], workflow: ['Complete Workflow, Architecture and Research Summary', 'Screen 18', WorkflowTour] }

export function TourIndex() {
  const real = [['Connect your repository', '/repositories', 'Screens 07 and 08 · GitHub URL, ZIP upload or the sample project, then the scan', FolderOpen], ['Configure and run the analysis', '/scanner', 'Screens 09 and 10 · pick the CWE and watch the scan and pipeline', FileSearch], ['Explore the taint graph', '/taint-graph', 'Screen 11 · the real graph of your scanned project', GitBranch]]
  const learn = Object.entries(TOUR)
  return <div className="tour-index">
    <div className="page-header"><div><div className="eyebrow">GUIDED TOUR</div><h1>Learn GraphPatch, step by step</h1><p>PatchBot walks you through the real workflow. Explanation screens use clearly labeled examples; the working screens use your own scan data.</p></div>
      <Link className="button secondary" to="/learn/intro"><Workflow size={16} /> Replay introduction</Link></div>
    <h3 className="lh3">Do it for real</h3>
    <div className="tour-grid">{real.map(([t, to, d, I]) => <Link key={to} to={to} className="tour-card real"><span><I size={22} /></span><b>{t}</b><p>{d}</p><em>Open <ArrowRight size={14} /></em></Link>)}</div>
    <h3 className="lh3">Understand each stage</h3>
    <div className="tour-grid">{learn.map(([id, [t, s]]) => <Link key={id} to={`/tour/${id}`} className="tour-card"><small>{s}</small><b>{t}</b><em>Explain it <ArrowRight size={14} /></em></Link>)}</div></div>
}

export function Tour() {
  const { id } = useParams()
  const t = TOUR[id]
  if (!t) return <Navigate to="/tour" replace />
  const Screen = t[2]
  return <div className="tour"><div className="page-header"><div><div className="eyebrow">GUIDED TOUR · {t[1].toUpperCase()}</div><h1>{t[0]}</h1></div><Link className="button secondary small" to="/tour">All tour screens</Link></div><Screen key={id} /></div>
}
