import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import MainLayout from './sg/Layout'
import Dashboard from './sg/Dashboard'
import ScanHub from './sg/ScanHub'
import Analysis from './sg/Analysis'
import FindingDetail from './sg/FindingDetail'
import Repair from './sg/Repair'
import Results from './sg/Results'
import { Dependencies, Sarif, AttackTests, Precommit } from './sg/Tools'
import Assistant from './sg/Assistant'
import TaintGraph from './pages/TaintGraph'
// Monaco is large, so the Patch Review page loads on first visit
const PatchReview = lazy(() => import('./pages/PatchReview'))
import Validation from './pages/Validation'
import { ReportModule, ReportsHub } from './pages/ReportModules'
import Settings from './pages/Settings'
import HowItWorks from './pages/HowItWorks'
import { Tour, TourIndex } from './pages/Learn'
import { Welcome } from './sg/Welcome'

// the workspace opens only after the two entry pages (welcome, then workspace entry)
function RequireEntry({ children }) {
  let seen = true
  try { seen = localStorage.getItem('gp.onboarded') === '1' } catch { /* private mode */ }
  return seen ? children : <Navigate to="/welcome" replace />
}

// first visit: PatchBot welcomes the user; afterwards the dashboard opens directly
function Home() {
  let seen = true
  try { seen = localStorage.getItem('gp.onboarded') === '1' } catch { /* private mode */ }
  return seen ? <CommandCenter /> : <Navigate to="/welcome" replace />
}

export default function App() {
  const { pathname } = useLocation()
  return <Routes>
    <Route path="welcome" element={<Welcome />} />
    <Route path="signin" element={<Navigate to="/welcome" replace />} />
    <Route path="learn" element={<Navigate to="/welcome" replace />} />
    <Route path="learn/:step" element={<Navigate to="/welcome" replace />} />
    <Route element={<RequireEntry><MainLayout /></RequireEntry>}>
      <Route index element={<Dashboard />} />
      <Route path="scanner" element={<ScanHub />} />
      <Route path="analysis" element={<Analysis />} />
      <Route path="analysis/finding" element={<FindingDetail />} />
      <Route path="taint-graph" element={<TaintGraph />} />
      <Route path="repair" element={<Repair />} />
      <Route path="results" element={<Results />} />
      <Route path="patch-review" element={<Suspense fallback={<div className="muted">Loading the editor…</div>}><PatchReview /></Suspense>} />
      <Route path="validation" element={<Validation />} />
      <Route path="reports" element={<ReportsHub />} />
      <Route path="reports/:id" element={<ReportModule />} />
      <Route path="tools/dependencies" element={<Dependencies />} />
      <Route path="tools/sarif" element={<Sarif />} />
      <Route path="tools/attack-tests" element={<AttackTests />} />
      <Route path="tools/precommit" element={<Precommit />} />
      <Route path="how-it-works" element={<HowItWorks />} />
      <Route path="assistant" element={<Assistant />} />
      <Route path="tour" element={<TourIndex />} />
      <Route path="tour/:id" element={<Tour />} />
      <Route path="settings" element={<Settings />} />
      <Route path="agents" element={<Navigate to="/repair" replace />} />
      <Route path="repositories" element={<Navigate to="/scanner" replace />} />
      <Route path="overview" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes>
}
