/** Round progress ring for the growth level (fills up on load). */
export function LevelRing({
  level,
  percent,
  word,
  className = 'h-24 w-24',
  light = false,
}: {
  level: number
  percent: number
  word: string
  className?: string
  /** Indigo on a white card (Home) instead of white on a dark card. */
  light?: boolean
}) {
  const r = 34
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, percent))
  return (
    <div className={`relative shrink-0 ${className}`} role="img" aria-label={`${word} ${level} — ${Math.round(pct)}%`} data-testid="level-ring">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="7" className={light ? 'text-indigo/15' : 'text-white/25'} />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
          className={`${light ? 'text-indigo' : 'text-sun'} motion-safe:animate-ring-fill`}
          strokeDasharray={c}
          style={{ strokeDashoffset: c * (1 - pct / 100), ['--ring-c' as string]: `${c}` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className={`text-[10px] font-semibold uppercase tracking-wide ${light ? 'text-ink/60' : 'text-white/80'}`}>{word}</span>
        <span className={`font-heading text-3xl ${light ? 'text-ink' : 'text-white'}`} data-testid="level-ring-value">
          {level}
        </span>
      </div>
    </div>
  )
}
