import { Activity, FlaskRound, Play, Split, Lightbulb, BarChart3, Boxes, ClipboardCheck, FileText, FlaskConical, GitBranch, GitCompare, Grid3x3, Layers, Receipt, ScrollText, ShieldCheck, Timer, Users } from 'lucide-react'

// Report modules. Each one is its own page under /reports/<id> and shows only real data from the backend
// (scans, repair runs, benchmark runs) or, where labeled, results published in the paper.
export const MODULES = [
  { id: 'paths', n: 1, label: 'Attack paths', title: 'Attack Path Intelligence', icon: GitBranch, blurb: 'Source-to-sink paths, depth and evidence.' },
  { id: 'heatmap', n: 2, label: 'Risk heatmap', title: 'Vulnerability Risk Heatmap', icon: Grid3x3, blurb: 'Where risk concentrates, by file and method.' },
  { id: 'agents', n: 3, label: 'Agent performance', title: 'Multi-Agent Performance', icon: Users, blurb: 'Planner, Coder and Critic activity of a repair.' },
  { id: 'patches', n: 4, label: 'Patch intelligence', title: 'Patch Intelligence', icon: FileText, blurb: 'Before/after code, history, rejection reasons.' },
  { id: 'gates', n: 5, label: 'Gate analytics', title: 'Validation Gate Analytics', icon: ShieldCheck, blurb: 'Gate results per iteration and benchmark run.' },
  { id: 'forensics', n: 6, label: 'Execution forensics', title: 'Execution Forensics', icon: ScrollText, blurb: 'Timestamped event timeline of a run.' },
  { id: 'benchmark', n: 7, label: 'Benchmarking', title: 'Comparative Benchmarking', icon: BarChart3, blurb: 'GraphPatch against the baselines.' },
  { id: 'oracles', n: 8, label: 'Held-out oracles', title: 'Held-Out Oracle Evaluation', icon: FlaskConical, blurb: 'Graph-versus-fix, PoV tests, verdicts.' },
  { id: 'impact', n: 9, label: 'Repository impact', title: 'Repository Impact Analysis', icon: Layers, blurb: 'Files, classes and methods a patch touches.' },
  { id: 'resources', n: 10, label: 'AI resources', title: 'AI Resource Analytics', icon: Timer, blurb: 'Tokens, calls and time of a repair.' },
  { id: 'audit', n: 11, label: 'Audit & evidence', title: 'Audit and Evidence Center', icon: ClipboardCheck, blurb: 'Run identity, configuration, artifacts, exports.' },
  { id: 'generator', n: 12, label: 'Report generator', title: 'Research Report Generator', icon: Receipt, blurb: 'Assemble a report from your real data.' },
  { id: 'replay', n: 14, label: 'Attack path replay', title: 'Attack Path Replay', icon: Play, blurb: 'Press Play and watch untrusted input travel to the sink.' },
  { id: 'beforeafter', n: 15, label: 'Before / after graph', title: 'Before and After Taint Graph', icon: Split, blurb: 'Which paths the patch removed and which remain.' },
  { id: 'explain', n: 16, label: 'Patch explainability', title: 'AI Patch Explainability', icon: Lightbulb, blurb: 'Why each agent acted, with the evidence.' },
  { id: 'lab', n: 17, label: 'Experiment lab', title: 'Multi-Run Experiment Lab', icon: FlaskRound, blurb: 'Re-run with other settings and compare.' },
  { id: 'compare', n: 13, label: 'Run comparison', title: 'Run Comparison and What-If', icon: GitCompare, blurb: 'Compare runs side by side.' },
]
export const MODULE_ICON = { Activity, Boxes }
