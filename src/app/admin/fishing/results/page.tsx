import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES, type Lang } from '@/lib/i18n'
import { kg, type AdminFishingResult, type AdminFishingResults } from '@/lib/fishing'

export const dynamic = 'force-dynamic'

const PER_PAGE = 50
const KINDS = [
  { id: 'all', label: 'adm.all' },
  { id: 'round', label: 'afr.kindRound' },
  { id: 'battle', label: 'afr.kindBattle' },
] as const
type Kind = (typeof KINDS)[number]['id']
type T = ReturnType<typeof getT>

const jst = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleString(LOCALES[lang], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })

function outcome(r: AdminFishingResult, t: T) {
  if (r.kind === 'round') {
    return r.game_over ? (
      <span className="rounded-full bg-incorrect/10 px-2 py-0.5 text-xs font-semibold text-incorrect">{t('afr.gameOver')}</span>
    ) : (
      <span className="rounded-full bg-sand px-2 py-0.5 text-xs font-semibold text-ink/70">{t('afr.timeUp')}</span>
    )
  }
  const w = r.players.find((p) => p.winner)
  if (r.result === 'draw') return <span className="rounded-full bg-sand px-2 py-0.5 text-xs font-semibold text-ink/70">{t('afr.draw')}</span>
  return (
    <span className="rounded-full bg-[#ffd34d]/40 px-2 py-0.5 text-xs font-semibold text-[#7a5200]">
      🏆 {w?.username ?? '—'}
      {r.forfeit ? t('afr.otherLeft') : ''}
    </span>
  )
}

/** Admin → Kanji Fishing → Match results (migration 0033): every finished round and battle. */
export default async function AdminFishingResultsPage({ searchParams }: { searchParams: { kind?: string; q?: string; page?: string } }) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const lang = getLang()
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
        ← {t('anav.fishing')}
      </Link>
      <h1 className="mt-1 font-heading text-2xl text-ink">{t('af.resultsLink')}</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink/60">
        {t('afr.intro')}
      </p>

      <div className="mt-4">
        <Notice error={error ? t('afr.loadError') : undefined} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-full bg-sand/50 p-1" role="group" aria-label={t('adm.show')}>
          {KINDS.map((k) => (
            <Link
              key={k.id}
              href={href({ kind: k.id })}
              aria-current={kind === k.id ? 'page' : undefined}
              className={`rounded-full px-3 py-1 text-sm font-semibold ${kind === k.id ? 'bg-white text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}
              data-testid={`fish-results-kind-${k.id}`}
            >
              {t(k.label)}
            </Link>
          ))}
        </div>
        <form className="flex flex-1 gap-2" action="/admin/fishing/results">
          {kind !== 'all' && <input type="hidden" name="kind" value={kind} />}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={t('adm.searchUser')}
            className="min-w-0 flex-1 rounded-lg border border-sand bg-white px-3 py-1.5 text-sm"
            data-testid="fish-results-search"
          />
          <button type="submit" className="rounded-lg bg-indigo px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo/90">
            {t('adm.search')}
          </button>
        </form>
      </div>

      {res && (
        <>
          <p className="mt-3 text-sm text-ink/60" data-testid="fish-results-total">
            {t(res.total === 1 ? 'afr.total1' : 'afr.totalN', { n: res.total })}
            {q ? t('afr.forQ', { q }) : ''}
          </p>
          {res.list.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand" data-testid="fish-results-none">
              {t('afr.none')}
            </p>
          ) : (
            <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
              <table className="w-full min-w-[720px] text-left text-sm" data-testid="fish-results">
                <thead className="bg-sand/40 text-xs text-ink/60">
                  <tr>
                    <th className="px-3 py-2">{t('afr.thWhen')}</th>
                    <th className="px-3 py-2">{t('afr.thType')}</th>
                    <th className="px-3 py-2">{t('afr.thPlayer')}</th>
                    <th className="px-3 py-2 text-right">{t('afr.thFish')}</th>
                    <th className="px-3 py-2 text-right">kg</th>
                    <th className="px-3 py-2 text-right">{t('afr.thWrong')}</th>
                    <th className="px-3 py-2 text-right">{t('afr.thCredits')}</th>
                    <th className="px-3 py-2">{t('afr.thResult')}</th>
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
                              {jst(r.at, lang)}
                            </td>
                            <td rowSpan={r.players.length} className="whitespace-nowrap px-3 py-2 align-top text-xs">
                              {r.kind === 'battle' ? t('afr.battle') : t('afr.round')} · {r.level === 'ALL' ? t('afr.allLevels') : r.level}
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
                            {outcome(r, t)}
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
                  {t('adm.newer')}
                </Link>
              ) : (
                <span />
              )}
              <span className="text-ink/60">
                {t('adm.page', { page, pages })}
              </span>
              {page < pages ? (
                <Link href={href({ page: page + 1 })} className="font-semibold text-indigo hover:underline">
                  {t('adm.older')}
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
