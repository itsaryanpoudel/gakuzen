/** Simple line chart of quiz scores (%) over time. No chart library needed. */
export function ProgressChart({ points, label }: { points: { date: string; percent: number }[]; label: string }) {
  const w = 600
  const h = 180
  const pad = { l: 34, r: 10, t: 10, b: 22 }
  const innerW = w - pad.l - pad.r
  const innerH = h - pad.t - pad.b
  const x = (i: number) => pad.l + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW)
  const y = (p: number) => pad.t + innerH - (p / 100) * innerH
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.percent).toFixed(1)}`).join(' ')

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={label}>
      {[0, 50, 100].map((g) => (
        <g key={g}>
          <line x1={pad.l} x2={w - pad.r} y1={y(g)} y2={y(g)} className="stroke-sand" strokeWidth={1} />
          <text x={pad.l - 6} y={y(g) + 4} textAnchor="end" className="fill-ink/50 text-[11px]">
            {g}%
          </text>
        </g>
      ))}
      <path d={path} fill="none" className="stroke-indigo" strokeWidth={2} strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.percent)} r={3.5} className="fill-indigo">
          <title>
            {new Date(p.date).toLocaleDateString()} — {p.percent}%
          </title>
        </circle>
      ))}
    </svg>
  )
}
