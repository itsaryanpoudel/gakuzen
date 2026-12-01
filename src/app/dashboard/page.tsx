import { InstallBanner } from '@/components/install-app'
import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { categoryLabel, growthLabel, scopeLabel, signed, timeAgo } from '@/lib/labels'
import { friendlyError } from '@/lib/errors'
import { Celebrations } from '@/components/celebrations'
import { EventRows } from '@/components/events/event-rows'
import { LOCALES } from '@/lib/i18n'
import type { EventRow } from '@/lib/events'
import { Flag } from '@/components/flag'
import { JlptCountdown } from '@/components/quiz/jlpt-countdown'
import { loadExamDates } from '@/lib/jlpt-exams-server'
import { countryName, isCountryCode } from '@/lib/countries'
import type { Growth } from '@/lib/types'

export const dynamic = 'force-dynamic'

interface Summary {
  username: string
  role: string
  spendable_credits: number
  daily_bonus_today: number
  /** Today's bonus if its pop-up hasn't been shown yet (migration 0012). */
  daily_bonus_unseen?: number
  growth: Growth
  completed_quizzes: number
  notebook_count: number
  recent: {
    id: string
    scope: string
    category: string
    correct_count: number
    question_count: number
    credits_change: number
    completed_at: string
  }[]
}

