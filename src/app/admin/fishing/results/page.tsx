import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { kg, type AdminFishingResult, type AdminFishingResults } from '@/lib/fishing'

export const dynamic = 'force-dynamic'

const PER_PAGE = 50
const KINDS = [
  { id: 'all', label: 'All' },
  { id: 'round', label: 'Rounds' },
  { id: 'battle', label: '⚔️ Battles' },
] as const
type Kind = (typeof KINDS)[number]['id']

const jst = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })

function outcome(r: AdminFishingResult) {
  if (r.kind === 'round') {
    return r.game_over ? (
      <span className="rounded-full bg-incorrect/10 px-2 py-0.5 text-xs font-semibold text-incorrect">💔 Game over</span>
    ) : (
      <span className="rounded-full bg-sand px-2 py-0.5 text-xs font-semibold text-ink/70">Time&apos;s up</span>
    )
  }
  const w = r.players.find((p) => p.winner)
  if (r.result === 'draw') return <span className="rounded-full bg-sand px-2 py-0.5 text-xs font-semibold text-ink/70">Draw</span>
  return (
    <span className="rounded-full bg-[#ffd34d]/40 px-2 py-0.5 text-xs font-semibold text-[#7a5200]">
      🏆 {w?.username ?? '—'}
      {r.forfeit ? ' (other left)' : ''}
    </span>
  )
}

/** Admin → Kanji Fishing → Match results (migration 0033): every finished round and battle. */
export default async function AdminFishingResultsPage({ searchParams }: { searchParams: { kind?: string; q?: string; page?: string } }) {
  const { supabase } = await requireAdmin()
  const kind: Kind = searchParams.kind === 'round' || searchParams.kind === 'battle' ? searchParams.kind : 'all'
  const q = (searchParams.q ?? '').trim().slice(0, 40)
  const page = Math.max(1, Math.floor(Number(searchParams.page) || 1))
  const { data, error } = await supabase.rpc('admin_fishing_results', {
    p_kind: kind,
    p_search: q || null,
    p_limit: PER_PAGE,
    p_offset: (page - 1) * PER_PAGE,
  })
  const res = data as AdminFishingResults | null
  const pages = res ? Math.max(1, Math.ceil(res.total / PER_PAGE)) : 1
  const href = (o: { kind?: Kind; page?: number }) => {
    const p = new URLSearchParams()
    const k = o.kind ?? kind
    if (k !== 'all') p.set('kind', k)
    if (q) p.set('q', q)
    if ((o.page ?? 1) > 1) p.set('page', String(o.page))
    const s = p.toString()
    return `/admin/fishing/results${s ? `?${s}` : ''}`
  }

  return (
    <div>
      <Link href="/admin/fishing" className="text-sm font-semibold text-indigo hover:underline">
        ← Kanji Fishing
      </Link>
      <h1 className="mt-1 font-heading text-2xl text-ink">📋 Match results</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink/60">
        Every finished Kanji Fishing round and battle, newest first (Japan time). In a normal round the 2nd wrong fish is game
        over. Credits = what the player paid to play.
      </p>

      <div className="mt-4">
        <Notice error={error ? 'Results could not be loaded. Has migration 0033 been run in Supabase?' : undefined} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-full bg-sand/50 p-1" role="group" aria-label="Show">
          {KINDS.map((k) => (
            <Link
              key={k.id}
              href={href({ kind: k.id })}
              aria-current={kind === k.id ? 'page' : undefined}
              className={`rounded-full px-3 py-1 text-sm font-semibold ${kind === k.id ? 'bg-white text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}
              data-testid={`fish-results-kind-${k.id}`}
            >
              {k.label}
            </Link>
          ))}
        </div>
        <form className="flex flex-1 gap-2" action="/admin/fishing/results">
          {kind !== 'all' && <input type="hidden" name="kind" value={kind} />}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search username"
            className="min-w-0 flex-1 rounded-lg border border-sand bg-white px-3 py-1.5 text-sm"
            data-testid="fish-results-search"
          />
          <button type="submit" className="rounded-lg bg-indigo px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo/90">
            Search
          </button>
        </form>
      </div>

      {res && (
        <>
          <p className="mt-3 text-sm text-ink/60" data-testid="fish-results-total">
            {res.total} {res.total === 1 ? 'result' : 'results'}
            {q ? ` for “${q}”` : ''}
          </p>
          {res.list.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand" data-testid="fish-results-none">
              No games yet.
            </p>
          ) : (
            <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
              <table className="w-full min-w-[720px] text-left text-sm" data-testid="fish-results">
                <thead className="bg-sand/40 text-xs text-ink/60">
                  <tr>
                    <th className="px-3 py-2">When</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Player</th>
                    <th className="px-3 py-2 text-right">Fish</th>
                    <th className="px-3 py-2 text-right">kg</th>
                    <th className="px-3 py-2 text-right">Wrong</th>
                    <th className="px-3 py-2 text-right">Credits</th>
                    <th className="px-3 py-2">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {res.list.map((r) =>
                    r.players.map((p, i) => (
                      <tr
                        key={`${r.id}-${i}`}
                        className={i === 0 ? 'border-t border-sand' : ''}
                        data-testid={i === 0 ? 'fish-results-row' : undefined}
                        data-kind={r.kind}
                      >
                        {i === 0 && (
                          <>
                            <td rowSpan={r.players.length} className="whitespace-nowrap px-3 py-2 align-top text-xs text-ink/60">
                              {jst(r.at)}
                            </td>
                            <td rowSpan={r.players.length} className="whitespace-nowrap px-3 py-2 align-top text-xs">
                              {r.kind === 'battle' ? '⚔️ Battle' : '🎣 Round'} · {r.level === 'ALL' ? 'All levels' : r.level}
                            </td>
                          </>
                        )}
                        <td className="px-3 py-1.5">
                          <Link href={`/u/${encodeURIComponent(p.username)}`} className={`hover:underline ${p.winner ? 'font-bold text-ink' : 'text-indigo'}`}>
                            {p.winner ? '🏆 ' : ''}
                            {p.username}
                          </Link>
                        </td>
                        <td className="px-3 py-1.5 text-right">{p.fish}</td>
                        <td className="px-3 py-1.5 text-right font-semibold">{kg(p.kg)}</td>
                        <td className="px-3 py-1.5 text-right">{p.wrong ?? '—'}</td>
                        <td className="px-3 py-1.5 text-right">{p.credits ? `−${p.credits}` : '0'}</td>
                        {i === 0 && (
                          <td rowSpan={r.players.length} className="px-3 py-2 align-top">
                            {outcome(r)}
                          </td>
                        )}
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          )}
          {pages > 1 && (
            <div className="mt-3 flex items-center justify-between text-sm" data-testid="fish-results-pages">
              {page > 1 ? (
                <Link href={href({ page: page - 1 })} className="font-semibold text-indigo hover:underline">
                  ← Newer
                </Link>
              ) : (
                <span />
              )}
              <span className="text-ink/60">
                Page {page} of {pages}
              </span>
              {page < pages ? (
                <Link href={href({ page: page + 1 })} className="font-semibold text-indigo hover:underline">
                  Older →
                </Link>
              ) : (
                <span />
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
