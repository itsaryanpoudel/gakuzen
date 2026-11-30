import Link from 'next/link'
import { getLang, getT } from '@/lib/i18n-server'
import { getSessionUser } from '@/lib/auth'
import { LOCALES } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'
import { AutoRefresh } from './auto-refresh'
import { liveText, type TT } from './staff-dashboard'
import { RoleChip } from './role-chip'
import type { LiveItem } from '@/lib/staff-dashboard'

const DAYS = [1, 7, 30] as const
const KINDS = [
  { key: null, emoji: '', label: 'sd.act.all' },
  { key: 'quiz', emoji: '📝', label: 'sd.act.k.quiz' },
  { key: 'badge', emoji: '🏅', label: 'sd.act.k.badge' },
  { key: 'joined', emoji: '✨', label: 'sd.act.k.joined' },
  { key: 'cards', emoji: '🎴', label: 'sd.act.k.cards' },
  { key: 'ok', emoji: '👀', label: 'sd.act.k.ok' },
] as const

interface ActivityData {
  role: string
  preview: boolean
  scope: 'all' | 'classes'
  days: number
  kind: string | null
  items: LiveItem[]
  has_more: boolean
}

/**
 * Live activity — the "See all" page (admins: /admin/activity, teachers:
 * /teacher/activity). Everything in the last day / 7 / 30 days, newest
 * first, 50 at a time, with the role next to every username. The same
 * people rule as the dashboard (staff_activity in the database). A floating
 * button goes straight back to the dashboard.
 */
export async function ActivityPage({
  path,
  dashboardHref,
  days,
  kind,
  before,
  viewAs = null,
}: {
  path: string
  dashboardHref: string
  days: number
  kind: string | null
  before: string | null
  viewAs?: string | null
}) {
  const { supabase } = await getSessionUser()
  const t = getT() as unknown as TT
  const lang = getLang()
  const period = (DAYS as readonly number[]).includes(days) ? days : 7
  const k = KINDS.some((x) => x.key === kind) ? kind : null
  const b = before && !Number.isNaN(Date.parse(before)) ? new Date(before).toISOString() : null
  const { data, error } = await supabase.rpc('staff_activity', { p_days: period, p_kind: k, p_before: b, p_view_as: viewAs })

  const href = (o: { days?: number; kind?: string | null; before?: string | null }) => {
    const q = new URLSearchParams()
    q.set('days', String(o.days ?? period))
    const kk = o.kind === undefined ? k : o.kind
    if (kk) q.set('kind', kk)
    if (o.before) q.set('before', o.before)
    return `${path}?${q.toString()}`
  }
  const tokyoDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Tokyo' })
  const today = tokyoDay(new Date().toISOString())
  const yesterday = tokyoDay(new Date(Date.now() - 86400000).toISOString())
  const dayHeading = (day: string) =>
    day === today
      ? t('sd.act.today')
      : day === yesterday
        ? t('sd.act.yesterday')
        : new Date(`${day}T00:00:00+09:00`).toLocaleDateString(LOCALES[lang], { timeZone: 'Asia/Tokyo', weekday: 'short', day: 'numeric', month: 'short' })
  const time = (iso: string) => new Date(iso).toLocaleTimeString(LOCALES[lang], { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' })

  const a = data as ActivityData | null
  const groups: { day: string; items: LiveItem[] }[] = []
  for (const e of a?.items ?? []) {
    const day = tokyoDay(e.at)
    if (groups[groups.length - 1]?.day !== day) groups.push({ day, items: [] })
    groups[groups.length - 1].items.push(e)
  }
  const chip = (on: boolean) =>
    `inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
      on ? 'bg-navy text-white shadow-sm' : 'bg-white text-ink/70 ring-1 ring-sand hover:bg-paper'
    }`

  return (
    <div className="pb-24" data-testid="activity-page">
      {!b && <AutoRefresh seconds={60} />}
      <h1 className="font-heading text-2xl text-ink">⚡ {t('sd.live')}</h1>
      <p className="mt-1 text-sm text-ink/55">
        {a?.scope === 'classes' ? t('sd.act.subClasses') : t('sd.act.sub')}
        {a?.preview ? ` · ${t('sd.act.preview')}` : ''}
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5" aria-label={t('sd.title')}>
        {DAYS.map((d) => (
          <Link key={d} href={href({ days: d })} className={chip(d === period)} aria-current={d === period ? 'true' : undefined} data-testid={`act-days-${d}`}>
            {t(`sd.period.${d}`)}
          </Link>
        ))}
      </div>
      <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {KINDS.map((x) => (
          <Link
            key={x.key ?? 'all'}
            href={href({ kind: x.key })}
            className={chip(x.key === k)}
            aria-current={x.key === k ? 'true' : undefined}
            data-testid={`act-kind-${x.key ?? 'all'}`}
          >
            {x.emoji && <span aria-hidden>{x.emoji}</span>}
            {t(x.label)}
          </Link>
        ))}
      </div>

      {error ? (
        <p className="mt-6 rounded-xl bg-incorrect/5 px-4 py-3 text-sm text-incorrect" data-testid="act-error">
          {error.message.includes('not_allowed') ? t('sd.act.off') : friendlyError(error)}
        </p>
      ) : groups.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-white p-4 text-sm text-ink/55 ring-1 ring-sand" data-testid="act-empty">
          {t('sd.act.none')}
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {groups.map((g) => (
            <section key={g.day}>
              <h2 className="sticky top-[var(--header-h,4.5rem)] z-10 -mx-1 bg-paper/90 px-1 py-1 text-xs font-bold uppercase tracking-wide text-ink/50 backdrop-blur">
                {dayHeading(g.day)}
              </h2>
              <ul className="divide-y divide-sand/50 rounded-2xl bg-white px-3 shadow-sm ring-1 ring-sand">
                {g.items.map((e, i) => {
                  const x = liveText(e, t)
                  return (
                    <li key={`${e.at}-${i}`} className="flex items-center gap-2 py-2 text-[13px]" data-testid="act-row" data-kind={e.kind}>
                      <span className="w-11 shrink-0 text-[11px] tabular-nums text-ink/45">{time(e.at)}</span>
                      <span aria-hidden className="w-5 shrink-0 text-center">
                        {x.emoji}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <b className="font-semibold text-ink">{e.username}</b>
                        <RoleChip role={e.role} name={e.role_name} t={t} />
                        <span className="min-w-0 text-ink/70">{x.text}</span>
                      </span>
                      {x.tag && <span className="shrink-0 text-xs font-bold text-ink/60">{x.tag}</span>}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {a && (b || a.has_more) && (
        <div className="mt-5 flex items-center justify-between text-sm font-semibold">
          {b ? (
            <Link href={href({})} className="text-indigo" data-testid="act-newest">
              ← {t('sd.act.newest')}
            </Link>
          ) : (
            <span />
          )}
          {a.has_more && (
            <Link href={href({ before: a.items[a.items.length - 1].at })} className="text-indigo" data-testid="act-older">
              {t('sd.act.older')} →
            </Link>
          )}
        </div>
      )}

      {/* Floating: straight back to the dashboard (above the phone tab bar) */}
      <Link
        href={dashboardHref}
        className="fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex items-center gap-2 rounded-full bg-navy px-4 py-3 text-sm font-bold text-white shadow-lg shadow-navy/30 transition hover:bg-indigo active:scale-95 xl:bottom-8 xl:right-8"
        data-testid="act-back"
      >
        <span aria-hidden>←</span>
        {t('sd.act.back')}
      </Link>
    </div>
  )
}
