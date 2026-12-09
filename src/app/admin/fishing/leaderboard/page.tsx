import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { Flag } from '@/components/flag'
import { AutoRefresh } from '@/components/dashboard/auto-refresh'
import { kg } from '@/lib/fishing'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES, type DictKey, type Lang } from '@/lib/i18n'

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
type T = ReturnType<typeof getT>
/** A feed line; repeated feeds of the same fish in a row are merged into one (times = how many). */
type Line = Ev & { times: number }

// labels are dictionary keys (translated in the page)
const PERIODS: { id: Period; label: DictKey }[] = [
  { id: 'week', label: 'alb.week' },
  { id: 'month', label: 'alb.month' },
  { id: 'all', label: 'alb.allTime' },
]
const SORTS: Record<Mode, { id: string; label: DictKey }[]> = {
  solo: [
    { id: 'kg', label: 'alb.sKg' },
    { id: 'fish', label: 'alb.sFish' },
    { id: 'rounds', label: 'afr.kindRound' },
    { id: 'golden', label: 'alb.sGolden' },
    { id: 'best', label: 'alb.sBest' },
  ],
  battle: [
    { id: 'wins', label: 'alb.sWins' },
    { id: 'played', label: 'alb.sPlayed' },
    { id: 'kg', label: 'alb.sKg' },
    { id: 'rate', label: 'alb.sRate' },
  ],
}
const TYPES: { id: string; label: DictKey }[] = [
  { id: 'all', label: 'adm.all' },
  { id: 'solo', label: 'alb.solo' },
  { id: 'battle', label: 'afr.kindBattle' },
  { id: 'golden', label: 'alb.sGolden' },
  { id: 'species', label: 'alb.tSpecial' },
  { id: 'aquarium', label: 'alb.tAquarium' },
  { id: 'pass', label: 'alb.tPasses' },
]
const tr = <I extends { label: DictKey }>(t: T, items: I[]) => items.map((i) => ({ ...i, label: t(i.label) }))
const DAYS = [1, 7, 30]
const PER_PAGE = 100

const jst = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleString(LOCALES[lang], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })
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

const STATUS: Record<string, DictKey> = {
  declined: 'alb.e.st.declined', expired: 'alb.e.st.expired', cancelled: 'alb.e.st.cancelled',
  pending: 'alb.e.st.pending', given: 'alb.e.st.given',
}
const RARITY: Record<string, DictKey> = {
  common: 'adm.rar.common', rare: 'adm.rar.rare', epic: 'adm.rar.epic', legendary: 'adm.rar.legendary',
}
const status = (t: T, s: unknown) => (STATUS[String(s)] ? t(STATUS[String(s)]) : String(s ?? ''))

/** Merge feeds of the same fish by the same person that follow each other into one line (credits added up). */
function mergeFeeds(list: Ev[]): Line[] {
  const out: Line[] = []
  for (const e of list) {
    const last = out[out.length - 1]
    if (e.type === 'aquarium_feed' && last?.type === 'aquarium_feed' && last.username === e.username && last.d.word === e.d.word) {
      last.times += 1
      last.d = { ...last.d, credits: n(last.d.credits) + n(e.d.credits) }
    } else out.push({ ...e, times: 1 })
  }
  return out
}

