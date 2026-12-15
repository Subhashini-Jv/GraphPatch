import { CWE_LABEL } from '../services/api'

export const sevOf = (f) => (f?.risk?.level || 'low')
export const SEV_COLOR = { critical: '#d94848', high: '#f4772e', medium: '#f6c33b', low: '#4cd87a' }
export const SEV_TAG = { critical: 'r', high: 'o', medium: 'y', low: 'g' }
export const cap = (s) => (s || '').charAt(0).toUpperCase() + (s || '').slice(1)

export function Head({ title, desc, action }) {
  return <div className="sg-h"><div><h1>{title}</h1>{desc && <p>{desc}</p>}</div>{action && <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{action}</div>}</div>
}
export function Card({ title, sub, action, children, className = '' }) {
  return <section className={`sg-card ${className}`}>{(title || action) && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}><div>{title && <h3>{title}</h3>}{sub && <div className="sub">{sub}</div>}</div>{action}</div>}{children}</section>
}
export const Tag = ({ tone = 'n', children }) => <span className={`tag ${tone}`}>{children}</span>
export const Empty = ({ title, children }) => <div className="sg-empty"><b>{title}</b>{children}</div>

// semicircle gauge: red -> yellow -> green. `value` is 0..100 or null (no data, nothing is drawn as a score)
export function Gauge({ value, label, sub }) {
  const has = typeof value === 'number'
  const v = has ? Math.max(0, Math.min(100, value)) : 0
  const R = 80, C = Math.PI * R
  const ang = Math.PI * (1 - v / 100)
  const nx = 100 + (R - 18) * Math.cos(ang), ny = 100 - (R - 18) * Math.sin(ang)
  return <div style={{ textAlign: 'center' }}>
    <svg viewBox="0 0 200 118" width="100%" style={{ maxWidth: 260 }} role="img" aria-label={has ? `${label} ${Math.round(v)} percent` : `${label}: no data`}>
      <defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stopColor="#86efac" /><stop offset="1" stopColor="#15803d" /></linearGradient></defs>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#eef1ef" strokeWidth="16" strokeLinecap="round" />
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="url(#gg)" strokeWidth="16" strokeLinecap="round" strokeDasharray={`${C * v / 100} ${C}`} opacity={has ? 1 : 0.25} />
      {has && <circle cx={nx} cy={ny} r="5" fill="#111827" />}
    </svg>
    <div style={{ font: '800 30px Manrope,sans-serif', marginTop: -34 }}>{has ? `${Math.round(v)}%` : '—'}</div>
    <div style={{ fontSize: 13, color: '#6b7280' }}>{label}</div>{sub && <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>{sub}</div>}
  </div>
}

export function Spark({ data = [], color = '#16a34a' }) {
  if (data.length < 2) return <svg width="100%" height="34" viewBox="0 0 100 34" aria-hidden><line x1="0" y1="28" x2="100" y2="28" stroke="#e4e9e6" strokeWidth="2" /></svg>
  const max = Math.max(...data, 1), min = Math.min(...data, 0)
  const pts = data.map((d, i) => `${(i / (data.length - 1)) * 100},${30 - ((d - min) / (max - min || 1)) * 26}`).join(' ')
  return <svg width="100%" height="34" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden><polyline points={pts} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>
}

export const ADVICE = {
  'CWE-022': 'Resolve the path against a fixed base directory, normalise it, and refuse it if it leaves that directory. For a bare file name, keep only the final path component (basename).',
  'CWE-078': 'Do not build a shell command from input. Pass arguments as a list without a shell, or quote every untrusted part (shlex.quote in Python, a shell-escape helper in Node.js).',
  'CWE-079': 'Escape untrusted text for the place it is written (HTML-escape it before it goes into a page), or use a template engine that escapes by default.',
  'CWE-328': 'Do not use MD5 or SHA-1 for security. Use SHA-256 or better, and a password hashing function (bcrypt, scrypt or Argon2) for passwords.',
  'CWE-338': 'Use a cryptographically secure generator for tokens, codes and keys (secrets in Python, crypto.randomBytes in Node.js, SecureRandom in Java).',
  'CWE-295': 'Keep certificate and hostname verification on. If you need a private certificate authority, trust that authority instead of turning the checks off.',
  'CWE-798': 'Do not keep secrets in code. Read them from environment variables or a secret manager, and rotate any secret that was ever committed.',
  'CWE-601': 'Redirect only to relative paths on your own site or to hosts on an allow-list, never to a URL taken from the request.',
  'CWE-089': 'Never build SQL by joining text. Send the query with placeholders (?, %s or $1) and pass the values separately (a PreparedStatement in Java, a parameter tuple in Python, a values array in Node.js). Table and column names cannot be parameters: check them against an allow-list.',
  'CWE-094': 'Never evaluate input as code. Parse it as data instead (ast.literal_eval or json.loads in Python, JSON.parse in JavaScript, yaml.safe_load for YAML).',
}
export const causeOf = (f) => `Untrusted data reaches \`${f.sink}\` (${CWE_LABEL[f.cwe] || f.cwe}) without a guard or sanitizer that the scanner recognises.`

// result statuses of one finding after a repair
export const STATUS = {
  fixed_rescan: { label: 'Fixed (re-scan clean)', tone: 'g', note: 'The patched code no longer has this path. The web app does not build or run tests, so this is not "Verified".' },
  patch_unvalidated: { label: 'Patch generated but not validated', tone: 'y', note: 'A patch exists but was not checked.' },
  still_vulnerable: { label: 'Still vulnerable', tone: 'r', note: 'The re-scan still finds this path.' },
  failed: { label: 'Validation failed', tone: 'o', note: 'The patch did not apply or the file no longer parses.' },
  unsupported: { label: 'Not supported or unable to analyse', tone: 'n', note: 'No rule or analysis for this finding.' },
}
// per-finding status for any repair result (rule fix stores it; for the agent engine it is derived)
export function perFinding(scan, fix) {
  if (!scan || !fix) return []
  if (fix.per_finding) return fix.per_finding
  const selected = fix.paths_before || 0
  return scan.findings.map((f, i) => {
    if (i >= selected) return { key: f.key, file: f.file, line: f.line, cwe: f.cwe, status: 'unsupported' }
    const t = fix.tries?.[fix.tries.length - 1]
    const st = fix.status === 'closed' ? 'fixed_rescan' : t && ['apply', 'syntax'].includes(t.stage) ? 'failed' : 'still_vulnerable'
    return { key: f.key, file: f.file, line: f.line, cwe: f.cwe, status: st }
  })
}
