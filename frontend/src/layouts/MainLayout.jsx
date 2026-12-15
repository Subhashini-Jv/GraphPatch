import Mascot from '../components/Mascot.jsx'
import { tipFor } from '../components/PageGuide.jsx'
import CollageFX from '../components/CollageFX.jsx'
import DotReveal from '../components/DotReveal.jsx'
import GridPlace from '../components/GridPlace.jsx'
import LedSign from '../components/LedSign.jsx'
import MatchOut from '../components/MatchOut.jsx'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Activity, Bell, Bot, ChartNoAxesCombined, ChevronDown, Code2, FolderGit2, GitBranch, LayoutDashboard, Menu, GraduationCap, ScanSearch, Settings, ShieldCheck, ShieldHalf, X } from 'lucide-react'
import { useState } from 'react'
import { useWorkspace } from '../services/workspace'
import { MODULES } from '../pages/reportsData'
import PageGuide from '../components/PageGuide'
import PageMotion from '../components/PageMotion'
import Spotlight from '../components/Spotlight'
import RouteFlash from '../components/RouteFlash'
import Cinema from '../components/Cinema'
import MicroFX from '../components/MicroFX'
import Particles3D from '../components/Particles3D'
import WaveField from '../components/WaveField'

const nav = [
  { label: 'Command Center', to: '/', icon: LayoutDashboard },
  { label: 'Repositories & Scans', to: '/repositories', icon: FolderGit2 },
  { label: 'Security Scans', to: '/scanner', icon: ScanSearch },
  { label: 'Attack Path Intelligence', to: '/taint-graph', icon: GitBranch },
  { label: 'AI Agent Control Room', to: '/agents', icon: Bot },
  { label: 'Patch Studio', to: '/patch-review', icon: Code2 },
  { label: 'Validation Lab', to: '/validation', icon: ShieldCheck },
  { label: 'Reports & Evidence', to: '/reports', icon: ChartNoAxesCombined },
  { label: 'How it works', to: '/how-it-works', icon: Activity },
  { label: 'Guided Tour', to: '/tour', icon: GraduationCap },
]
const titles = { '/': 'Command Center', '/overview': 'Portfolio analytics', '/repositories': 'Repositories', '/scanner': 'Security Scans', '/taint-graph': 'Taint Graph Explorer', '/agents': 'AI Agent Workspace', '/patch-review': 'Patch Review', '/validation': 'Validation Center', '/reports': 'Reports', '/how-it-works': 'How it works', '/tour': 'Guided Tour', '/settings': 'Settings' }

export default function MainLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { online, status } = useWorkspace()
  const dot = online === true ? 'ok' : online === false ? 'off' : ''
  const conn = online === true ? 'Backend connected' : online === false ? 'Backend offline' : 'Connecting…'
  const sub = online === true ? `${status?.model || 'no model'} · ${status?.key_set ? 'model ready' : 'no API key'}` : online === false ? 'Run: python -m graphpatch_v2.server' : 'Checking the API'
  const location = useLocation()
  const sidebar = <aside className="sidebar"><div className="brand"><div className="brand-mark"><ShieldHalf size={22} /></div><div><b>GraphPatch</b><span>SECURITY WORKSPACE</span></div><button className="mobile-close icon-button" onClick={() => setMobileOpen(false)}><X size={18}/></button></div><div className="workspace-switch"><div className="workspace-avatar">GP</div><div><b>Research workspace</b><span>{online ? 'Local backend' : 'Offline'}</span></div><ChevronDown size={15}/></div><div className="nav-label">WORKSPACE</div><nav>{nav.map(({ label, to, icon: Icon }) => <div key={to}><NavLink to={to} end={to === '/' || to === '/reports'} onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Icon size={17}/><span>{label}</span>{to === '/reports' && <ChevronDown size={14} className={`caret ${location.pathname.startsWith('/reports') ? 'open' : ''}`}/>}</NavLink>{to === '/reports' && location.pathname.startsWith('/reports') && <div className="subnav">{MODULES.map(m => <NavLink key={m.id} to={`/reports/${m.id}`} onClick={() => setMobileOpen(false)} className={({ isActive }) => `sub-link ${isActive ? 'active' : ''}`}><m.icon size={14}/><span>{m.label}</span></NavLink>)}</div>}</div>)}</nav><div className="sidebar-bottom"><NavLink to="/settings" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}><Settings size={17}/><span>Settings</span></NavLink><div className="sidebar-status"><span className={`status-dot ${dot}`}/><div><b>{conn}</b><small>{sub}</small></div></div><div className="profile"><div className="profile-avatar">GP</div><div><b>GraphPatch</b><small>{status?.version || 'Local workspace'}</small></div><ChevronDown size={15}/></div></div></aside>
  return <div className="app-shell">{mobileOpen && <div className="mobile-scrim" onClick={() => setMobileOpen(false)} />}{mobileOpen && <div className="mobile-sidebar">{sidebar}</div>}<div className="desktop-sidebar">{sidebar}</div><main className="main-area"><header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={19}/></button><div className="breadcrumb">Workspace <span>/</span> <b>{titles[location.pathname] || (location.pathname.startsWith('/tour/') ? 'Guided Tour' : location.pathname.startsWith('/reports/') ? (MODULES.find(m => location.pathname.endsWith(m.id))?.title || 'Reports') : 'Overview')}</b></div></div><div className="topbar-tip" aria-live="polite"><Mascot mood="happy" state="idle" size={28} /><span>{tipFor(location.pathname)}</span></div><div className="topbar-right"><span className="environment"><i className={dot}/> {online ? 'Live · local backend' : conn}</span><button className="icon-button" title="Notifications"><Bell size={18}/></button><div className="top-avatar">GP</div></div></header><CollageFX /><MicroFX /><div className="page-content"><motion.div key={location.pathname} className="page-motion" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: 'easeOut' }}><Outlet /></motion.div></div><footer className="footer"><span>GraphPatch <span className="muted">· Graph-verified vulnerability remediation</span></span><span>{online ? `Connected to the GraphPatch API${status?.version ? ` · ${status.version}` : ''}` : 'Backend not reachable'}</span></footer></main></div>
}
