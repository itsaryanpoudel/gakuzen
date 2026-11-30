import { LEVEL_HEX, pct, type ProfileExtras } from '@/lib/profile-extras'
import { CountUp } from './count-up'

// Icon and colours per test type (same as the test-type cards).
const TYPE_LOOK = {
  kanji: { icon: '漢', text: 'text-coral', bar: 'bg-coral' },
  vocabulary: { icon: '語', text: 'text-indigo', bar: 'bg-sky' },
  grammar: { icon: '文', text: 'text-mint', bar: 'bg-mint' },
} as const

/** One ring per JLPT level (share of correct answers), plus kanji / vocabulary / grammar accuracy. */
export function JlptRings({
  extras,
  labels,
}: {
  extras: ProfileExtras
  labels: { title: string; sub: string; answered: string; notStarted: string; accuracyBy: string; kanji: string; vocabulary: string; grammar: string }
}) {
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-5" data-testid="jlpt-rings">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-heading text-lg text-ink">🎯 {labels.title}</h2>
        <span className="text-xs text-ink/50">{labels.sub}</span>
      </div>
      <div className="md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-center md:gap-6">
      <ul className="mt-3 grid grid-cols-5 gap-1 text-center">
        {(['N5', 'N4', 'N3', 'N2', 'N1'] as const).map((lv) => {
          const lc = extras.levels[lv]
          const p = pct(lc)
          return (
            <li key={lv} data-testid={`ring-${lv}`}>
              <div className="relative mx-auto h-16 w-16">
                <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90" aria-hidden>
                  <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-sand/60" />
                  {lc?.answered ? (
                    <circle
                      cx="32"
                      cy="32"
                      r={r}
                      fill="none"
                      strokeWidth="7"
                      strokeLinecap="round"
                      stroke={LEVEL_HEX[lv]}
                      strokeDasharray={c}
                      style={{ strokeDashoffset: c * (1 - p / 100), ['--ring-c' as string]: `${c}` }}
                      className="motion-safe:animate-ring-fill"
                    />
                  ) : null}
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-sm font-bold" style={{ color: LEVEL_HEX[lv] }}>
                  {lc?.answered ? <CountUp value={p} suffix="%" /> : '—'}
                </span>
              </div>
              <p className="mt-1 font-heading text-base leading-none text-ink">{lv}</p>
              <p className="mt-0.5 text-[10px] leading-tight text-ink/50">
                {lc?.answered ? labels.answered.replace('{n}', String(lc.answered)) : labels.notStarted}
              </p>
            </li>
          )
        })}
      </ul>
      <div className="mt-4 space-y-2 md:mt-3">
        <p className="text-xs font-semibold text-ink/60">{labels.accuracyBy}</p>
        {(['kanji', 'vocabulary', 'grammar'] as const).map((k) => {
          const p = pct(extras.categories[k])
          const look = TYPE_LOOK[k]
          return (
            <div key={k} className="flex items-center gap-3 text-sm">
              <span className="w-[6.5rem] shrink-0 whitespace-nowrap text-ink/70">
                <span lang="ja" className={look.text} aria-hidden>
                  {look.icon}{' '}
                </span>
                {labels[k]}
              </span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-sand/50">
                <div className={`h-full rounded-full ${look.bar} transition-all duration-700`} style={{ width: `${p}%` }} />
              </div>
              <span className="w-10 text-right text-xs font-semibold tabular-nums text-ink/70" data-testid={`acc-${k}`}>
                {extras.categories[k]?.answered ? `${p}%` : '—'}
              </span>
            </div>
          )
        })}
      </div>
      </div>
    </section>
  )
}
