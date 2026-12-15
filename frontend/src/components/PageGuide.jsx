import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Volume2, X } from 'lucide-react'
import Kinetic from './Kinetic'
import Mascot from './Mascot'
import { MODULES } from '../pages/reportsData'
import { speak, useVoice } from '../services/voice'
import { useWorkspace } from '../services/workspace'
import { useMood } from '../services/mood'

const TIPS = {
  '/': 'Welcome to the Command Center. The six stages light up only as your scan and repair really progress.',
  '/repositories': 'Connect a project and I will scan it. Every taint path comes from the real analysis.',
  '/scanner': 'These are the taint paths found in your code, ranked by an explainable risk score.',
  '/taint-graph': 'Every dot is a place in your code and every line is a flow. Follow data from a source to a sink.',
  '/agents': 'Run the rule fix, or let the Planner, Coder and Critic repair the code. I only explain; they do the work.',
  '/patch-review': 'Review exactly what changed. The diff is the real patch, nothing is hidden.',
  '/validation': 'A patch must pass the checks, and the held-out oracles decide the final verdict.',
  '/reports': 'Pick a report. Each page uses real scan, repair and benchmark data.',
  '/overview': 'Portfolio analytics across every project you have scanned.',
  '/settings': 'Model, benchmark and my audio settings live here.',
  '/tour': 'A guided tour of the real pages. I will explain each step.',
}
export const tipFor = (p) => TIPS[p] || (p.startsWith('/reports/') ? `${MODULES.find(m => p.endsWith(m.id))?.blurb || ''} Real data only.` : p.startsWith('/tour/') ? 'Follow along, and revisit any step.' : '')

// PatchBot on every page: a short, page-specific explanation. Dismissible, and it can read the line aloud.
export default function PageGuide() {
  const { pathname } = useLocation()
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('gp.guide') === '0' } catch { return false } })
  const v = useVoice(), { job, online } = useWorkspace()
  const { mood, talking } = useMood(online === false)
  const tip = tipFor(pathname)
  if (!tip) return null
  if (hidden) return <button className="guide-show" onClick={() => { setHidden(false); try { localStorage.setItem('gp.guide', '1') } catch { /* private mode */ } }}>PatchBot tips</button>
  const state = v.speaking ? 'talking' : job?.status === 'running' ? 'thinking' : 'idle'
  return <div className="page-guide" key={pathname}>
    <Mascot mood={mood} talking={talking} state={state} size={88} />
    <div className="pg-text"><small>PATCHBOT</small><p><Kinetic text={tip} step={0.03} /></p></div>
    <button title="Read aloud" onClick={() => speak(tip)}><Volume2 size={15} /></button>
    <button title="Hide tips" onClick={() => { setHidden(true); try { localStorage.setItem('gp.guide', '0') } catch { /* private mode */ } }}><X size={15} /></button>
  </div>
}
