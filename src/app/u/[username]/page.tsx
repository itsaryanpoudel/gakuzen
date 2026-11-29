import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { formatDate, growthLabel } from '@/lib/labels'
import { ACHIEVEMENTS } from '@/lib/achievements'
import { ProgressChart } from '@/components/progress-chart'
import { JLPT_LEVELS } from '@/lib/types'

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
  sections: {
    jlpt: Record<string, { quizzes: number; average_percent: number }>
    driving: { quizzes: number }
    daily_life: { quizzes: number }
  }
}

import { Flag } from '@/components/flag'
import { countryName, isCountryCode } from '@/lib/countries'

export default async function ProfilePage({ params }: { params: { username: string } }) {
  const { supabase } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const username = decodeURIComponent(params.username)
  const [{ data }, { data: country }] = await Promise.all([
    supabase.rpc('get_public_profile', { p_username: username }),
    supabase.rpc('get_user_country', { p_username: username }),
  ])

  if (!data) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-16">
        <p className="text-ink/60">{t('profile.notFound')}</p>
      </section>
    )
  }
  const p = data as PublicProfile
  const maxCount = Math.max(1, ...p.distribution.map((d) => d.count))
  const earned = ACHIEVEMENTS.filter((a) => a.earned(p))

  const stat = (label: string, value: string | number) => (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4">
      <p className="text-xs text-ink/50">{label}</p>
      <p className="mt-1 font-heading text-2xl text-ink">{value}</p>
    </div>
  )

  return (
    <section className="mx-auto max-w-4xl px-5 py-10">
      <div className="flex items-center gap-3">
        {typeof country === 'string' && isCountryCode(country) && (
          <Flag code={country} title={countryName(country, lang)} className="h-6 w-8 rounded-md" />
        )}
        <h1 className="min-w-0 break-all font-heading text-3xl text-ink">{p.username}</h1>
      </div>
      <p className="mt-1 text-sm text-ink/50">
        {typeof country === 'string' && isCountryCode(country) && <span>{countryName(country, lang)} · </span>}
        {t('profile.joined', { date: formatDate(p.joined_at, lang) })}
      </p>

      <div className="mt-6 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-5">
        <p className="text-sm text-ink/60">{t('profile.level')}</p>
        <p className="mt-1 font-heading text-xl text-ink">
          {growthLabel(p.growth.level, p.growth.name, t('rules.level'))}
        </p>
        <div className="mt-3 h-2 w-full rounded-full bg-sand/50">
          <div className="h-2 rounded-full bg-indigo" style={{ width: `${Math.max(2, p.growth_percent)}%` }} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stat(t('profile.totalQuizzes'), p.total_quizzes)}
        {stat(t('profile.totalQuestions'), p.total_questions)}
        {stat(t('profile.average'), p.average_percent != null ? `${p.average_percent}%` : '—')}
        {stat(t('profile.highest'), p.highest_percent != null ? `${p.highest_percent}%` : '—')}
      </div>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="font-heading text-lg text-ink">{t('profile.distribution')}</h2>
          {p.distribution.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">{t('profile.noData')}</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {p.distribution.map((d) => (
                <li key={`${d.score}/${d.out_of}`} className="flex items-center gap-3 text-sm">
                  <span className="w-14 shrink-0 tabular-nums text-ink">
                    {d.score}/{d.out_of}
                  </span>
                  <span className="h-3 flex-1 rounded-lg bg-sand/30">
                    <span
                      className="block h-3 rounded-xl bg-indigo shadow-sm transition active:scale-[0.97]/70"
                      style={{ width: `${(d.count / maxCount) * 100}%` }}
                    />
                  </span>
                  <span className="w-16 shrink-0 text-right text-ink/60">{t('profile.times', { n: d.count })}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="font-heading text-lg text-ink">{t('profile.progress')}</h2>
          {p.progress.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">{t('profile.noData')}</p>
          ) : (
            <div className="mt-4">
              <ProgressChart points={p.progress} label={t('profile.progress')} />
            </div>
          )}
        </div>
      </div>

      <h2 className="mt-10 font-heading text-lg text-ink">{t('profile.sections')}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4 sm:col-span-3">
          <p className="font-heading text-ink">{t('section.jlpt')}</p>
          <ul className="mt-3 grid grid-cols-3 gap-3 text-sm sm:grid-cols-6">
            {[...JLPT_LEVELS, 'ALL'].map((lv) => {
              const s = p.sections.jlpt[lv]
              return (
                <li key={lv} className="rounded-lg bg-sand/20 px-3 py-2">
                  <p className="text-xs text-ink/50">{lv === 'ALL' ? t('jlpt.allLevels') : lv}</p>
                  <p className="text-ink">
                    {s ? `${s.quizzes} · ${s.average_percent}%` : '—'}
                  </p>
                </li>
              )
            })}
          </ul>
        </div>
        <div className="rounded-2xl border-2 border-dashed border-sand bg-white/60 p-4 opacity-70">
          <p className="font-heading text-ink">{t('section.driving')}</p>
          <p className="mt-1 text-xs text-ink/50">{t('dash.comingSoon')}</p>
        </div>
        <div className="rounded-2xl border-2 border-dashed border-sand bg-white/60 p-4 opacity-70">
          <p className="font-heading text-ink">{t('section.daily_life')}</p>
          <p className="mt-1 text-xs text-ink/50">{t('dash.comingSoon')}</p>
        </div>
      </div>

      <h2 className="mt-10 font-heading text-lg text-ink">{t('profile.achievements')}</h2>
      {earned.length === 0 ? (
        <p className="mt-3 text-sm text-ink/60">{t('profile.noAchievements')}</p>
      ) : (
        <ul className="mt-4 flex flex-wrap gap-3">
          {earned.map((a) => (
            <li key={a.id} className="rounded-lg border border-indigo/30 bg-indigo/5 px-4 py-2">
              <p className="text-sm font-medium text-indigo">{t(`ach.${a.id}.title`)}</p>
              <p className="text-xs text-ink/50">{t(`ach.${a.id}.desc`)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
