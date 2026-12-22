import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import Link from 'next/link'
import { requireTeacher } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { categoryLabel, scopeLabel, timeAgo } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const FILTERS = ['all', 'N1', 'N2', 'N3', 'N4', 'N5', 'driving', 'daily_life'] as const
const RANKINGS = ['highest', 'most', 'average'] as const

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: { filter?: string; rank?: string }
}) {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_community'); if (lock) return <FeatureLock reason={lock.reason} /> }
  // Leaderboard & Live Activity: teachers and admins only (the database
  // functions check this again). Students get a plain 404.
  const { supabase } = await requireTeacher()
  const t = getT()
  const lang = getLang()
  const filter = (FILTERS as readonly string[]).includes(searchParams.filter ?? '') ? searchParams.filter! : 'all'
  const rank = (RANKINGS as readonly string[]).includes(searchParams.rank ?? '') ? searchParams.rank! : 'highest'

  const [{ data: feed }, { data: board }] = await Promise.all([
    supabase.rpc('get_activity_feed', { p_limit: 30 }),
    supabase.rpc('get_leaderboard', { p_filter: filter, p_ranking: rank, p_limit: 50 }),
  ])

  const filterLabel = (f: string) =>
    f === 'all'
      ? t('community.filter.all')
      : f === 'driving'
        ? t('section.driving')
        : f === 'daily_life'
          ? t('section.daily_life')
          : `JLPT ${f}`

  const href = (f: string, r: string) => `/community?filter=${f}&rank=${r}`

  return (
    <section className="mx-auto max-w-5xl px-5 py-10 lg:max-w-6xl lg:px-6">
      <h1 className="font-heading text-3xl text-ink">{t('community.title')}</h1>
      <p className="mt-2 text-sm text-ink/50">{t('community.privacyNote')}</p>

      <div className="mt-8 grid gap-10 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <h2 className="font-heading text-lg text-ink">{t('community.leaderboard')}</h2>
          <nav className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Ranking">
            {RANKINGS.map((r) => (
              <Link
                key={r}
                href={href(filter, r)}
                className={`rounded-lg px-3 py-1.5 ${rank === r ? 'bg-indigo text-paper' : 'border border-sand text-ink/70 hover:text-ink'}`}
              >
                {t(`community.rank.${r}`)}
              </Link>
            ))}
          </nav>
          <nav className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Filter">
            {FILTERS.map((f) => (
              <Link
                key={f}
                href={href(f, rank)}
                className={`rounded-lg border px-2.5 py-1 ${filter === f ? 'border-indigo bg-indigo/10 text-ink' : 'border-sand/60 text-ink/60 hover:text-ink'}`}
              >
                {filterLabel(f)}
              </Link>
            ))}
          </nav>

          {!board || board.length === 0 ? (
            <p className="mt-6 text-sm text-ink/60">{t('community.empty')}</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-sand text-left text-xs text-ink/50">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-2">{t('community.username')}</th>
                    <th className="py-2 pr-2 text-right">{t('community.quizzes')}</th>
                    <th className="py-2 pr-2 text-right">{t('community.best')}</th>
                    <th className="py-2 text-right">{t('community.average')}</th>
                  </tr>
                </thead>
                <tbody>
                  {board.map((row: { rank: number; username: string; quizzes: number; best_percent: number; average_percent: number }) => (
                    <tr key={row.username} className="border-b border-sand/50">
                      <td className="py-2 pr-2 text-ink/50">{row.rank}</td>
                      <td className="py-2 pr-2">
                        <Link href={`/u/${row.username}`} className="text-indigo hover:underline">
                          {row.username}
                        </Link>
                      </td>
                      <td className={`py-2 pr-2 text-right ${rank === 'most' ? 'font-medium text-ink' : 'text-ink/70'}`}>{row.quizzes}</td>
                      <td className={`py-2 pr-2 text-right ${rank === 'highest' ? 'font-medium text-ink' : 'text-ink/70'}`}>{row.best_percent}%</td>
                      <td className={`py-2 text-right ${rank === 'average' ? 'font-medium text-ink' : 'text-ink/70'}`}>{row.average_percent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <h2 className="font-heading text-lg text-ink">{t('community.activity')}</h2>
          {!feed || feed.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60">{t('community.noActivity')}</p>
          ) : (
            <ul className="mt-4 divide-y divide-sand/60 border-y border-sand/60">
              {feed.map((a: { username: string; section: string; scope: string; category: string; score: number; out_of: number; completed_at: string }, i: number) => (
                <li key={i} className="py-3 text-sm">
                  <Link href={`/u/${a.username}`} className="font-medium text-indigo hover:underline">
                    {a.username}
                  </Link>{' '}
                  <span className="text-ink/60">{t('community.completed')}</span>{' '}
                  <span className="text-ink">
                    {scopeLabel(a.scope, t)} · {categoryLabel(a.category, t)}
                  </span>{' '}
                  — <span className="font-medium text-ink">{a.score}/{a.out_of}</span>
                  <span className="block text-xs text-ink/40">{timeAgo(a.completed_at, lang)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
