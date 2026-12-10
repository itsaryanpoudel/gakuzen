import Link from 'next/link'
import type { TankDecor } from '@/lib/decor'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES, type DictKey } from '@/lib/i18n'
import { formatDate, growthLabel } from '@/lib/labels'
import { ProgressChart } from '@/components/progress-chart'
import { Flag } from '@/components/flag'
import { LevelRing } from '@/components/profile/level-ring'
import { JlptRings } from '@/components/profile/jlpt-rings'
import { BadgeGrid } from '@/components/profile/badge-grid'
import { CountUp } from '@/components/profile/count-up'
import { badgeExtrasFrom, badgeStatsFrom, computeBadges } from '@/lib/badges'
import { countryName, isCountryCode } from '@/lib/countries'
import { EMPTY_EXTRAS, type Activity, type ProfileExtras } from '@/lib/profile-extras'
import { FriendButton, type Relation } from '@/components/friends/friend-button'
import { FishTank } from '@/components/aquarium/fish-tank'
import { fishEnergy, type PublicAquarium } from '@/lib/aquarium'
import type { PublicCreature } from '@/lib/species'

export const dynamic = 'force-dynamic'

interface PublicProfile {
  username: string
  joined_at: string
  growth: { level: number; name: string; next_level: number | null; next_name: string | null; max_level: number }
  growth_percent: number
  total_quizzes: number
  total_questions: number
  average_percent: number | null
  highest_percent: number | null
  perfect_count: number
  levels_tried: number
  distribution: { score: number; out_of: number; count: number }[]
  progress: { date: string; percent: number; scope: string }[]
}

