import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { Flag } from '@/components/flag'
import { AutoRefresh } from '@/components/dashboard/auto-refresh'
import { kg } from '@/lib/fishing'

export const dynamic = 'force-dynamic'

type Mode = 'solo' | 'battle'
type Period = 'week' | 'month' | 'all'
type Row = {
  rank: number; id: string; username: string; country: string | null; role: string; level: number | null; suspended: boolean
  kg: number; fish: number; golden: number; last: string
  rounds?: number; game_overs?: number; best_kg?: number | null; best_word?: string | null; best_level?: string | null
  played?: number; wins?: number; draws?: number; losses?: number; forfeits?: number; rate?: number
}
type Board = { mode: Mode; period: Period; sort: string; since: string | null; list: Row[]; totals: Record<string, number> }
type Ev = { type: string; group: string; at: string; username: string; other: string | null; d: Record<string, unknown> }
type Feed = { total: number; counts: Record<string, number>; list: Ev[] }

const PERIODS: { id: Period; label: string }[] = [
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'all', label: 'All time' },
]
const SORTS: Record<Mode, { id: string; label: string }[]> = {
  solo: [
    { id: 'kg', label: 'Total kg' },
    { id: 'fish', label: 'Fish caught' },
    { id: 'rounds', label: 'Rounds' },
    { id: 'golden', label: '✨ Golden' },
    { id: 'best', label: 'Biggest fish' },
  ],
  battle: [
    { id: 'wins', label: 'Wins' },
    { id: 'played', label: 'Played' },
    { id: 'kg', label: 'Total kg' },
    { id: 'rate', label: 'Win %' },
  ],
}
const TYPES = [
  { id: 'all', label: 'All' },
  { id: 'solo', label: '🎣 Solo' },
  { id: 'battle', label: '⚔️ Battles' },
  { id: 'golden', label: '✨ Golden' },
  { id: 'species', label: '🐉 Special' },
  { id: 'aquarium', label: '🐠 Aquarium' },
  { id: 'pass', label: '🎫 Passes' },
]
const DAYS = [1, 7, 30]
const PER_PAGE = 100

const jst = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })
const n = (v: unknown) => Number(v ?? 0)
const medal = (r: number) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : `#${r}`)

