import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useState } from 'react'
import { GraduationCap, LogOut, Activity, BarChart3, Bot, ChevronDown, Code2, FileJson, FlaskConical, GitBranch, GitCommitHorizontal, Info, LayoutDashboard, Library, MessageCircle, ScanSearch, Search, Settings, ShieldCheck, ShieldHalf, Wrench } from 'lucide-react'
import { MODULES } from '../pages/reportsData'
import { useWorkspace } from '../services/workspace'

const MAIN = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
  { label: 'Security Scanner', to: '/scanner', icon: ScanSearch },
  { label: 'Code Analysis', to: '/analysis', icon: Search },
  { label: 'Attack Path Intelligence', to: '/taint-graph', icon: GitBranch },
  { label: 'AI Auto Repair', to: '/repair', icon: Bot, group: [{ label: 'Run a repair', to: '/repair' }, { label: 'Remediation results', to: '/results' }] },
  { label: 'Patch Studio', to: '/patch-review', icon: Code2 },
  { label: 'Validation Center', to: '/validation', icon: ShieldCheck },
  { label: 'Reports & Analytics', to: '/reports', icon: BarChart3, group: 'reports' },
]
const DEV = [
  { label: 'Dependency Checker', to: '/tools/dependencies', icon: Library },
  { label: 'SARIF Export', to: '/tools/sarif', icon: FileJson },
  { label: 'Attack Test Generator', to: '/tools/attack-tests', icon: FlaskConical },
  { label: 'Pre-commit Security', to: '/tools/precommit', icon: GitCommitHorizontal },
  { label: 'How It Works', to: '/how-it-works', icon: Info },
  { label: 'Guided Tour', to: '/tour', icon: GraduationCap },
  { label: 'PatchBot Assistant', to: '/assistant', icon: MessageCircle },
  { label: 'Settings', to: '/settings', icon: Settings },
]
const TITLES = Object.fromEntries([...MAIN, ...DEV].map(i => [i.to, i.label]).concat([['/results', 'Remediation Results'], ['/analysis/finding', 'Finding detail']]))

export default function Layout() {
  let who = ""
  try { who = localStorage.getItem("gp.name") || "" } catch { /* private mode */ }
  const { pathname } = useLocation()
  const { online, status } = useWorkspace()
  const [open, setOpen] = useState({})
  const isOpen = (to) => open[to] ?? (pathname === to || pathname.startsWith(to + '/') || (to === '/repair' && pathname === '/results'))
  const title = TITLES[pathname] || (pathname.startsWith('/reports') ? 'Reports & Analytics' : pathname.startsWith('/tour') ? 'Guided Tour' : 'GraphPatch')
  const item = (i) => <div key={i.to}>
    {i.group ? <button className={`sg-link ${isOpen(i.to) ? 'active' : ''}`} onClick={() => setOpen({ ...open, [i.to]: !isOpen(i.to) })}><i.icon size={18} /><span>{i.label}</span><ChevronDown size={15} className={`caret ${isOpen(i.to) ? 'open' : ''}`} /></button>
      : <NavLink to={i.to} end={i.end} className={({ isActive }) => `sg-link ${isActive ? 'active' : ''}`}><i.icon size={18} /><span>{i.label}</span></NavLink>}
    {i.group && isOpen(i.to) && <div className="sg-sub">{i.group === 'reports'
      ? <><NavLink to="/reports" end>All modules</NavLink>{MODULES.map(m => <NavLink key={m.id} to={`/reports/${m.id}`}>{m.label}</NavLink>)}</>
      : i.group.map(g => <NavLink key={g.to} to={g.to}>{g.label}</NavLink>)}</div>}
  </div>
  return <div className="sg-app">
    <aside className="sg-side">
      <div className="sg-brand"><i><ShieldHalf size={20} /></i><div><b>GraphPatch</b><small>Security workspace</small></div></div>
      <div className="sg-label">MAIN MENU</div>{MAIN.map(item)}
      <div className="sg-label">DEVELOPER TOOLS</div>
      {item({ label: 'Developer tools', to: '/tools', icon: Wrench, group: DEV.slice(0, 4).map(({ label, to }) => ({ label, to })) })}
      {DEV.slice(4).map(item)}
      <div className="sg-sidebot">
        <div className="sg-promo"><b>Try a sample project</b><p>Scan and repair a ready-made vulnerable project in Java, Python or JavaScript.</p><NavLink to="/scanner">Open the scanner</NavLink></div>
        <div className="sg-user"><i>{(who || 'GP').slice(0, 2).toUpperCase()}</i><div><b>{who || 'GraphPatch user'}</b><small>Local workspace</small></div></div>
        <button className="sg-logout" onClick={() => { try { localStorage.clear() } catch { /* private mode */ } window.location.assign('/') }}><LogOut size={16} />Logout</button>
      </div>
    </aside>
    <div className="sg-main">
      <header className="sg-top"><div className="sg-crumb">GraphPatch <span>/</span> <b>{title}</b></div>
        <span className={`sg-chip ${online ? '' : 'off'}`}><i />{online === null ? 'Connecting…' : online ? `Backend connected${status?.key_set ? ' · model ready' : ' · no API key'}` : 'Backend offline'}</span></header>
      <main className="sg-page"><Outlet /></main>
    </div>
  </div>
}
