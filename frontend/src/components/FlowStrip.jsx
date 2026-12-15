// An animated illustration of the idea: untrusted input travels along the data flow, a patch blocks it at the choke point.
// It is an explanation, not scan data, and it is labelled as such.
export default function FlowStrip() {
  const N = [[60, 70, 'SOURCE', '#ef4444'], [220, 40, '', '#51e08d'], [380, 90, '', '#51e08d'], [540, 55, 'GUARD', '#34d399'], [700, 80, '', '#51e08d'], [850, 60, 'SINK', '#8b9490']]
  const d = 'M60 70 L220 40 L380 90 L540 55 L700 80 L850 60'
  return <figure className="flowstrip" aria-label="Illustration: untrusted input flows to a sink until a patch adds a guard">
    <svg viewBox="0 0 910 140" preserveAspectRatio="xMidYMid meet">
      <defs><filter id="fg"><feGaussianBlur stdDeviation="3.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
      <path d={d} className="fs-line" /><path d={d} className="fs-flow" />
      {N.map(([x, y, t, c], i) => <g key={i} transform={`translate(${x} ${y})`}><circle r={t ? 15 : 10} fill={c} filter="url(#fg)" className={`fs-node n${i}`} />{t && <text y={t === 'SINK' || t === 'GUARD' ? 38 : -26} textAnchor="middle">{t}</text>}</g>)}
      <circle r="7" fill="#fff" filter="url(#fg)" className="fs-pulse"><animateMotion dur="6s" repeatCount="indefinite" path={d} keyPoints="0;.62;.62;0" keyTimes="0;.55;1;1" calcMode="linear" /></circle>
      <g transform="translate(540 55)"><g className="fs-block"><circle r="26" fill="none" stroke="#34d399" strokeWidth="3" /><path d="M-9 0 L-2 8 L11 -8" stroke="#34d399" strokeWidth="4" fill="none" strokeLinecap="round" /></g></g>
    </svg>
    <figcaption>Illustration · untrusted input travels the flow; the patch adds a guard and the path is cut.</figcaption>
  </figure>
}
