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
import { RedeemCoupon } from '@/components/redeem-coupon'
import { DictQuickSearch } from '@/components/dictionary/dict-quick-search'
import { DICT_LABEL_KEYS, type DictLabels } from '@/lib/dict/labels'
import { loadExamDates } from '@/lib/jlpt-exams-server'
import { countryName, isCountryCode } from '@/lib/countries'
import type { Growth } from '@/lib/types'
import type { DictKey } from '@/lib/i18n'
import { RoleChip } from '@/components/dashboard/role-chip'
import { HomeBadges } from '@/components/home-badges'
import { HomeHero } from '@/components/home-hero'
import { CountUp } from '@/components/dashboard/count-up'
import { FishingTile } from '@/components/dashboard/fishing-tile'
import { isPassed, nextLesson, passedCount, zeroProgressFrom } from '@/lib/zero/progress'
import { DAILY_THEMES, progressByTheme } from '@/lib/daily/themes'
import type { FishingSchedule } from '@/lib/fishing'
import { badgeExtrasFrom, badgeStatsFrom, badgeTextKeys, computeBadges } from '@/lib/badges'
import { EMPTY_EXTRAS, type Activity, type ProfileExtras } from '@/lib/profile-extras'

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
  const { supabase, user, profile, viewAs } = await requireStudent()
  const t = getT()
  const lang = getLang()

  // Everything below runs at the same time (one wait instead of several).
  // Only the summary waits for the daily login bonus (awarded at most once
  // per Tokyo calendar day), so today's +5 is already in the numbers.
  const bonus = supabase.rpc('claim_daily_bonus').then(
    () => null,
    () => null,
  )
  const afterBonus = <T,>(run: () => PromiseLike<T>) => bonus.then(run)
  const builtInRole = ['student', 'teacher', 'admin'].includes(profile.role)
  const [{ data, error }, , eventsRes, pendingRes, countryRes, exams, pubRes, activityRes, extrasRes, wonRes, roleRes, welcomeRes, moreRes, fcRes, fishRes, friendsRes, zeroRes, dailyRes] = await Promise.all([
    afterBonus(() => supabase.rpc('my_summary')),
    // aquarium auto-feeder (migration 0040): once a Japan day; does nothing without one.
    // Nothing on this page depends on it.
    supabase.rpc('aquarium_auto_feed'),
    supabase.rpc('my_events', { p_view: 'current', p_limit: 3 }),
    supabase.rpc('my_pending_confirmations'),
    supabase.from('profiles').select('country_code').eq('id', user.id).maybeSingle<{ country_code: string | null }>(),
    loadExamDates(supabase),
    // Won badges as small icons on the card (worked out like My Page)
    afterBonus(() => supabase.rpc('get_public_profile', { p_username: profile.username })),
    supabase.rpc('get_profile_activity', { p_username: profile.username }),
    supabase.rpc('get_profile_extras', { p_username: profile.username }),
    supabase.rpc('my_badges'), // dates won (migration 0018); without it the badges keep their usual order
    builtInRole
      ? Promise.resolve({ data: null })
      : supabase.from('roles').select('name').eq('key', profile.role).maybeSingle<{ name: string }>(),
    // Admin → Welcome Animation (migration 0029); before it is run: on, 4 seconds
    supabase.from('platform_settings').select('welcome_enabled, welcome_seconds').maybeSingle<{ welcome_enabled: boolean; welcome_seconds: number }>(),
    afterBonus(() => supabase.rpc('get_badge_extras', { p_username: profile.username })), // migration 0031; zeros without it
    supabase.rpc('my_flashcard_summary'), // due / missed cards for the Flashcards book (0013)
    supabase.rpc('fishing_schedule'), // open days countdown on the Fishing tile (0036); hidden without it
    supabase.rpc('my_friends'), // friends list, online first (0019)
    supabase.rpc('my_zero_progress'), // Japanese Zero Course card (0055); hidden without it
    supabase.rpc('my_daily_progress'), // Daily life card: themes done (0058); plain text without it
  ])
  // Zero Course: big card on top for people who chose "new to Japanese" (or are part-way through),
  // a small one under the tiles for everyone else.
  const zero = zeroRes.error || !zeroRes.data ? null : zeroProgressFrom(zeroRes.data)
  const zeroNext = zero ? nextLesson(zero) : null
  const zeroPassed = zero ? passedCount(zero) : 0
  const zeroBig = Boolean(zero?.enabled && zeroNext !== null && (zero.startPath === 'zero' || zeroPassed > 0))
  // Daily life (日常): themes whose lesson is read, out of the themes that are open
  const dailyProg = dailyRes.error ? null : progressByTheme(dailyRes.data)
  const dailyOpen = dailyProg ? DAILY_THEMES.filter((th) => (dailyProg[th]?.items ?? 0) > 0) : []
  const dailyDone = dailyProg ? dailyOpen.filter((th) => dailyProg[th]?.lesson_done).length : 0
  // Zero Course + Daily life side by side, half each (owner, Dec 22 2026). The row sits on top
  // for people who chose "new to Japanese" (or are part-way through), under the tiles otherwise.
  const zeroDailyRow = (big: boolean, delay: number) => (
    <div className="grid grid-cols-2 gap-2.5" data-testid="dash-zero-daily">
      {zero?.enabled && (
        <Link
          href={zeroNext ? `/zero/lesson/${zeroNext}` : zero && isPassed(zero, 50) ? '/zero/certificate' : '/zero'}
          className={`gzd-rise flex min-w-0 items-center gap-2 rounded-2xl px-2.5 py-2 transition active:scale-[0.96] ${
            big ? 'bg-[#F3F0FF] shadow-sm shadow-[#7048E8]/15 ring-2 ring-[#B197FC]' : card
          }`}
          style={{ animationDelay: `${delay}ms` }}
          data-testid="dash-zero"
        >
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base ${big ? 'bg-white' : 'bg-[#E9FAC8]'}`} aria-hidden>
            🌱
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[13px] font-bold text-[#5F3DC4]">{t('zero.title')}</span>
            <span className="block truncate text-[11px] text-[#7048E8]/90">
            {zeroPassed === 0 ? t('zero.tileNew') : zeroNext ? t('zero.tileNext', { n: zeroNext, done: zeroPassed }) : zero && isPassed(zero, 50) ? t('zero.tileGrad') : t('zero.tileDone')}
            </span>
          </span>
        </Link>
      )}
      <Link
        href="/daily"
        className={`gzd-rise flex min-w-0 items-center gap-2 rounded-2xl px-2.5 py-2 transition active:scale-[0.96] ${
          big ? 'bg-[#FFF5F5] shadow-sm shadow-[#E03131]/10 ring-2 ring-[#FFA8A8]' : card
        } ${zero?.enabled ? '' : 'col-span-2'}`}
        style={{ animationDelay: `${delay + 40}ms` }}
        data-testid="dash-daily"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#FFA8A8] to-[#C92A2A] text-base" aria-hidden>
          🏯
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[13px] font-bold text-[#C92A2A]">
            {t('daily.title')} <span lang="ja" className="font-normal text-[#C92A2A]/60">日常</span>
          </span>
          <span className="block truncate text-[11px] text-[#C92A2A]/80" data-testid="dash-daily-sub">
            {dailyOpen.length > 0 ? t('dash.dailySub', { done: dailyDone, total: dailyOpen.length }) : t('dash.dailySubNew')}
          </span>
        </span>
      </Link>
    </div>
  )
  const welcomeOn = welcomeRes.data?.welcome_enabled !== false
  const welcomeSeconds = welcomeRes.data?.welcome_seconds ?? 4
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

  // Badges won, newest first (badges not dated yet are brand new, so they come first).
  const wonAt = new Map(
    ((wonRes.data ?? []) as { badge_id: string; earned_at: string }[]).map((r) => [r.badge_id, Date.parse(r.earned_at)])
  )
  const activity = activityRes.data as Activity | null
  const allBadges = pubRes.data
    ? computeBadges(
        badgeStatsFrom(pubRes.data, activity?.best_streak ?? 0, (extrasRes.data ?? EMPTY_EXTRAS) as ProfileExtras, badgeExtrasFrom(moreRes.data))
      )
    : []
  const won = pubRes.data
    ? allBadges
        .map((b, i) => ({ b, i, at: wonAt.get(b.id) ?? Infinity }))
        .filter((x) => x.b.earned)
        .sort((x, y) => y.at - x.at || x.i - y.i)
        .map((x) => x.b)
    : []
  const wonTitles = won.map((b) => {
    const k = badgeTextKeys(b)
    return t(k.title as DictKey, k.values)
  })
  const lifetime = s.growth.lifetime_credits ?? 0
  const locale = LOCALES[lang]

  const levelText = growthLabel(s.growth.level, s.growth.name, t('rules.level'))
  const from = s.growth.current_min ?? 0
  const to = s.growth.next_min ?? null
  const percent = to === null ? 100 : Math.max(2, Math.min(100, ((lifetime - from) / Math.max(1, to - from)) * 100))

  // Flashcards book: cards due + cards answered wrong in a quiz since (0013)
  const decks = ((fcRes.data as { decks?: { due: number; missed: number }[] } | null)?.decks ?? []) as { due: number; missed: number }[]
  const fcDue = decks.reduce((n, d) => n + (d.due ?? 0), 0)
  const fcMissed = decks.reduce((n, d) => n + (d.missed ?? 0), 0)
  const streak = activity?.current_streak ?? 0

  const fishing = fishRes.error ? null : (fishRes.data as FishingSchedule | null)

  // Friends: online (last 5 minutes) first, then the most recently active
  type Friend = { username: string; level: number; last_active: string | null }
  const now = Date.now()
  const friends = friendsRes.error
    ? null
    : (((friendsRes.data as { friends?: Friend[] } | null)?.friends ?? []) as Friend[])
        .map((f) => ({ ...f, online: !!f.last_active && now - Date.parse(f.last_active) < 5 * 60 * 1000 }))
        .sort((a, b) => Number(b.online) - Number(a.online) || (Date.parse(b.last_active ?? '') || 0) - (Date.parse(a.last_active ?? '') || 0))
  const online = friends?.filter((f) => f.online).length ?? 0
  const tints = ['bg-[#D6336C]', 'bg-[#0B7285]', 'bg-[#7048E8]', 'bg-[#E8590C]', 'bg-[#2F9E44]']

  const isStaff = profile.role === 'teacher' || profile.role === 'admin'
  const card = 'rounded-2xl bg-white shadow-sm ring-1 ring-sand'

  return (
    <section className="mx-auto max-w-xl space-y-2.5 px-4 py-3 sm:py-8 lg:max-w-6xl lg:px-6">
      <Celebrations lang={lang} userId={user.id} bonus={s.daily_bonus_unseen ?? 0} level={s.growth.level} levelLabel={levelText} checkBadges checkGifts welcome={welcomeOn} welcomeSeconds={welcomeSeconds} />

      {/* "Install Gakuzen on your phone" (only when the phone can install it) */}
      <div className="empty:hidden">
        <InstallBanner lang={lang} />
      </div>

      {/* Thin JLPT exam countdown (tap → JLPT page), and under it the slim
          dictionary search bar (tap → search popup). Both stay in view. */}
      <JlptCountdown
        exams={exams}
        lang={lang}
        href="/jlpt"
        sticky
        className="-mt-1"
        below={<DictQuickSearch lang={lang} labels={Object.fromEntries(DICT_LABEL_KEYS.map((k) => [k, t(k as DictKey)])) as DictLabels} />}
      />

      {/* Computers (lg and up): two columns. Left: who I am (welcome, badges,
          numbers), kept in view while scrolling. Right: what to do next. Phones
          and tablets: one column in the same order as before. */}
      <div className="lg:flex lg:items-start lg:gap-5" data-testid="dash-columns">
      <div className="space-y-2.5 lg:sticky lg:top-32 lg:w-[23rem] lg:shrink-0" data-testid="dash-col-me">
      {/* Welcome card */}
      <HomeHero
        hello={t('dash.hello')}
        username={s.username}
        flag={
          country && isCountryCode(country) ? (
            <Flag code={country} title={countryName(country, lang)} className="h-4 w-6 shrink-0 rounded ring-1 ring-sand" />
          ) : null
        }
        role={<RoleChip role={profile.role} name={roleRes.data?.name ?? null} t={t as unknown as (key: string) => string} />}
        addCountry={!country && !countryRes.error ? { href: '/settings#country', label: t('dash.addCountry') } : null}
        level={s.growth.level}
        levelText={levelText}
        levelWord={t('rules.level')}
        percent={percent}
        progressLabel={t('dash.growthLevel')}
        progressText={
          s.growth.next_min != null
            ? t('dash.toNext', { n: s.growth.next_min - lifetime, level: s.growth.next_level ? growthLabel(s.growth.next_level, s.growth.next_name ?? '', t('rules.level')) : '' })
            : t('dash.maxLevel')
        }
        streak={streak > 0 ? t('dash.streak', { n: streak }) : null}
      />

      {/* Badges, highlighted */}
      <HomeBadges
        badges={won}
        titles={wonTitles}
        href={`/u/${encodeURIComponent(s.username)}#badges`}
        label={t('dash.myBadges')}
        heading={t('dash.badgesEarned', { n: won.length })}
        seeAll={t('dash.seeAll')}
      />

      {/* Stat tiles (count up): thin one-line pills, number + label side by side, same height as the red code bar (owner, 2026-12-31) */}
      <div className="grid grid-cols-3 gap-1.5" data-testid="dash-stats">
        {[
          { value: s.completed_quizzes, label: t('dash.tileQuizzes'), tone: 'text-ink' },
          { value: s.spendable_credits, label: t('dash.tileCredits'), tone: 'text-[#B35C00]' },
          { value: lifetime, label: t('dash.tileLifetime'), tone: 'text-ink' },
        ].map((tile, i) => (
          <div key={tile.label} className="gzd-rise flex h-7 min-w-0 items-center justify-center gap-1 rounded-full bg-white px-2 shadow-sm ring-1 ring-sand" style={{ animationDelay: `${160 + i * 70}ms` }}>
            <span className={`truncate text-sm font-bold leading-none tabular-nums ${tile.tone}`}>
              <CountUp value={tile.value} locale={locale} />
            </span>
            <span className="truncate text-[10px] leading-none text-ink/60">{tile.label}</span>
          </div>
        ))}
      </div>

      {/* 🎟️ Have a code? — clear red bar right under the Credits tile (owner, 2026-12-31; it was at the bottom). The code is typed in a popup. */}
      <RedeemCoupon lang={lang} preview={Boolean(viewAs)} />

      </div>

      <div className="mt-2.5 space-y-2.5 lg:mt-0 lg:min-w-0 lg:flex-1" data-testid="dash-col-do">
      {zeroBig && zeroDailyRow(true, 200)}

      {/* Start quiz */}
      <Link
        href="/jlpt"
        className="gzd-rise gzd-shine flex items-center gap-2.5 rounded-2xl bg-indigo px-3.5 py-2.5 text-white shadow-md shadow-indigo/30 transition active:scale-[0.97] hover:bg-indigo/90"
        style={{ animationDelay: '220ms' }}
        data-testid="dash-start"
      >
        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center">
          <span className="gzd-ping absolute inset-0 rounded-full bg-white/30" style={{ animationDuration: '2s' }} aria-hidden />
          <span className="relative text-base" aria-hidden>
            ▶
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold leading-tight">{t('dash.startQuiz')}</span>
          <span className="block truncate text-[11px] text-white/80">{t('dash.startQuizSub')}</span>
        </span>
        <span className="gzd-nudge text-lg" aria-hidden>
          →
        </span>
      </Link>

      {/* 4 tiles: Flashcards book, Kanji Fishing, Aquarium, Notebook (one row of 4 on computers) */}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Link
          href="/flashcards"
          className="gzd-rise relative block pr-1.5 transition active:scale-[0.96] [perspective:600px]"
          style={{ animationDelay: '280ms' }}
          data-testid="dash-flashcards"
        >
          <span className="gzd-pages absolute bottom-1 right-0 top-1 w-3 rounded-r-md shadow-sm" aria-hidden />
          <span className="gzd-peek relative flex h-full flex-col gap-0.5 rounded-l-md rounded-r-2xl bg-[#6741D9] py-2 pl-4 pr-2.5 text-white shadow-[inset_8px_0_0_#4C2A9E,0_6px_14px_-6px_rgba(76,42,158,0.6)]">
            <span className="text-base font-black leading-none" aria-hidden>
              単語帳
            </span>
            <span className="text-[13px] font-bold leading-tight">{t('fc.title')}</span>
            <span className="line-clamp-2 text-[11px] leading-snug text-white/90" data-testid="dash-fc-due">
              {fcDue + fcMissed > 0 ? (
                <>
                  {t('dash.fcDue', { n: fcDue })}
                  {fcMissed > 0 && (
                    <>
                      {' · '}
                      <b className="text-[#FFC9C9]">{t('dash.fcMissed', { n: fcMissed })}</b>
                    </>
                  )}
                </>
              ) : (
                t('dash.fcFree')
              )}
            </span>
          </span>
        </Link>

        <FishingTile s={fishing} lang={lang} title={t('home.fishTitle')} delay={340} />

        <Link href="/aquarium" className={`gzd-rise relative flex flex-col gap-0.5 overflow-hidden ${card} px-2.5 py-2 transition active:scale-[0.96]`} style={{ animationDelay: '400ms' }} data-testid="dash-aquarium">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D0EBFF] text-sm" aria-hidden>
            🐠
          </span>
          <span className="gzd-bubble absolute bottom-4 right-5 h-2 w-2 rounded-full border-[1.5px] border-[#74C0FC]" aria-hidden />
          <span className="gzd-bubble absolute bottom-3 right-8 h-1.5 w-1.5 rounded-full border-[1.5px] border-[#A5D8FF]" style={{ animationDuration: '3.2s', animationDelay: '1.1s' }} aria-hidden />
          <span className="text-[13px] font-bold leading-tight text-ink">{t('aq.title')}</span>
          <span className="text-[11px] text-ink/60">{t('dash.aquaSub')}</span>
        </Link>

        <Link href="/notebook" className={`gzd-rise flex flex-col gap-0.5 ${card} px-2.5 py-2 transition active:scale-[0.96]`} style={{ animationDelay: '460ms' }} data-testid="dash-notebook">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF3BF] text-sm" aria-hidden>
            📒
          </span>
          <span className="text-[13px] font-bold leading-tight text-ink">{t('nav.notebook')}</span>
          <span className="text-[11px] text-ink/60">{t('dash.notebookSub', { n: s.notebook_count })}</span>
        </Link>
      </div>

      {!zeroBig && zeroDailyRow(false, 480)}

      {/* Events & announcements: up to 3, the ones waiting for "OK" first */}
      {events && (
        <div className="gzd-rise pt-1" style={{ animationDelay: '500ms' }} data-testid="dash-events">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex min-w-0 items-center gap-2 text-sm font-bold text-ink">
              <span className="truncate">📣 {t('events.title')}</span>
              {pending > 0 && (
                <span className="relative flex h-5 min-w-5 shrink-0" title={t('events.pendingCount', { n: pending })} data-testid="pending-badge">
                  <span className="gzd-ping absolute inset-0 rounded-full bg-vermillion" aria-hidden />
                  <span className="relative flex h-5 min-w-5 items-center justify-center rounded-full bg-vermillion px-1.5 font-body text-[11px] font-bold text-white">
                    {pending}
                    <span className="sr-only"> {t('events.pendingCount', { n: pending })}</span>
                  </span>
                </span>
              )}
            </h2>
            <Link href="/events" className="shrink-0 text-xs font-semibold text-indigo hover:underline">
              {t('events.viewAll')}
            </Link>
          </div>
          {events.length === 0 ? (
            <p className={`mt-2 ${card} px-4 py-3 text-sm text-ink/60`}>{t('events.none')}</p>
          ) : (
            <div className="mt-2">
              <EventRows rows={events} t={t} locale={locale} />
            </div>
          )}
        </div>
      )}

      {/* Recent results + friends: side by side on computers */}
      <div className="space-y-2.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-2.5 lg:space-y-0">
      {/* Recent results with a score bar */}
      <div className={`gzd-rise ${card} px-3 py-2.5 ${friends ? '' : 'lg:col-span-2'}`} style={{ animationDelay: '540ms' }} data-testid="dash-recent">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-ink">{t('dash.recent')}</h2>
          <Link href="/history" className="text-xs font-semibold text-indigo hover:underline">
            {t('dash.viewAll')}
          </Link>
        </div>
        {s.recent.length === 0 ? (
          <p className="mt-2 text-sm text-ink/60">{t('dash.noRecent')}</p>
        ) : (
          <ul className="mt-1">
            {s.recent.map((r) => {
              const pct = (100 * r.correct_count) / Math.max(1, r.question_count)
              return (
                <li key={r.id}>
                  <Link href={`/history/${r.id}`} className="flex items-center gap-2.5 rounded-lg py-1.5 text-sm transition hover:bg-paper">
                    <span className="w-28 shrink-0 truncate text-ink sm:w-40 lg:w-36">
                      {scopeLabel(r.scope, t)} <span className="text-ink/50">· {categoryLabel(r.category, t)}</span>
                    </span>
                    <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-sand/50">
                      <span className={`gzd-fill block h-full rounded-full ${pct >= 80 ? 'bg-correct' : pct >= 50 ? 'bg-[#FAB005]' : 'bg-incorrect'}`} style={{ width: `${pct}%` }} />
                    </span>
                    <span className="shrink-0 font-semibold text-ink">
                      {r.correct_count}/{r.question_count}
                    </span>
                    <span className="hidden w-10 shrink-0 text-right text-xs text-ink/50 sm:inline lg:hidden">{signed(r.credits_change)}</span>
                    <span className="hidden shrink-0 text-xs text-ink/40 sm:inline lg:hidden">{timeAgo(r.completed_at, lang)}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Friends: online first, with their level; Challenge = a fishing battle */}
      {friends && (
        <div className={`gzd-rise ${card} px-3 py-2.5`} style={{ animationDelay: '580ms' }} data-testid="dash-friends">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-bold text-ink">
              {t('nav.friends')}
              {online > 0 && <span className="font-semibold text-[#2B8A3E]"> · {t('dash.friendsOnline', { n: online })}</span>}
            </h2>
            <Link href={friends.length ? '/friends' : '/friends?tab=add'} className="text-xs font-semibold text-indigo hover:underline">
              {friends.length ? t('dash.seeAll') : t('friends.tabAdd')}
            </Link>
          </div>
          {friends.length === 0 ? (
            <p className="mt-1.5 text-sm text-ink/60">{t('dash.noFriends')}</p>
          ) : (
            <ul className="mt-1.5 space-y-1.5">
              {friends.slice(0, 5).map((f, i) => (
                <li
                  key={f.username}
                  className={`gzd-slide flex items-center gap-2.5 ${f.online ? '' : 'opacity-70'}`}
                  style={{ animationDelay: `${650 + i * 90}ms` }}
                  data-testid="dash-friend"
                  data-online={f.online || undefined}
                >
                  <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold uppercase text-white ${tints[i % tints.length]}`} aria-hidden>
                    {f.username.slice(0, 2)}
                    {f.online && (
                      <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5">
                        <span className="gzd-ping absolute inset-0 rounded-full bg-correct" />
                        <span className="absolute inset-0 rounded-full border-2 border-white bg-correct" />
                      </span>
                    )}
                  </span>
                  <Link href={`/u/${encodeURIComponent(f.username)}`} className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-bold text-ink" data-testid="dash-friend-name">
                      {f.username}
                      <span className="text-indigo">({f.level})</span>
                    </span>
                    <span className={`block text-[11px] ${f.online ? 'font-semibold text-[#2B8A3E]' : 'text-ink/50'}`}>
                      {f.online ? t('friends.activeNow') : f.last_active ? t('friends.lastActive', { ago: timeAgo(f.last_active, lang) }) : '—'}
                    </span>
                  </Link>
                  {f.online && (
                    <Link
                      href={`/fishing?battle=${encodeURIComponent(f.username)}#battle`}
                      className="gzd-nudge shrink-0 rounded-full bg-indigo/10 px-3 py-1.5 text-xs font-bold text-indigo"
                      style={{ animationDuration: '1.6s' }}
                      data-testid="dash-challenge"
                    >
                      ⚔️ {t('dash.challenge')}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      </div>
      </div>
      </div>

      {/* Other pages */}
      <nav className="flex flex-wrap gap-2 pt-1 text-xs font-semibold">
        {[
          { href: `/u/${profile.username}`, label: t('nav.profile') },
          ...(isStaff ? [{ href: '/community', label: t('nav.community') }] : []),
          { href: '/referrals', label: t('nav.referrals') },
          { href: '/history', label: t('nav.history') },
          { href: '/rules', label: t('nav.rules') },
          { href: '/settings', label: t('nav.settings') },
        ].map((l) => (
          <Link key={l.href} href={l.href} className="rounded-full bg-white px-3.5 py-2 text-ink/75 shadow-sm ring-1 ring-sand hover:text-ink hover:ring-indigo">
            {l.label}
          </Link>
        ))}
      </nav>
    </section>
  )
}
