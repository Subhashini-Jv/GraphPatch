import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ChevronDown, Eye, EyeOff, Github, Layers, Lock, Mail, PlayCircle, Search, Share2, ShieldCheck, Code2, FileText, TriangleAlert, CheckCircle2, Check } from 'lucide-react'
import './welcome.css'

const markSeen = () => { try { localStorage.setItem('gp.onboarded', '1') } catch { /* private mode */ } }

function Brand() {
  return <div className="wl-brand"><span className="wl-logo"><ShieldCheck size={20} /></span><span><b>GraphPatch</b><small>AI Security Workspace</small></span></div>
}

function Leaf({ className = '' }) {
  return <svg className={`wl-leaf ${className}`} viewBox="0 0 220 320" aria-hidden="true">
    <defs><linearGradient id={`g-${className.replace(/\s/g, '')}`} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c2e6d0" stopOpacity=".7" /><stop offset="1" stopColor="#e9f6ee" stopOpacity=".2" /></linearGradient></defs>
    <path d="M220 0 C140 30 70 110 90 190 C105 250 165 290 220 300 Z" fill={`url(#g-${className.replace(/\s/g, '')})`} />
    <path d="M220 40 C170 70 130 130 140 190 C150 240 185 270 220 280 Z" fill="#d6eede" opacity=".5" />
  </svg>
}

function JavaLogo() {
  return <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
    <path d="M17.5 2c2.600 3.200-3.800 4.800-1.200 8.200M13 5c1.800 2.200-2.200 3.400-.4 6" fill="none" stroke="#e11d2e" strokeWidth="1.700" strokeLinecap="round" />
    <path d="M6 14.500h15v6.500c0 2.300-2 4-4.500 4h-6C8 25 6 23.300 6 21z" fill="none" stroke="#e11d2e" strokeWidth="1.800" strokeLinejoin="round" />
    <path d="M21 16h2.200c1.800 0 2.800 1 2.800 2.500S25 21 23.200 21H21" fill="none" stroke="#e11d2e" strokeWidth="1.700" />
    <path d="M4 28c3 1.300 13 1.300 18 0" fill="none" stroke="#2563eb" strokeWidth="1.800" strokeLinecap="round" />
  </svg>
}
function PythonLogo() {
  const snake = 'M23.500 4H18C12 4 12 8 12 8V13H24V15H9C9 15 4 15 4 23C4 31 9 31 9 31H13V26C13 26 13 21 18 21H28C28 21 33 21 33 16V9C33 9 34 4 23.500 4Z'
  return <svg viewBox="0 0 44 44" width="30" height="30" aria-hidden="true">
    <path d={snake} fill="#3776ab" /><circle cx="19" cy="9" r="1.700" fill="#fff" />
    <g transform="rotate(180 22 22)"><path d={snake} fill="#ffd43b" /><circle cx="19" cy="9" r="1.700" fill="#fff" /></g>
  </svg>
}
function JsLogo() {
  return <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="4" fill="#f7df1e" /><text x="27" y="27" textAnchor="end" fontFamily="DM Sans, Arial, sans-serif" fontWeight="800" fontSize="15" fill="#111827">JS</text></svg>
}

const LANGS = [
  ['Java', 'Repair evaluated', 'Detection, AI repair and re-scan check.', <JavaLogo key="j" />],
  ['Python', 'Lightweight scan', 'Detection, explanation and fixes.', <PythonLogo key="p" />],
  ['JavaScript', 'Lightweight scan', 'Detection, explanation and fixes.', <JsLogo key="s" />],
]

