import { useLocation } from 'react-router-dom'
import Globe3D from './Globe3D'

// A slim animated band under the PatchBot tip on every screen. Each screen gets a motion that matches what it does.
// It is decoration: it shows no numbers and makes no claims. Reduced-motion users get a still version (see styles.css).
const C = ['#35db7a', '#51e08d', '#68e49c', '#bfe8d0']

function Radar() {      // security scan: a sweep over a dot grid
  return <svg viewBox="0 0 900 90" preserveAspectRatio="none">
    {[...Array(44)].map((_, i) => <circle key={i} cx={20 + i * 20} cy={18 + ((i * 37) % 55)} r="2.2" fill={C[i % 3]} className="pm-blink" style={{ animationDelay: `${(i % 11) * .25}s` }} />)}
    <rect className="pm-sweep" x="0" y="0" width="120" height="90" fill="url(#sw)" /><defs><linearGradient id="sw"><stop offset="0" stopColor="#35db7a" stopOpacity="0" /><stop offset="1" stopColor="#35db7a" stopOpacity=".55" /></linearGradient></defs></svg>
}
function Files() {      // repositories: files drift into a project box
  return <svg viewBox="0 0 900 90" preserveAspectRatio="xMidYMid meet">
    <rect x="690" y="18" width="110" height="56" rx="10" fill="none" stroke="#51e08d" strokeWidth="2.5" className="pm-glow" /><text x="745" y="52" textAnchor="middle" className="pm-t">project</text>
    {[0, 1, 2, 3, 4].map(i => <g key={i} className="pm-file" style={{ animationDelay: `${i * .9}s` }}><rect width="26" height="32" rx="5" fill="#183122" stroke={C[i % 4]} strokeWidth="2" /><path d="M5 11h16M5 17h16M5 23h10" stroke={C[i % 4]} strokeWidth="1.8" /></g>)}</svg>
}
function Orbit() {      // agents: Planner, Coder and Critic circle one core
  return <svg viewBox="0 0 900 90"><circle cx="450" cy="45" r="30" fill="none" stroke="#2b8a53" strokeDasharray="3 6" />
    <circle cx="450" cy="45" r="9" fill="#35db7a" className="pm-glow" />
    <g className="pm-spin" style={{ transformOrigin: '450px 45px' }}>{[['P', '#35db7a', 0], ['C', '#51e08d', 120], ['✓', '#68e49c', 240]].map(([l, c, a]) => <g key={l} transform={`rotate(${a} 450 45) translate(450 15)`}><circle r="12" fill="#183122" stroke={c} strokeWidth="2.5" /><text y="4" textAnchor="middle" className="pm-t" style={{ fontSize: 11 }} transform={`rotate(${-a})`}>{l}</text></g>)}</g></svg>
}
function Diff() {       // patch: code lines with an added line sliding in
  return <svg viewBox="0 0 900 90" preserveAspectRatio="xMidYMid meet">{[0, 1, 2, 3, 4].map(i => <rect key={i} x="260" y={10 + i * 15} width={150 + ((i * 53) % 190)} height="7" rx="3.5" fill={i === 2 ? '#7f1d1d' : '#2c4e3a'} className={i === 2 ? 'pm-del' : ''} />)}
    <rect x="260" y="40" width="250" height="7" rx="3.5" fill="#34d399" className="pm-add" /><rect x="250" y="8" width="4" height="74" fill="#35db7a" className="pm-scan" /></svg>
}
function Gates() {      // validation: three gates fill in turn
  return <svg viewBox="0 0 900 90" preserveAspectRatio="xMidYMid meet">{['G1', 'G2', 'G3'].map((g, i) => <g key={g} transform={`translate(${230 + i * 150} 45)`}><circle r="22" fill="#183122" stroke={C[i]} strokeWidth="3" /><text y="5" textAnchor="middle" className="pm-t">{g}</text>
    <path d="M-10 0l7 8 13-15" fill="none" stroke="#34d399" strokeWidth="4" strokeLinecap="round" className="pm-tick" style={{ animationDelay: `${i * 1.1}s` }} transform="translate(0 -26) scale(.8)" /></g>)}
    <path d="M252 45H358M402 45H508" stroke="#2b8a53" strokeWidth="3" strokeDasharray="6 6" className="pm-dash" /></svg>
}
function Bars() {       // reports: a live-looking equaliser of bars
  return <svg viewBox="0 0 900 90" preserveAspectRatio="none">{[...Array(60)].map((_, i) => <rect key={i} x={i * 15 + 4} width="8" rx="3" y="12" height="66" fill={C[i % 4]} className="pm-bar" style={{ animationDelay: `${(i % 12) * .12}s`, animationDuration: `${1.4 + (i % 5) * .25}s` }} />)}</svg>
}
function Rings() {      // overview and fallback: slow concentric rings
  return <svg viewBox="0 0 900 90">{[0, 1, 2, 3].map(i => <ellipse key={i} cx="450" cy="45" rx="30" ry="12" fill="none" stroke={C[i]} strokeWidth="2" className="pm-ring" style={{ animationDelay: `${i * 1.1}s` }} />)}</svg>
}
function Flow() {       // graph and tour: data travelling along a path
  const d = 'M120 60 C 250 10, 330 80, 450 40 S 650 10, 780 50'
  return <svg viewBox="0 0 900 90" preserveAspectRatio="xMidYMid meet"><path d={d} fill="none" stroke="#2b8a53" strokeWidth="3" /><path d={d} fill="none" stroke="#35db7a" strokeWidth="3" strokeDasharray="9 11" className="pm-dash" />
    <circle cx="120" cy="60" r="9" fill="#ef4444" className="pm-glow" /><circle cx="780" cy="50" r="9" fill="#8b9490" className="pm-glow" /><circle r="6" fill="#fff"><animateMotion dur="4s" repeatCount="indefinite" path={d} /></circle></svg>
}

const pick = (p) => p.startsWith('/repositories') ? Files : p.startsWith('/scanner') ? Radar : p.startsWith('/taint-graph') || p.startsWith('/tour') ? Flow : p.startsWith('/agents') ? Orbit
  : p.startsWith('/patch-review') ? Diff : p.startsWith('/validation') ? Gates : p.startsWith('/reports') ? Bars : Rings

export default function PageMotion() {
  const { pathname } = useLocation()
  if (pathname === '/') return null            // the Command Center has its own particle ring
  const V = pick(pathname)
  return <div className="motion-band" key={pathname} aria-hidden="true"><V /><Globe3D /><Globe3D /></div>
}
