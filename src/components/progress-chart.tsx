/** Smooth line chart of quiz scores (%) over time, with a soft coloured area. No chart library. */
export function ProgressChart({ points, label }: { points: { date: string; percent: number }[]; label: string }) {
  const w = 600
  const h = 180
  const pad = { l: 34, r: 10, t: 10, b: 22 }
  const innerW = w - pad.l - pad.r
  const innerH = h - pad.t - pad.b
  const x = (i: number) => pad.l + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW)
  const y = (p: number) => pad.t + innerH - (p / 100) * innerH
  const pts = points.map((p, i) => [x(i), y(p.percent)] as const)
  // Catmull-Rom → Bézier for a smooth curve through every point.
  let line = pts.length ? `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}` : ''
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    line += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
  }
  const area = pts.length > 1 ? `${line} L${pts[pts.length - 1][0].toFixed(1)},${y(0)} L${pts[0][0].toFixed(1)},${y(0)} Z` : ''

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={label}>
      <defs>
        <linearGradient id="progress-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#7048E8" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#3B9EFF" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="progress-line" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#2F5BD3" />
          <stop offset="100%" stopColor="#7048E8" />
        </linearGradient>
      </defs>
      {[0, 50, 100].map((g) => (
        <g key={g}>
          <line x1={pad.l} x2={w - pad.r} y1={y(g)} y2={y(g)} className="stroke-sand" strokeWidth={1} strokeDasharray={g === 0 ? undefined : '4 4'} />
          <text x={pad.l - 6} y={y(g) + 4} textAnchor="end" className="fill-ink/50 text-[11px]">
            {g}%
          </text>
        </g>
      ))}
      {area && <path d={area} fill="url(#progress-area)" />}
      <path d={line} fill="none" stroke="url(#progress-line)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.percent)} r={i === points.length - 1 ? 5 : 3.5} className={i === points.length - 1 ? 'fill-grape' : 'fill-indigo'} stroke="white" strokeWidth={1.5}>
          <title>{`${new Date(p.date).toISOString().slice(0, 10)} — ${p.percent}%`}</title>
        </circle>
      ))}
    </svg>
  )
}