export default async function ProfilePage({ params }: { params: { username: string } }) {
  const { supabase, profile: me } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const username = decodeURIComponent(params.username)
  const [{ data }, { data: country }, { data: activityData }, { data: extrasData }, { data: friendData }, { data: aquaData }, { data: moreData }, { data: creaturesData }, { data: decorData }] = await Promise.all([
    supabase.rpc('get_public_profile', { p_username: username }),
    supabase.rpc('get_user_country', { p_username: username }),
    supabase.rpc('get_profile_activity', { p_username: username }),
    supabase.rpc('get_profile_extras', { p_username: username }),
    supabase.rpc('friend_status', { p_username: username }), // migration 0019; no button without it
    supabase.rpc('get_aquarium', { p_username: username }), // migration 0030; no box without it
    supabase.rpc('get_badge_extras', { p_username: username }), // migration 0031; zeros without it
    supabase.rpc('get_aquarium_species', { p_username: username }), // migration 0035; none without it
    supabase.rpc('get_aquarium_decor', { p_username: username }), // migration 0040; none without it
  ])
  const decor = (decorData ?? null) as TankDecor | null
  const aqua = (aquaData ?? null) as PublicAquarium | null
  const creatures = ((creaturesData ?? []) as PublicCreature[]) ?? []
  const friend = (friendData ?? null) as { relation: Relation; allow: boolean } | null
  const activity = (activityData ?? null) as Activity | null
  const extras = (extrasData ?? EMPTY_EXTRAS) as ProfileExtras

  if (!data) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-16">
        <p className="text-ink/60">{t('profile.notFound')}</p>
      </section>
    )
  }
  const p = data as PublicProfile
  const hasCountry = typeof country === 'string' && isCountryCode(country)
  const isMe = me.username === p.username
  // Days since joining, counted in Japan calendar days (day 1 = the day they joined).
  const jstDay = (ms: number) => Math.floor((ms + 9 * 3600000) / 86400000)
  const studyingDays = jstDay(Date.now()) - jstDay(new Date(p.joined_at).getTime()) + 1
  const maxCount = Math.max(1, ...p.distribution.map((d) => d.count))
  const tt = (key: string, values?: Record<string, string | number>) => t(key as DictKey, values)

  // Goal: "N3 · Sun, 6 Dec 2026 · 7 days to go"
  let goalText: string | null = null
  if (extras.goal_level && extras.goal_date) {
    const days = jstDay(new Date(`${extras.goal_date}T00:00:00+09:00`).getTime()) - jstDay(Date.now())
    const date = new Date(`${extras.goal_date}T00:00:00+09:00`).toLocaleDateString(LOCALES[lang], {
      timeZone: 'Asia/Tokyo',
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
    goalText = `${t('profile.goal', { level: extras.goal_level, date })} · ${
      days > 0 ? t('profile.goalDays', { n: days }) : days === 0 ? t('profile.goalToday') : t('profile.goalDone')
    }`
  } else if (extras.goal_level) {
    goalText = t('profile.goal', { level: extras.goal_level, date: '' }).replace(/\s*·\s*$/, '')
  }

  const badges = computeBadges(badgeStatsFrom(p, activity?.best_streak ?? 0, extras, badgeExtrasFrom(moreData)))

  // The four headline numbers, in one compact row.
  const stats: { id: string; label: string; value: number | null; suffix?: string; decimals?: number }[] = [
    { id: 'quizzes', label: t('profile.totalQuizzes'), value: p.total_quizzes },
    { id: 'questions', label: t('profile.totalQuestions'), value: p.total_questions },
    { id: 'average', label: t('profile.average'), value: p.average_percent, suffix: '%', decimals: 1 },
    { id: 'highest', label: t('profile.highest'), value: p.highest_percent, suffix: '%' },
  ]

  return (
    <section className="mx-auto max-w-4xl px-4 py-4 sm:px-5 sm:py-8">
      {/* Hero card: flag, username, level ring, goal, bio, streak */}
      <div
        className="motion-safe:animate-rise rounded-3xl bg-gradient-to-br from-indigo via-[#4F7BF0] to-sky p-4 text-white shadow-lg sm:p-6"
        data-testid="profile-hero"
      >
        <div className="flex items-start gap-3 sm:gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 sm:gap-3">
              {hasCountry && (
                <Flag
                  code={country as string}
                  title={countryName(country as string, lang)}
                  className="h-6 w-8 rounded-md ring-2 ring-white/70 sm:h-7 sm:w-[2.375rem]"
                />
              )}
              <h1 className="min-w-0 break-all font-heading text-2xl sm:text-4xl">{p.username}</h1>
            </div>
            <p className="mt-1 text-sm text-white/90">
              {hasCountry && <span>{countryName(country as string, lang)} · </span>}
              {studyingDays <= 1 ? t('profile.studyingDay1') : t('profile.studyingFor', { n: studyingDays })}
            </p>
            {studyingDays > 1 && (
              <p className="mt-0.5 text-xs text-white/70">{t('profile.joined', { date: formatDate(p.joined_at, lang) })}</p>
            )}
            {p.growth.name !== `Level ${p.growth.level}` && (
              <p className="mt-1 text-sm font-semibold">⭐ {growthLabel(p.growth.level, p.growth.name, t('rules.level'))}</p>
            )}
          </div>
          <div className="flex flex-col items-center">
            <LevelRing
              level={p.growth.level}
              percent={p.growth.next_level ? p.growth_percent : 100}
              word={t('rules.level')}
              className="h-[4.5rem] w-[4.5rem] sm:h-24 sm:w-24"
            />
            <p className="mt-1 max-w-[6rem] text-center text-[10px] leading-tight text-white/85 sm:text-[11px]">
              {p.growth.next_level
                ? t('profile.toNext', { pct: Math.round(p.growth_percent), level: p.growth.next_level })
                : t('profile.maxLevel')}
            </p>
          </div>
        </div>
        {(goalText || extras.bio || isMe || friend) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {goalText && (
              <p className="inline-flex rounded-full bg-white/20 px-3 py-1 text-xs font-semibold sm:text-sm" data-testid="profile-goal">
                🎯 {goalText}
              </p>
            )}
            {isMe && (
              <Link
                href="/settings#mypage"
                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/25 active:scale-95"
                data-testid="edit-mypage"
              >
                ✏️ {t('profile.edit')}
              </Link>
            )}
            {isMe && friend && (
              <Link
                href="/friends"
                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/25 active:scale-95"
                data-testid="my-friends-link"
              >
                👥 {t('friends.myFriends')}
              </Link>
            )}
            {!isMe && friend && (
              <FriendButton
                username={p.username}
                relation={friend.relation}
                allow={friend.allow}
                back={`/u/${encodeURIComponent(p.username)}`}
                t={t as unknown as (key: string, values?: Record<string, string | number>) => string}
                dark
              />
            )}
            {!isMe && friend?.relation === 'friend' && (
              <Link
                href={`/fishing?battle=${encodeURIComponent(p.username)}#battle`}
                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#7048E8] to-[#D6336C] px-3 py-1 text-xs font-black text-white shadow-sm transition active:scale-95"
                data-testid="profile-battle"
              >
                ⚔️ {t('battle.battleBtn')}
              </Link>
            )}
            {extras.bio && (
              <p className="w-full break-words text-sm italic text-white/95" data-testid="profile-bio">
                “{extras.bio}”
              </p>
            )}
          </div>
        )}

        {activity && (
          <>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                { icon: '🔥', value: activity.current_streak, label: t('profile.streak'), id: 'streak' },
                { icon: '🏆', value: activity.best_streak, label: t('profile.best'), id: 'best' },
                { icon: '📅', value: activity.study_days, label: t('profile.studyDays'), id: 'days' },
              ].map((c) => (
                <div key={c.id} className="rounded-xl bg-white/15 px-2 py-1.5 backdrop-blur-sm" data-testid={`stat-${c.id}`}>
                  <p className="leading-none">
                    <span className={`text-base ${c.id === 'streak' && c.value > 0 ? 'inline-block motion-safe:animate-pop' : ''}`} aria-hidden="true">
                      {c.icon}
                    </span>{' '}
                    <span className="font-heading text-xl tabular-nums">{c.value}</span>
                  </p>
                  <p className="mt-0.5 text-[10px] leading-tight text-white/85 sm:text-[11px]">{c.label}</p>
                </div>
              ))}
            </div>
            {isMe && (
              <Link
                href="/jlpt"
                className={`mt-2 block rounded-xl px-3 py-1.5 text-sm font-medium transition active:scale-[0.98] ${
                  activity.studied_today ? 'bg-white/15 text-white' : 'bg-sun text-ink shadow-sm'
                }`}
                data-testid="streak-nudge"
              >
                {activity.studied_today
                  ? t('profile.studiedToday')
                  : activity.current_streak > 0
                    ? `🔥 ${t('profile.keepStreak', { n: activity.current_streak })} →`
                    : `🚀 ${t('profile.startStreak')} →`}
              </Link>
            )}
          </>
        )}
      </div>

      {/* Quizzes completed · Questions answered · Average · Highest — one compact row */}
      <dl className="mt-3 grid grid-cols-4 divide-x divide-sand/70 rounded-2xl bg-white py-2.5 shadow-sm ring-1 ring-sand sm:py-3" data-testid="profile-stats">
        {stats.map((c) => (
          <div key={c.id} className="flex min-w-0 flex-col-reverse justify-end px-1.5 text-center sm:px-3" data-testid={`profile-stat-${c.id}`}>
            <dt className="mt-0.5 text-[10px] leading-tight text-ink/55 sm:text-xs">{c.label}</dt>
            <dd className="font-heading text-lg leading-tight text-ink sm:text-2xl">
              {c.value == null ? '—' : <CountUp value={c.value} suffix={c.suffix} decimals={c.decimals} />}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-3">
        <JlptRings
          extras={extras}
          labels={{
            title: t('profile.rings'),
            sub: t('profile.ringsSub'),
            answered: t('profile.answeredN', { n: '{n}' }),
            notStarted: t('profile.notStarted'),
            accuracyBy: t('profile.accuracyBy'),
            kanji: t('jlpt.kanji'),
            vocabulary: t('jlpt.vocabulary'),
            grammar: t('jlpt.grammar'),
          }}
        />
      </div>

      <div className="mt-3">
        <BadgeGrid badges={badges} t={tt} />
      </div>

      {aqua && (aqua.mine || aqua.fish.length > 0 || aqua.dead > 0 || creatures.length > 0) && (
        <div id="aquarium" className="mt-3 scroll-mt-20 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-sand sm:p-5" data-testid="profile-aquarium">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-lg text-ink">🐠 {t('aq.profileTitle')}</h2>
            <span className="text-xs text-ink/60">
              {t('aq.alive', { n: aqua.fish.length })}
              {creatures.length > 0 && ` · ✨ ${t('aqs.count', { n: creatures.length })}`}
              {aqua.dead > 0 && ` · ${t('aq.profileDead', { n: aqua.dead })}`}
            </span>
          </div>
          <div className="mt-2.5">
            <FishTank
              fish={aqua.fish.map((f) => ({ ...f, energy: fishEnergy(f.left_hours * 3600_000, (aqua.feed_hours || 24) * 3600_000, f.feeds) }))}
              small
              species={creatures}
              decor={decor}
            >
              {aqua.fish.length === 0 && creatures.length === 0 && (
                <p className="absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-xl bg-white/85 p-2 text-center text-sm text-ink">{t('aq.profileEmpty')}</p>
              )}
            </FishTank>
          </div>
          {aqua.mine && (
            <Link href="/aquarium" className="mt-2.5 inline-block text-sm font-semibold text-indigo hover:underline" data-testid="profile-aquarium-open">
              {t('aq.open')}
            </Link>
          )}
        </div>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-sand sm:p-5" data-testid="score-distribution">
          <h2 className="font-heading text-lg text-ink">{t('profile.distribution')}</h2>
          {p.distribution.length === 0 ? (
            <p className="mt-2 text-sm text-ink/60">{t('profile.noData')}</p>
          ) : (
            <ul className="mt-2.5 space-y-1.5">
              {p.distribution.map((d) => (
                <li key={`${d.score}/${d.out_of}`} className="flex items-center gap-2.5 text-xs sm:text-sm">
                  <span className="w-12 shrink-0 tabular-nums text-ink">
                    {d.score}/{d.out_of}
                  </span>
                  <span className="h-2.5 flex-1 rounded-lg bg-sand/30">
                    <span
                      className="block h-2.5 rounded-xl bg-gradient-to-r from-indigo to-grape shadow-sm transition-all duration-700"
                      style={{ width: `${(d.count / maxCount) * 100}%` }}
                    />
                  </span>
                  <span className="w-14 shrink-0 text-right text-ink/60">{t('profile.times', { n: d.count })}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-sand sm:p-5" data-testid="progress-over-time">
          <h2 className="font-heading text-lg text-ink">{t('profile.progress')}</h2>
          {p.progress.length === 0 ? (
            <p className="mt-2 text-sm text-ink/60">{t('profile.noData')}</p>
          ) : (
            <div className="mt-2.5">
              <ProgressChart points={p.progress} label={t('profile.progress')} />
            </div>
          )}
        </div>
      </div>

      {/* Sections still to come: one slim line instead of two big boxes */}
      <p className="mt-3 rounded-2xl border border-dashed border-sand px-4 py-2.5 text-xs text-ink/50" data-testid="coming-soon">
        <span className="font-semibold">{t('dash.comingSoon')}:</span> 🚗 {t('section.driving')} · 🏯 {t('section.daily_life')}
      </p>
    </section>
  )
}