export default async function DashboardPage() {
  const { supabase, user, profile } = await requireStudent()
  const t = getT()
  const lang = getLang()

  // Daily login bonus: awarded at most once per Tokyo calendar day.
  await supabase.rpc('claim_daily_bonus')
  const [{ data, error }, eventsRes, pendingRes, countryRes, exams] = await Promise.all([
    supabase.rpc('my_summary'),
    supabase.rpc('my_events', { p_view: 'current', p_limit: 3 }),
    supabase.rpc('my_pending_confirmations'),
    supabase.from('profiles').select('country_code').eq('id', user.id).maybeSingle<{ country_code: string | null }>(),
    loadExamDates(supabase),
  ])
  const country = countryRes.data?.country_code ?? null
  // Hidden (instead of an error) if the events migration hasn't been run yet.
  const events = eventsRes.error ? null : ((eventsRes.data ?? []) as EventRow[])
  const pending = typeof pendingRes.data === 'number' ? pendingRes.data : 0

  if (error || !data) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-12">
        <p className="text-incorrect">{friendlyError(error)}</p>
      </section>
    )
  }
  const s = data as Summary
  const lifetime = s.growth.lifetime_credits ?? 0

  const levelText = growthLabel(s.growth.level, s.growth.name, t('rules.level'))
  const from = s.growth.current_min ?? 0
  const to = s.growth.next_min ?? null
  const percent = to === null ? 100 : Math.max(2, Math.min(100, ((lifetime - from) / Math.max(1, to - from)) * 100))

  const sections = [
    { key: 'jlpt' as const, emoji: '📘', href: '/jlpt', tint: 'bg-sky/15', available: true },
    { key: 'driving' as const, emoji: '🚗', href: null, tint: 'bg-mint/15', available: false },
    { key: 'daily_life' as const, emoji: '🏯', href: null, tint: 'bg-coral/15', available: false },
  ]

  return (
    <section className="mx-auto max-w-4xl px-4 py-5 sm:px-5 sm:py-10">
      <Celebrations lang={lang} userId={user.id} bonus={s.daily_bonus_unseen ?? 0} level={s.growth.level} levelLabel={levelText} checkBadges />

      {/* "Install Gakuzen on your phone" (only when the phone can install it) */}
      <div className="mb-3 empty:hidden">
        <InstallBanner lang={lang} />
      </div>

      {/* Thin JLPT exam countdown (tap → JLPT page) */}
      <JlptCountdown exams={exams} lang={lang} href="/jlpt" sticky className="-mt-2 mb-1 sm:-mt-4" />

      {/* Welcome card */}
      <div className="motion-safe:animate-rise rounded-3xl bg-gradient-to-br from-grape via-[#9B5CFF] to-coral p-5 text-white shadow-lg sm:p-7">
        <p className="text-sm text-white/85">👋 {t('dash.hello')}</p>
        <div className="mt-1 flex items-center gap-3">
          {country && isCountryCode(country) ? (
            <Flag
              code={country}
              title={countryName(country, lang)}
              className="h-7 w-[2.375rem] shrink-0 rounded-md ring-2 ring-white/70 sm:h-8 sm:w-[2.75rem]"
            />
          ) : null}
          <h1 className="min-w-0 break-all font-heading text-3xl sm:text-4xl" data-testid="dash-username">
            {s.username}
          </h1>
        </div>
        {!country && !countryRes.error && (
          <Link href="/settings#country" className="mt-1 inline-block text-xs text-white/90 underline underline-offset-2">
            + {t('dash.addCountry')}
          </Link>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-semibold">⭐ {levelText}</span>
          {s.daily_bonus_today > 0 && (
            <span className="motion-safe:animate-pop rounded-full bg-sun px-3 py-1 text-sm font-bold text-ink">
              🎁 +{s.daily_bonus_today}
            </span>
          )}
        </div>
        <div
          className="mt-4 h-3 w-full rounded-full bg-white/25"
          role="progressbar"
          aria-valuenow={Math.round(percent)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('dash.growthLevel')}
        >
          <div className="h-3 rounded-full bg-sun transition-all" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-xs text-white/90">
          {s.growth.next_min != null
            ? t('dash.toNext', { n: s.growth.next_min - lifetime, level: s.growth.next_level ? growthLabel(s.growth.next_level, s.growth.next_name ?? '', t('rules.level')) : '' })
            : t('dash.maxLevel')}
        </p>
      </div>

      {/* Stat tiles */}
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[
          { emoji: '📝', value: s.completed_quizzes, label: t('dash.tileQuizzes'), tint: 'bg-sun/20' },
          { emoji: '🪙', value: s.spendable_credits, label: t('dash.tileCredits'), tint: 'bg-mint/15' },
          { emoji: '🔥', value: lifetime, label: t('dash.tileLifetime'), tint: 'bg-sky/15' },
        ].map((tile, i) => (
          <div key={tile.label} className={`motion-safe:animate-rise rounded-2xl ${tile.tint} p-3`} style={{ animationDelay: `${80 + i * 60}ms` }}>
            <p className="text-2xl" aria-hidden>
              {tile.emoji}
            </p>
            <p className="font-heading text-2xl text-ink">{tile.value}</p>
            <p className="text-[11px] text-ink/70">{tile.label}</p>
          </div>
        ))}
      </div>

      {/* Start quiz */}
      <Link
        href="/jlpt"
        className="mt-4 flex items-center justify-between rounded-2xl bg-indigo px-5 py-4 text-white shadow-md transition active:scale-[0.97] hover:bg-indigo/90"
      >
        <span>
          <span className="block text-lg font-bold">{t('dash.startQuiz')} 🚀</span>
          <span className="block text-xs text-white/80">{t('dash.startQuizSub')}</span>
        </span>
        <span className="text-2xl" aria-hidden>
          →
        </span>
      </Link>

      {/* Flashcards */}
      <Link
        href="/flashcards"
        className="mt-3 flex items-center justify-between rounded-2xl bg-white px-5 py-3 shadow-sm ring-1 ring-sand transition active:scale-[0.97] hover:ring-indigo"
        data-testid="dash-flashcards"
      >
        <span>
          <span className="block font-semibold text-ink">🎴 {t('fc.title')}</span>
          <span className="block text-xs text-ink/60">{t('fc.homeSub')}</span>
        </span>
        <span className="text-xl text-indigo" aria-hidden>
          →
        </span>
      </Link>

      {/* Events & announcements: up to 3, the ones waiting for "OK" first */}
      {events && (
        <div className="mt-6" data-testid="dash-events">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex min-w-0 items-center gap-2 font-heading text-lg text-ink">
              <span className="truncate">📣 {t('events.title')}</span>
              {pending > 0 && (
                <span
                  className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-vermillion px-1.5 font-body text-xs font-bold text-white motion-safe:animate-pop"
                  title={t('events.pendingCount', { n: pending })}
                  data-testid="pending-badge"
                >
                  {pending}
                  <span className="sr-only"> {t('events.pendingCount', { n: pending })}</span>
                </span>
              )}
            </h2>
            <Link href="/events" className="shrink-0 text-sm text-indigo hover:underline">
              {t('events.viewAll')}
            </Link>
          </div>
          {events.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-white px-4 py-3 text-sm text-ink/60 shadow-sm ring-1 ring-sand">{t('events.none')}</p>
          ) : (
            <div className="mt-3">
              <EventRows rows={events} t={t} locale={LOCALES[lang]} />
            </div>
          )}
        </div>
      )}

      {/* Learning sections */}
      <h2 className="mt-8 font-heading text-lg text-ink">{t('dash.sections')}</h2>
      <ul className="mt-3 grid grid-cols-3 gap-3">
        {sections.map((sec) => {
          const inner = (
            <>
              <p className="text-3xl" aria-hidden>
                {sec.emoji}
              </p>
              <p className="mt-1 text-sm font-semibold leading-tight text-ink">{t(`section.${sec.key}`)}</p>
              <p className="mt-1 hidden text-xs text-ink/60 sm:block">{t(`section.${sec.key}.desc`)}</p>
              <p className={`mt-2 text-[11px] font-semibold ${sec.available ? 'text-indigo' : 'text-ink/40'}`}>
                {sec.available ? `${t('dash.play')} →` : t('dash.comingSoon')}
              </p>
            </>
          )
          return (
            <li key={sec.key}>
              {sec.available && sec.href ? (
                <Link href={sec.href} className={`block h-full rounded-2xl ${sec.tint} p-3 text-center transition active:scale-[0.97] sm:p-5`}>
                  {inner}
                </Link>
              ) : (
                <div className={`h-full rounded-2xl ${sec.tint} p-3 text-center opacity-60 sm:p-5`}>{inner}</div>
              )}
            </li>
          )
        })}
      </ul>

      <div className="mt-8 flex items-baseline justify-between">
        <h2 className="font-heading text-lg text-ink">{t('dash.recent')}</h2>
        <Link href="/history" className="text-sm text-indigo hover:underline">
          {t('dash.viewAll')}
        </Link>
      </div>
      {s.recent.length === 0 ? (
        <p className="mt-4 text-sm text-ink/60">{t('dash.noRecent')}</p>
      ) : (
        <ul className="mt-3 divide-y divide-sand/60 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-sand">
          {s.recent.map((r) => (
            <li key={r.id}>
              <Link href={`/history/${r.id}`} className="flex items-center justify-between px-4 py-3 transition hover:bg-paper active:bg-paper">
                <span className="text-sm text-ink">
                  {scopeLabel(r.scope, t)} <span className="text-ink/50">· {categoryLabel(r.category, t)}</span>
                </span>
                <span className="text-right text-sm">
                  <span className="font-medium text-ink">
                    {r.correct_count}/{r.question_count}
                  </span>
                  <span className="ml-3 text-xs text-ink/50">{signed(r.credits_change)}</span>
                  <span className="ml-3 hidden text-xs text-ink/40 sm:inline">{timeAgo(r.completed_at, lang)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <nav className="mt-10 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
        {[
          { href: '/notebook', label: `${t('nav.notebook')} (${s.notebook_count})` },
          { href: `/u/${profile.username}`, label: t('nav.profile') },
          ...(profile.role === 'teacher' || profile.role === 'admin' ? [{ href: '/community', label: t('nav.community') }] : []),
          { href: '/referrals', label: t('nav.referrals') },
          { href: '/history', label: t('nav.history') },
          { href: '/rules', label: t('nav.rules') },
          { href: '/settings', label: t('nav.settings') },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="rounded-2xl bg-white shadow-sm ring-1 ring-sand px-4 py-3 text-center text-ink/80 hover:ring-indigo hover:text-ink"
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </section>
  )
}