function Chips<T extends string>({ items, active, href, label, testid }: {
  items: { id: T; label: string }[]; active: T; href: (id: T) => string; label: string; testid: string
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-2xl bg-sand/50 p-1" role="group" aria-label={label}>
      {items.map((i) => (
        <Link
          key={i.id}
          href={href(i.id)}
          aria-current={active === i.id ? 'page' : undefined}
          className={`rounded-full px-3 py-1 text-sm font-semibold ${active === i.id ? 'bg-white text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}
          data-testid={`${testid}-${i.id}`}
        >
          {i.label}
        </Link>
      ))}
    </div>
  )
}

/** One line of the activity feed, in plain English. */
function describe(e: Ev): { icon: string; text: string } {
  const d = e.d
  const u = e.username
  switch (e.type) {
    case 'round':
      return { icon: d.game_over ? '💔' : '🎣', text: `${u} finished a round: ${n(d.fish)} fish, ${kg(n(d.kg))} kg${d.game_over ? ' (game over)' : ''}` }
    case 'record':
      return { icon: '🏆', text: `${u} beat their record: ${d.word} ${kg(n(d.kg))} kg (was ${kg(n(d.before))} kg)` }
    case 'golden':
      return { icon: '✨', text: `${u} caught a golden fish: ${d.word} (${d.level}, ${kg(n(d.kg))} kg)${d.battle ? ' in a battle' : ''}` }
    case 'battle': {
      const score = `${kg(n(d.kg1))} – ${kg(n(d.kg2))} kg`
      if (d.result === 'draw') return { icon: '🤝', text: `${u} vs ${e.other}: draw (${score})` }
      return { icon: '⚔️', text: `${u} vs ${e.other}: ${d.winner ?? '—'} won (${score})${d.result === 'forfeit' ? ', the other left' : ''}` }
    }
    case 'battle_off':
      return { icon: '✉️', text: `${u} invited ${e.other} to a battle: ${d.status}` }
    case 'species':
      return { icon: '🐉', text: `${u} caught a special ${d.rarity} creature: ${d.name}${n(d.credits) ? ` (+${n(d.credits)} credits)` : ''}` }
    case 'aquarium_add':
      return { icon: '🐠', text: `${u} put ${d.creature ? 'the creature ' : ''}${d.word} in their aquarium` }
    case 'aquarium_feed':
      return { icon: '🍤', text: `${u} fed ${d.word} (−${n(d.credits)} credits)` }
    case 'aquarium_died':
      return { icon: '🪦', text: `${u}'s ${d.word} died (fed ${n(d.feeds)} times)` }
    case 'pass_ask':
      return { icon: '🙋', text: `${u} asked for a pass (${d.status})` }
    case 'pass_given':
      return { icon: '🎫', text: `${u} got a pass until ${jst(String(d.until))}${e.other ? ` (from ${e.other})` : ''}` }
    default:
      return { icon: '•', text: `${u}: ${e.type}` }
  }
}

/** Admin → Kanji Fishing → Leaderboard & activity (migration 0037). Admins only; everyone is listed, hidden players too. */
export default async function AdminFishingLeaderboardPage({
  searchParams,
}: {
  searchParams: { tab?: string; mode?: string; period?: string; sort?: string; type?: string; q?: string; days?: string; page?: string }
}) {
  const { supabase } = await requireAdmin()
  const tab = searchParams.tab === 'activity' ? 'activity' : 'board'
  const mode: Mode = searchParams.mode === 'battle' ? 'battle' : 'solo'
  const period: Period = searchParams.period === 'month' || searchParams.period === 'all' ? searchParams.period : 'week'
  const sort = SORTS[mode].some((s) => s.id === searchParams.sort) ? searchParams.sort! : SORTS[mode][0].id
  const type = TYPES.some((t) => t.id === searchParams.type) ? searchParams.type! : 'all'
  const days = DAYS.includes(Number(searchParams.days)) ? Number(searchParams.days) : 7
  const q = (searchParams.q ?? '').trim().toLowerCase().slice(0, 40)
  const page = Math.max(1, Math.floor(Number(searchParams.page) || 1))

  const href = (o: Partial<Record<'tab' | 'mode' | 'period' | 'sort' | 'type' | 'days' | 'page', string>>) => {
    const v = { tab, mode, period, sort, type, days: String(days), page: '1', ...o }
    const p = new URLSearchParams()
    if (v.tab === 'activity') {
      p.set('tab', 'activity')
      if (v.type !== 'all') p.set('type', v.type)
      if (v.days !== '7') p.set('days', v.days)
      if (q) p.set('q', q)
      if (v.page !== '1') p.set('page', v.page)
    } else {
      if (v.mode !== 'solo') p.set('mode', v.mode)
      if (v.period !== 'week') p.set('period', v.period)
      if (o.mode === undefined && v.sort !== SORTS[v.mode as Mode][0].id) p.set('sort', v.sort)
    }
    const s = p.toString()
    return `/admin/fishing/leaderboard${s ? `?${s}` : ''}`
  }

  let board: Board | null = null
  let feed: Feed | null = null
  let failed = false
  if (tab === 'board') {
    const { data, error } = await supabase.rpc('admin_fishing_leaderboard', { p_mode: mode, p_period: period, p_sort: sort, p_limit: 100 })
    board = data as Board | null
    failed = !!error
  } else {
    const { data, error } = await supabase.rpc('admin_fishing_activity', {
      p_type: type, p_search: q || null, p_days: days, p_limit: PER_PAGE, p_offset: (page - 1) * PER_PAGE,
    })
    feed = data as Feed | null
    failed = !!error
  }
  const pages = feed ? Math.max(1, Math.ceil(feed.total / PER_PAGE)) : 1
  const t = board?.totals ?? {}

  return (
    <div>
      <Link href="/admin/fishing" className="text-sm font-semibold text-indigo hover:underline">
        ← Kanji Fishing
      </Link>
      <h1 className="mt-1 font-heading text-2xl text-ink">🏆 Leaderboard &amp; activity</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink/60">
        Only admins see this page. Everyone is listed, also players who hide from the public ranking. Times are Japan time; a
        week starts on Monday.
      </p>

      <div className="mt-4 flex gap-2 border-b border-sand" role="tablist">
        {[
          { id: 'board', label: '🏆 Leaderboard' },
          { id: 'activity', label: '📰 Activity' },
        ].map((x) => (
          <Link
            key={x.id}
            href={href({ tab: x.id })}
            role="tab"
            aria-selected={tab === x.id}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${tab === x.id ? 'border-indigo text-indigo' : 'border-transparent text-ink/60 hover:text-ink'}`}
            data-testid={`fish-lb-tab-${x.id}`}
          >
            {x.label}
          </Link>
        ))}
      </div>

      <div className="mt-4">
        <Notice error={failed ? 'Could not load. Has migration 0037 been run in Supabase?' : undefined} />
      </div>

      {tab === 'board' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Chips items={[{ id: 'solo' as Mode, label: '🎣 Solo' }, { id: 'battle' as Mode, label: '⚔️ Battles' }]} active={mode} href={(id) => href({ mode: id })} label="Game" testid="fish-lb-mode" />
            <Chips items={PERIODS} active={period} href={(id) => href({ period: id })} label="Time" testid="fish-lb-period" />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink/60">Rank by</span>
            <Chips items={SORTS[mode]} active={sort} href={(id) => href({ sort: id })} label="Rank by" testid="fish-lb-sort" />
          </div>

          {board && (
            <>
              <p className="mt-3 text-sm text-ink/60" data-testid="fish-lb-totals">
                {mode === 'solo'
                  ? `${n(t.players)} players · ${n(t.rounds)} rounds · ${n(t.fish)} fish · ${kg(n(t.kg))} kg`
                  : `${n(t.players)} players · ${n(t.battles)} battles · ${n(t.draws)} draws · ${n(t.forfeits)} left early · ${kg(n(t.kg))} kg`}
              </p>
              {board.list.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand" data-testid="fish-lb-none">
                  Nobody has played {mode === 'solo' ? 'a round' : 'a battle'} {period === 'week' ? 'this week' : period === 'month' ? 'this month' : 'yet'}.
                </p>
              ) : (
                <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
                  <table className="w-full min-w-[680px] text-left text-sm" data-testid="fish-lb">
                    <thead className="bg-sand/40 text-xs text-ink/60">
                      <tr>
                        <th className="px-3 py-2">Rank</th>
                        <th className="px-3 py-2">Player</th>
                        {mode === 'solo' ? (
                          <>
                            <th className="px-3 py-2 text-right">kg</th>
                            <th className="px-3 py-2 text-right">Fish</th>
                            <th className="px-3 py-2 text-right">Rounds</th>
                            <th className="px-3 py-2 text-right">✨</th>
                            <th className="px-3 py-2">Biggest fish</th>
                          </>
                        ) : (
                          <>
                            <th className="px-3 py-2 text-right">Wins</th>
                            <th className="px-3 py-2 text-right">Draws</th>
                            <th className="px-3 py-2 text-right">Losses</th>
                            <th className="px-3 py-2 text-right">Win %</th>
                            <th className="px-3 py-2 text-right">kg</th>
                          </>
                        )}
                        <th className="px-3 py-2">Last played</th>
                      </tr>
                    </thead>
                    <tbody>
                      {board.list.map((r) => (
                        <tr key={r.id} className={`border-t border-sand ${r.rank <= 3 ? 'bg-[#FFF9DB]/60' : ''}`} data-testid="fish-lb-row" data-username={r.username} data-rank={r.rank}>
                          <td className="px-3 py-2 font-bold">{medal(r.rank)}</td>
                          <td className="px-3 py-2">
                            <Link href={`/admin/students/${r.id}`} className="inline-flex items-center gap-1.5 font-semibold text-indigo hover:underline">
                              {r.country && <Flag code={r.country} />}
                              {r.username}({r.level ?? '?'})
                            </Link>
                            {r.role !== 'student' && <span className="ml-1 rounded-full bg-sand px-1.5 text-[10px] font-bold uppercase text-ink/60">{r.role}</span>}
                            {r.suspended && <span className="ml-1 rounded-full bg-incorrect/10 px-1.5 text-[10px] font-bold text-incorrect">suspended</span>}
                          </td>
                          {mode === 'solo' ? (
                            <>
                              <td className="px-3 py-2 text-right font-bold">{kg(n(r.kg))}</td>
                              <td className="px-3 py-2 text-right">{n(r.fish)}</td>
                              <td className="px-3 py-2 text-right">
                                {n(r.rounds)}
                                {n(r.game_overs) > 0 && <span className="text-xs text-ink/50"> ({n(r.game_overs)} 💔)</span>}
                              </td>
                              <td className="px-3 py-2 text-right">{n(r.golden)}</td>
                              <td className="px-3 py-2">
                                {r.best_word ? (
                                  <span lang="ja">
                                    {r.best_word} <span className="text-xs text-ink/60">{kg(n(r.best_kg))} kg · {r.best_level}</span>
                                  </span>
                                ) : '—'}
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="px-3 py-2 text-right font-bold">{n(r.wins)}</td>
                              <td className="px-3 py-2 text-right">{n(r.draws)}</td>
                              <td className="px-3 py-2 text-right">
                                {n(r.losses)}
                                {n(r.forfeits) > 0 && <span className="text-xs text-ink/50"> ({n(r.forfeits)} left)</span>}
                              </td>
                              <td className="px-3 py-2 text-right">{n(r.rate)}%</td>
                              <td className="px-3 py-2 text-right">{kg(n(r.kg))}</td>
                            </>
                          )}
                          <td className="px-3 py-2 text-xs text-ink/60">{jst(r.last)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </>
      )}

      {tab === 'activity' && (
        <>
          <AutoRefresh seconds={30} />
          <div className="flex flex-wrap items-center gap-2">
            <Chips items={TYPES} active={type} href={(id) => href({ type: id })} label="Show" testid="fish-act-type" />
            <Chips
              items={DAYS.map((d) => ({ id: String(d), label: d === 1 ? 'Today' : `${d} days` }))}
              active={String(days)}
              href={(id) => href({ days: id })}
              label="Time"
              testid="fish-act-days"
            />
          </div>
          <form className="mt-2 flex gap-2" action="/admin/fishing/leaderboard">
            <input type="hidden" name="tab" value="activity" />
            {type !== 'all' && <input type="hidden" name="type" value={type} />}
            {days !== 7 && <input type="hidden" name="days" value={days} />}
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search username"
              className="min-w-0 flex-1 rounded-lg border border-sand bg-white px-3 py-1.5 text-sm"
              data-testid="fish-act-search"
            />
            <button type="submit" className="rounded-lg bg-indigo px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo/90">
              Search
            </button>
          </form>

          {feed && (
            <>
              <p className="mt-3 text-sm text-ink/60" data-testid="fish-act-total">
                {feed.total} {feed.total === 1 ? 'thing' : 'things'} happened{q ? ` with “${q}”` : ''} · refreshes every 30 s
              </p>
              {feed.list.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand" data-testid="fish-act-none">
                  Nothing yet.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-sand rounded-2xl bg-white ring-1 ring-sand" data-testid="fish-act">
                  {feed.list.map((e, i) => {
                    const x = describe(e)
                    return (
                      <li key={`${e.type}-${e.at}-${i}`} className="flex items-start gap-3 px-3 py-2.5 text-sm" data-testid="fish-act-row" data-type={e.type}>
                        <span className="w-6 shrink-0 text-center text-lg leading-5" aria-hidden>
                          {x.icon}
                        </span>
                        <span className="min-w-0 flex-1 text-ink" lang="mul">
                          {x.text}
                        </span>
                        <span className="shrink-0 text-xs text-ink/50">{jst(e.at)}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
              {pages > 1 && (
                <div className="mt-3 flex items-center justify-between text-sm">
                  {page > 1 ? <Link href={href({ page: String(page - 1) })} className="font-semibold text-indigo">← Newer</Link> : <span />}
                  <span className="text-ink/60">Page {page} of {pages}</span>
                  {page < pages ? <Link href={href({ page: String(page + 1) })} className="font-semibold text-indigo">Older →</Link> : <span />}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
