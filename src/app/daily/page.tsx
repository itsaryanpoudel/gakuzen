import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import type { DictKey } from '@/lib/i18n'
import { DAILY_THEMES, THEME_EMOJI, THEME_TILE, progressByTheme } from '@/lib/daily/themes'
import { loadDailySettings } from '@/lib/daily/load'

export const dynamic = 'force-dynamic'

/** A small progress ring (0–100). */
function Ring({ pct }: { pct: number }) {
  const r = 15
  const c = 2 * Math.PI * r
  return (
    <svg width={40} height={40} viewBox="0 0 40 40" aria-hidden className="shrink-0">
      <circle cx={20} cy={20} r={r} fill="none" stroke="rgb(255 255 255 / 0.35)" strokeWidth={5} />
      <circle
        cx={20}
        cy={20}
        r={r}
        fill="none"
        stroke="#fff"
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray={`${(c * pct) / 100} ${c}`}
        transform="rotate(-90 20 20)"
      />
    </svg>
  )
}

/** 日常 — daily life in Japan: ten themes, each a lesson (+ a quiz). */
export default async function DailyPage() {
  const { supabase, profile } = await requireStudent()
  const t = getT()
  const isAdmin = profile.role === 'admin'
  const [{ data, error }, settings] = await Promise.all([supabase.rpc('my_daily_progress'), loadDailySettings(supabase)])
  const prog = progressByTheme(data)
  const open = DAILY_THEMES.filter((th) => (prog[th]?.items ?? 0) > 0).length

  if (error) {
    return (
      <section className="mx-auto max-w-md px-4 py-10">
        <p className="rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">{t('err.not_set_up')}</p>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-3xl px-4 pb-16 pt-5" data-testid="daily-home">
      <h1 className="text-center font-heading text-2xl text-ink sm:text-3xl">
        🏯 {t('daily.title')} <span lang="ja" className="text-ink/50">日常</span>
      </h1>
      <p className="mx-auto mt-1 max-w-md text-center text-sm text-ink/60">{t('daily.tagline')}</p>
      <p className="mx-auto mt-3 max-w-md rounded-2xl bg-white px-4 py-2.5 text-center text-xs text-ink/60 shadow-sm ring-1 ring-sand">
        {t('daily.how', { lesson: settings.credits_lesson, quiz: settings.credits_quiz, pass: settings.pass_pct })}
      </p>

      <ul className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-4" data-testid="daily-grid">
        {DAILY_THEMES.map((th, i) => {
          const p = prog[th]
          const live = (p?.items ?? 0) > 0
          const pct = p?.pct ?? 0
          const done = pct >= 100
          const name = t(`daily.theme.${th}` as DictKey)
          const card = (
            <div
              className={`relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-2.5 shadow-sm transition sm:p-4 ${
                live ? `bg-gradient-to-b ${THEME_TILE[th]} text-white active:scale-[0.97]` : 'border-2 border-dashed border-ink/15 bg-white/60 text-ink/40'
              }`}
            >
              <span className={`text-3xl sm:text-4xl ${live ? 'animate-bob' : 'grayscale'}`} style={{ animationDelay: `${i * 0.15}s` }} aria-hidden>
                {THEME_EMOJI[th]}
              </span>
              <p className="mt-2 font-heading text-[13px] leading-tight sm:text-base">{name}</p>
              <div className="mt-2 flex items-center justify-between gap-1">
                {live ? (
                  <>
                    <span className="text-xs font-semibold tabular-nums" data-testid="daily-pct">
                      {done ? '✓ ' : ''}
                      {pct}%
                    </span>
                    <span className="hidden sm:block">
                      <Ring pct={pct} />
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] font-semibold">{t('dash.comingSoon')}</span>
                )}
              </div>
            </div>
          )
          return (
            <li
              key={th}
              className="animate-rise"
              style={{ animationDelay: `${i * 0.05}s` }}
              data-testid={`daily-card-${th}`}
              data-live={live ? '1' : '0'}
            >
              {live || isAdmin ? (
                <Link href={`/daily/${th}`} className="block h-full">
                  {card}
                </Link>
              ) : (
                card
              )}
            </li>
          )
        })}
      </ul>

      {open === 0 && <p className="mt-6 text-center text-sm text-ink/50">{t('daily.nothingYet')}</p>}
      {isAdmin && (
        <p className="mt-6 text-center text-xs text-ink/50">
          <Link href="/admin/daily" className="font-semibold text-indigo underline">
            {t('daily.adminLink')}
          </Link>
        </p>
      )}
    </section>
  )
}
