import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { categoryLabel, growthLabel, scopeLabel, signed, timeAgo } from '@/lib/labels'
import { friendlyError } from '@/lib/errors'
import { GrowthBar } from '@/components/growth-bar'
import type { Growth } from '@/lib/types'

export const dynamic = 'force-dynamic'

interface Summary {
  username: string
  role: string
  spendable_credits: number
  daily_bonus_today: number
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
  const { supabase, profile } = await requireStudent()
  const t = getT()
  const lang = getLang()

  // Daily login bonus: awarded at most once per Tokyo calendar day.
  await supabase.rpc('claim_daily_bonus')
  const { data, error } = await supabase.rpc('my_summary')

  if (error || !data) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-12">
        <p className="text-incorrect">{friendlyError(error)}</p>
      </section>
    )
  }
  const s = data as Summary
  const lifetime = s.growth.lifetime_credits ?? 0

  const sections = [
    { key: 'jlpt' as const, href: '/jlpt', available: true },
    { key: 'driving' as const, href: null, available: false },
    { key: 'daily_life' as const, href: null, available: false },
  ]

  return (
    <section className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="font-heading text-3xl text-ink">{t('dash.welcome', { name: s.username })}</h1>
      {s.daily_bonus_today > 0 && (
        <p className="mt-3 inline-block rounded-sm bg-correct/10 px-3 py-1 text-sm text-correct">
          {t('dash.dailyBonus', { n: s.daily_bonus_today })}
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-sm border border-sand/60 p-5 sm:col-span-2">
          <p className="text-sm text-ink/60">{t('dash.growthLevel')}</p>
          <p className="mt-1 font-heading text-xl text-ink">
            {growthLabel(s.growth.level, s.growth.name, t('rules.level'))}
          </p>
          <div className="mt-3">
            <GrowthBar growth={s.growth} lifetime={lifetime} />
          </div>
          <p className="mt-2 text-xs text-ink/50">
            {s.growth.next_min != null
              ? t('dash.toNext', { n: s.growth.next_min - lifetime, level: s.growth.next_level ? growthLabel(s.growth.next_level, s.growth.next_name ?? '', t('rules.level')) : '' })
              : t('dash.maxLevel')}
          </p>
          <p className="mt-1 text-xs text-ink/50">
            {t('dash.lifetime')}: {lifetime}
          </p>
        </div>
        <div className="grid gap-4">
          <div className="rounded-sm border border-sand/60 p-5">
            <p className="text-sm text-ink/60">{t('dash.completed')}</p>
            <p className="mt-1 font-heading text-2xl text-ink">{s.completed_quizzes}</p>
          </div>
          <div className="rounded-sm border border-sand/60 p-5">
            <p className="text-sm text-ink/60">{t('dash.balance')}</p>
            <p className="mt-1 font-heading text-2xl text-ink">{s.spendable_credits}</p>
          </div>
        </div>
      </div>

      <h2 className="mt-10 font-heading text-lg text-ink">{t('dash.sections')}</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-3">
        {sections.map((sec) => (
          <li key={sec.key}>
            {sec.available && sec.href ? (
              <Link
                href={sec.href}
                className="block h-full rounded-sm border border-sand/60 p-5 hover:border-indigo hover:bg-indigo/5"
              >
                <p className="font-heading text-ink">{t(`section.${sec.key}`)}</p>
                <p className="mt-1 text-sm text-ink/60">{t(`section.${sec.key}.desc`)}</p>
                <p className="mt-3 text-sm font-medium text-indigo">{t('dash.start')} →</p>
              </Link>
            ) : (
              <div className="h-full rounded-sm border border-dashed border-sand/60 p-5 opacity-70">
                <p className="font-heading text-ink">{t(`section.${sec.key}`)}</p>
                <p className="mt-1 text-sm text-ink/60">{t(`section.${sec.key}.desc`)}</p>
                <p className="mt-3 text-xs font-medium text-ink/50">{t('dash.comingSoon')}</p>
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-10 flex items-baseline justify-between">
        <h2 className="font-heading text-lg text-ink">{t('dash.recent')}</h2>
        <Link href="/history" className="text-sm text-indigo hover:underline">
          {t('dash.viewAll')}
        </Link>
      </div>
      {s.recent.length === 0 ? (
        <p className="mt-4 text-sm text-ink/60">{t('dash.noRecent')}</p>
      ) : (
        <ul className="mt-4 divide-y divide-sand/60 border-y border-sand/60">
          {s.recent.map((r) => (
            <li key={r.id}>
              <Link href={`/history/${r.id}`} className="flex items-center justify-between py-3 hover:bg-sand/10">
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
          { href: '/community', label: t('nav.community') },
          { href: '/history', label: t('nav.history') },
          { href: '/rules', label: t('nav.rules') },
          { href: '/settings', label: t('nav.settings') },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="rounded-sm border border-sand/60 px-4 py-3 text-center text-ink/80 hover:border-indigo hover:text-ink"
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </section>
  )
}