export function Welcome() {
  const nav = useNavigate()
  const root = useRef(null)
  // scale the whole layout to the window so both pages stay compact on any screen
  useEffect(() => {
    const fit = () => { if (root.current) root.current.style.zoom = String(Math.max(.62, Math.min(1.25, (window.innerWidth - 32) / 1271))) }
    fit(); window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  const [email, setEmail] = useState(() => { try { return localStorage.getItem('gp.email') || '' } catch { return '' } })
  const [name, setName] = useState(() => { try { return localStorage.getItem('gp.name') || '' } catch { return '' } })
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [forgot, setForgot] = useState(false)
  const to = (id) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  const go = (path) => {
    try {
      const n = name.trim() || email.trim().split('@')[0]
      if (remember && email.trim()) localStorage.setItem('gp.email', email.trim()); else localStorage.removeItem('gp.email')
      if (n) localStorage.setItem('gp.name', n); else localStorage.removeItem('gp.name')
    } catch { /* private mode */ }
    markSeen(); nav(path)
  }
  return <div className="wl" ref={root}>
    <section className="wl-card wl-hero">
      <Leaf className="r1" /><Leaf className="l1" />
      <header className="wl-nav">
        <Brand />
        <nav>
          <button onClick={() => to('wl-features')}>Product <ChevronDown size={14} /></button>
          <button onClick={() => to('wl-features')}>How it works</button>
          <button onClick={() => { markSeen(); nav('/how-it-works') }}>Documentation</button>
        </nav>
        <div className="wl-nav-r"><button className="wl-btn" onClick={() => to('wl-signin')}>Sign in</button><button className="wl-btn solid" onClick={() => to('wl-signin')}>Get Started</button></div>
      </header>

      <div className="wl-hero-grid">
        <div className="wl-copy">
          <span className="wl-pill"><ShieldCheck size={13} /> AI-Powered Code Security</span>
          <h1>Find vulnerabilities.<br />Understand the risk.<br /><em>Fix with confidence.</em></h1>
          <p>GraphPatch scans source code, traces attack paths, explains security issues and assists with AI-powered remediation.</p>
          <div className="wl-cta">
            <button className="wl-btn solid big" onClick={() => to('wl-signin')}>Get Started <ArrowRight size={16} /></button>
            <button className="wl-link-btn" onClick={() => { markSeen(); nav('/how-it-works') }}><PlayCircle size={22} /> Explore how it works</button>
          </div>
          <span className="wl-illus">The cards on the right are an illustrative example, not a real scan result</span>
        </div>

        <div className="wl-art" aria-hidden="true">
          <div className="wl-win">
            <div className="wl-dots"><i /><i /><i /></div>
            <div className="wl-file">FileExtractor.java</div><div className="wl-gut" />
            <pre>
              <div><s>82</s></div>
              <div><s>83</s>String name = entry.getName();</div>
              <div className="bad"><s>84</s>File output = new File(uploadDir, name);<TriangleAlert size={14} /></div>
              <div><s>85</s>output.createNewFile();</div>
            </pre>
          </div>
          <div className="wl-path">
            <b>Attack Path</b>
            <div className="wl-nodes">
              <span><i><Code2 size={18} /></i>Source<small>(user input)</small></span><u />
              <span className="red"><i><TriangleAlert size={18} /></i>File Path<small>(CWE-22)</small></span><u />
              <span><i><FileText size={18} /></i>Sink<small>(file write)</small></span>
            </div>
          </div>
          <div className="wl-patch">
            <b>AI Generated Patch</b>
            <pre>
              <div><s>+</s>Path safe = uploadDir.toPath()</div>
              <div><s /> .resolve(name).normalize();</div>
              <div><s>+</s>if (!safe.startsWith(uploadDir.toPath())) {'{'}</div>
              <div><s /> throw new SecurityException();</div>
            </pre>
          </div>
          <svg className="wl-arrow" viewBox="0 0 60 30"><path d="M2 4 C14 28 40 28 56 12" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" /><path d="M48 10 L57 11 L54 20" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div className="wl-result">
            <b>Re-scan Result</b>
            <p><CheckCircle2 size={18} /> Fixed (re-scan clean)</p>
            <small><Check size={11} /> Scanner re-run</small>
            <small><Check size={11} /> Path no longer found</small>
            <small><Check size={11} /> Attack path closed</small>
          </div>
        </div>
      </div>

      <div className="wl-feats" id="wl-features">
        {[[Search, 'Detect vulnerabilities', 'Find security issues using taint analysis, CWE catalogues and dependency checks.'],
          [Share2, 'Trace attack paths', 'Analyze source-to-sink flows and understand how an issue can be exploited.'],
          [Code2, 'Repair and validate', 'Generate secure patches with AI agents or built-in rules and check them with a graph re-scan.']].map(([I, t, d]) =>
          <div key={t} className="wl-feat"><span><I size={22} /></span><div><b>{t}</b><p>{d}</p></div></div>)}
      </div>

      <div className="wl-langs">
        <div className="wl-langs-h"><span><Layers size={20} /></span><div><b>Supported languages</b><small>Current analysis and repair scope in GraphPatch.</small></div></div>
        {LANGS.map(([n, t, d, ic]) => <div key={n} className="wl-lang"><span className="wl-lg">{ic}</span><div><div className="wl-lang-t"><b>{n}</b><em>{t}</em></div><p>{d}</p></div></div>)}
      </div>
    </section>

    <section className="wl-card wl-enter" id="wl-signin">
      <Leaf className="l2" /><Leaf className="l3" /><Leaf className="l4" />
      <div className="wl-enter-art">
        <div className="wl-mini-wrap"><i className="wl-ghost" /><i className="wl-ghost2" />
        <div className="wl-mini">
          <div className="wl-mini-bar"><i /><i /><i /></div>
          <div className="wl-mini-body"><Code2 size={26} /><div><span /><span /><span /></div></div>
          <div className="wl-mini-badge"><Share2 size={34} strokeWidth={1.6} /></div>
        </div></div>
        <h2>Secure your code with AI</h2>
        <p>A focused security workspace to scan, analyze and repair vulnerabilities in Java, Python and JavaScript projects.</p>
        <div className="wl-steps"><span><ShieldCheck size={17} />Scan &amp; detect</span><i /><span><Share2 size={17} />Analyze paths</span><i /><span><Code2 size={17} />Fix &amp; validate</span></div>
      </div>
      <div className="wl-enter-form">
        <Brand />
        <h2>Welcome back</h2>
        <p className="wl-sub">Sign in to continue to your security workspace.</p>
        <form className="wl-form" onSubmit={(e) => { e.preventDefault(); go('/') }}>
          <label htmlFor="gp-email">Email address</label>
          <div className="wl-input"><Mail size={16} /><input id="gp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" autoComplete="email" /></div>
          <label htmlFor="gp-pw">Password</label>
          <div className="wl-input"><Lock size={16} /><input id="gp-pw" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Enter your password" autoComplete="off" />
            <button type="button" className="wl-eye" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <Eye size={16} /> : <EyeOff size={16} />}</button></div>
          <div className="wl-row"><label className="wl-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me</label>
            <button type="button" className="wl-forgot" onClick={() => setForgot(!forgot)}>Forgot password?</button></div>
          <p className="wl-local">{forgot ? 'There is no password to reset: GraphPatch runs on your machine and has no accounts. Leave the fields empty and press Sign in.' : 'No account is needed. Email and password are optional, the password is never saved, and your code stays on this machine unless you add a Gemini key.'}</p>
          <button type="submit" className="wl-btn solid wide">Sign in</button>
        </form>
        <div className="wl-or"><span>or</span></div>
        <button className="wl-btn ghost wide" onClick={() => go('/scanner')}><Github size={17} /> Scan a GitHub repository</button>
        <button className="wl-link" onClick={() => go('/')}>Open local workspace</button>
      </div>
    </section>
  </div>
}

export function Entry() { return null }