/** One line of the activity feed, in the page language. */
function describe(e: Line, t: T, lang: Lang): { icon: string; text: string } {
  const d = e.d
  const u = e.username
  const word = String(d.word ?? '')
  switch (e.type) {
    case 'round':
      return { icon: d.game_over ? '💔' : '🎣', text: t('alb.e.round', { u, fish: n(d.fish), kg: kg(n(d.kg)) }) + (d.game_over ? t('alb.e.gameOver') : '') }
    case 'record':
      return { icon: '🏆', text: t('alb.e.record', { u, word, kg: kg(n(d.kg)), before: kg(n(d.before)) }) }
    case 'golden':
      return { icon: '✨', text: t('alb.e.golden', { u, word, level: String(d.level ?? ''), kg: kg(n(d.kg)) }) + (d.battle ? t('alb.e.inBattle') : '') }
    case 'battle': {
      const score = `${kg(n(d.kg1))} – ${kg(n(d.kg2))} kg`
      const o = e.other ?? '—'
      if (d.result === 'draw') return { icon: '🤝', text: t('alb.e.draw', { u, o, score }) }
      return { icon: '⚔️', text: t('alb.e.won', { u, o, w: String(d.winner ?? '—'), score }) + (d.result === 'forfeit' ? t('alb.e.forfeit') : '') }
    }
    case 'battle_off':
      return { icon: '✉️', text: t('alb.e.invite', { u, o: e.other ?? '—', status: status(t, d.status) }) }
    case 'species': {
      const rarity = RARITY[String(d.rarity)] ? t(RARITY[String(d.rarity)]) : String(d.rarity ?? '')
      return { icon: '🐉', text: t('alb.e.species', { u, rarity, name: String(d.name ?? '') }) + (n(d.credits) ? t('alb.e.bonus', { n: n(d.credits) }) : '') }
    }
    case 'aquarium_add':
      return { icon: '🐠', text: t(d.creature ? 'alb.e.aqAddCreature' : 'alb.e.aqAdd', { u, word }) }
    case 'aquarium_feed':
      return {
        icon: '🍤',
        text: e.times > 1 ? t('alb.e.aqFeedMany', { u, word, times: e.times, n: n(d.credits) }) : t('alb.e.aqFeed', { u, word, n: n(d.credits) }),
      }
    case 'aquarium_sold':
      return { icon: '💰', text: t('alb.e.aqSold', { u, word, n: n(d.credits) }) }
    case 'aquarium_died':
      return { icon: '🪦', text: t('alb.e.aqDied', { u, word, n: n(d.feeds) }) }
    case 'pass_ask':
      return { icon: '🙋', text: t('alb.e.passAsk', { u, status: status(t, d.status) }) }
    case 'pass_given':
      return { icon: '🎫', text: t('alb.e.passGiven', { u, date: jst(String(d.until), lang) }) + (e.other ? t('alb.e.from', { o: e.other }) : '') }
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
  const t = getT()
  const lang = getLang()
  const tab = searchParams.tab === 'activity' ? 'activity' : 'board'
  const mode: Mode = searchParams.mode === 'battle' ? 'battle' : 'solo'
  const period: Period = searchParams.period === 'month' || searchParams.period === 'all' ? searchParams.period : 'week'
  const sort = SORTS[mode].some((s) => s.id === searchParams.sort) ? searchParams.sort! : SORTS[mode][0].id
  const type = TYPES.some((x) => x.id === searchParams.type) ? searchParams.type! : 'all'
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
  const tot = board?.totals ?? {}

  return (
    <div>
      <Link href="/admin/fishing" className="text-sm font-semibold text-indigo hover:underline">
        ← {t('anav.fishing')}
      </Link>
      <h1 className="mt-1 font-heading text-2xl text-ink">{t('af.lbLink')}</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink/60">
        {t('alb.intro')}
      </p>

      <div className="mt-4 flex gap-2 border-b border-sand" role="tablist">
        {[
          { id: 'board', label: t('alb.tabBoard') },
          { id: 'activity', label: t('alb.tabActivity') },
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
        <Notice error={failed ? t('alb.loadError') : undefined} />
      </div>

      {tab === 'board' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Chips items={[{ id: 'solo' as Mode, label: t('alb.solo') }, { id: 'battle' as Mode, label: t('afr.kindBattle') }]} active={mode} href={(id) => href({ mode: id })} label={t('alb.game')} testid="fish-lb-mode" />
            <Chips items={tr(t, PERIODS)} active={period} href={(id) => href({ period: id })} label={t('alb.time')} testid="fish-lb-period" />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink/60">{t('alb.rankBy')}</span>
            <Chips items={tr(t, SORTS[mode])} active={sort} href={(id) => href({ sort: id })} label={t('alb.rankBy')} testid="fish-lb-sort" />
          </div>

          {board && (
            <>
              <p className="mt-3 text-sm text-ink/60" data-testid="fish-lb-totals">
                {mode === 'solo'
                  ? t('alb.totalsSolo', { players: n(tot.players), rounds: n(tot.rounds), fish: n(tot.fish), kg: kg(n(tot.kg)) })
                  : t('alb.totalsBattle', { players: n(tot.players), battles: n(tot.battles), draws: n(tot.draws), forfeits: n(tot.forfeits), kg: kg(n(tot.kg)) })}
              </p>
              {board.list.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand" data-testid="fish-lb-none">
                  {t(mode === 'solo' ? 'alb.noneSolo' : 'alb.noneBattle')}
                </p>
              ) : (
                <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
                  <table className="w-full min-w-[680px] text-left text-sm" data-testid="fish-lb">
                    <thead className="bg-sand/40 text-xs text-ink/60">
                      <tr>
                        <th className="px-3 py-2">{t('alb.thRank')}</th>
                        <th className="px-3 py-2">{t('afr.thPlayer')}</th>
                        {mode === 'solo' ? (
                          <>
                            <th className="px-3 py-2 text-right">kg</th>
                            <th className="px-3 py-2 text-right">{t('afr.thFish')}</th>
                            <th className="px-3 py-2 text-right">{t('afr.kindRound')}</th>
                            <th className="px-3 py-2 text-right">✨</th>
                            <th className="px-3 py-2">{t('alb.sBest')}</th>
                          </>
                        ) : (
                          <>
                            <th className="px-3 py-2 text-right">{t('alb.sWins')}</th>
                            <th className="px-3 py-2 text-right">{t('alb.thDraws')}</th>
                            <th className="px-3 py-2 text-right">{t('alb.thLosses')}</th>
                            <th className="px-3 py-2 text-right">{t('alb.sRate')}</th>
                            <th className="px-3 py-2 text-right">kg</th>
                          </>
                        )}
                        <th className="px-3 py-2">{t('alb.thLast')}</th>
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
                            {r.role !== 'student' && <span className="ml-1 rounded-full bg-sand px-1.5 text-[10px] font-bold uppercase text-ink/60">{r.role === 'teacher' || r.role === 'admin' ? t(`adm.role.${r.role}`) : r.role}</span>}
                            {r.suspended && <span className="ml-1 rounded-full bg-incorrect/10 px-1.5 text-[10px] font-bold text-incorrect">{t('alb.suspended')}</span>}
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
                                {n(r.forfeits) > 0 && <span className="text-xs text-ink/50"> {t('alb.leftN', { n: n(r.forfeits) })}</span>}
                              </td>
                              <td className="px-3 py-2 text-right">{n(r.rate)}%</td>
                              <td className="px-3 py-2 text-right">{kg(n(r.kg))}</td>
                            </>
                          )}
                          <td className="px-3 py-2 text-xs text-ink/60">{jst(r.last, lang)}</td>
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
            <Chips items={tr(t, TYPES)} active={type} href={(id) => href({ type: id })} label={t('adm.show')} testid="fish-act-type" />
            <Chips
              items={DAYS.map((d) => ({ id: String(d), label: d === 1 ? t('alb.today') : t('adm.daysN', { n: d }) }))}
              active={String(days)}
              href={(id) => href({ days: id })}
              label={t('alb.time')}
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
              placeholder={t('adm.searchUser')}
              className="min-w-0 flex-1 rounded-lg border border-sand bg-white px-3 py-1.5 text-sm"
              data-testid="fish-act-search"
            />
            <button type="submit" className="rounded-lg bg-indigo px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo/90">
              {t('adm.search')}
            </button>
          </form>

          {feed && (
            <>
              <p className="mt-3 text-sm text-ink/60" data-testid="fish-act-total">
                {t('alb.actTotal', { n: feed.total })}
                {q ? t('alb.actWith', { q }) : ''}
                {t('alb.refresh')}
              </p>
              {feed.list.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand" data-testid="fish-act-none">
                  {t('alb.nothing')}
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-sand rounded-2xl bg-white ring-1 ring-sand" data-testid="fish-act">
                  {mergeFeeds(feed.list).map((e, i) => {
                    const x = describe(e, t, lang)
                    return (
                      <li key={`${e.type}-${e.at}-${i}`} className="flex items-start gap-3 px-3 py-2.5 text-sm" data-testid="fish-act-row" data-type={e.type} data-times={e.times}>
                        <span className="w-6 shrink-0 text-center text-lg leading-5" aria-hidden>
                          {x.icon}
                        </span>
                        <span className="min-w-0 flex-1 text-ink" lang="mul">
                          {x.text}
                        </span>
                        <span className="shrink-0 text-xs text-ink/50">{jst(e.at, lang)}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
              {pages > 1 && (
                <div className="mt-3 flex items-center justify-between text-sm">
                  {page > 1 ? <Link href={href({ page: String(page - 1) })} className="font-semibold text-indigo">{t('adm.newer')}</Link> : <span />}
                  <span className="text-ink/60">{t('adm.page', { page, pages })}</span>
                  {page < pages ? <Link href={href({ page: String(page + 1) })} className="font-semibold text-indigo">{t('adm.older')}</Link> : <span />}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
