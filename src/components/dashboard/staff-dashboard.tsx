import Image from 'next/image'
import Link from 'next/link'
import { getSessionUser } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LANG_LABELS, LOCALES, isLang, type DictKey } from '@/lib/i18n'
import { categoryLabel, scopeLabel } from '@/lib/labels'
import { countryName } from '@/lib/countries'
import { friendlyError } from '@/lib/errors'
import { Flag } from '@/components/flag'
import { AutoRefresh } from './auto-refresh'
import { PERIODS, badgeTitle, roleLabel, type DashboardData, type LiveItem, type Stat } from '@/lib/staff-dashboard'

export type TT = (key: string, values?: Record<string, string | number>) => string

const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const
const CATS = ['kanji', 'vocabulary', 'grammar'] as const
const LEVEL_COLOR: Record<string, string> = {
  N5: '#0CA678',
  N4: '#1C7ED6',
  N3: '#E8590C',
  N2: '#7048E8',
  N1: '#D6336C',
  none: '#ADB5BD',
}

const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString('en-US')

/** Accuracy colour: green (strong) → amber → red (needs work). */
function heat(p: number) {
  if (p >= 75) return '#16A673'
  if (p >= 65) return '#69B86B'
  if (p >= 55) return '#F5A524'
  if (p >= 48) return '#EF7D3C'
  return '#E5484D'
}

/** A tiny trend line (no chart library). */
function Sparkline({ values, color }: { values: (number | null)[]; color: string }) {
  const w = 64
  const h = 22
  const nums = values.map((v) => (typeof v === 'number' ? v : null))
  const real = nums.filter((v): v is number => v !== null)
  if (real.length < 2) return <span className="inline-block h-[22px] w-16" aria-hidden />
  const min = Math.min(...real)
  const max = Math.max(...real)
  const range = max - min || 1
  const step = w / Math.max(1, nums.length - 1)
  const pts: string[] = []
  nums.forEach((v, i) => {
    if (v !== null) pts.push(`${(i * step).toFixed(1)},${(h - 3 - ((v - min) / range) * (h - 6)).toFixed(1)}`)
  })
  const last = pts[pts.length - 1].split(',')
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0" aria-hidden>
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="2.3" fill={color} />
    </svg>
  )
}

/** The person's role, next to their username. */
export function RoleChip({ role, name, t, dark = false }: { role: string; name: string | null; t: TT; dark?: boolean }) {
  const tone = dark
    ? 'bg-white/15 text-white ring-1 ring-white/25'
    : role === 'admin'
      ? 'bg-vermillion/15 text-[#C2410C]'
      : role === 'teacher'
        ? 'bg-mint/15 text-[#087F5B]'
        : role === 'student'
          ? 'bg-sky/15 text-[#1864AB]'
          : 'bg-grape/15 text-grape'
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-px text-[10px] font-bold leading-4 ${tone}`}
      data-testid="sd-role-chip"
      data-role={role}
    >
      {roleLabel(role, name, t as (k: DictKey) => string)}
    </span>
  )
}

function Box({
  id,
  title,
  sub,
  children,
  className = '',
}: {
  id: string
  title: string
  sub?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand sm:p-3.5 ${className}`} data-testid={`sd-box-${id}`}>
      <h2 className="mb-2 flex items-baseline justify-between gap-2 text-[13px] font-bold text-ink">
        <span>{title}</span>
        {sub && <span className="truncate text-[10.5px] font-normal text-ink/45">{sub}</span>}
      </h2>
      {children}
    </section>
  )
}

function Change({ s, t, accuracy = false }: { s: Stat; t: TT; accuracy?: boolean }) {
  if (s.p === undefined) return null
  const v = s.v ?? 0
  const p = s.p ?? 0
  if (accuracy) {
    if (s.v === null || s.p === null) return <span className="text-[10px] text-ink/35">—</span>
    const d = Math.round((v - p) * 10) / 10
    return (
      <span className={`text-[10px] font-semibold ${d >= 0 ? 'text-correct' : 'text-incorrect'}`}>
        {d >= 0 ? '▲' : '▼'} {t('sd.pts', { n: Math.abs(d) })}
      </span>
    )
  }
  if (p === 0) return <span className="text-[10px] font-semibold text-ink/40">{v > 0 ? `▲ ${t('sd.newChange')}` : '—'}</span>
  const pct = Math.round(((v - p) / p) * 100)
  return (
    <span className={`text-[10px] font-semibold ${pct >= 0 ? 'text-correct' : 'text-incorrect'}`}>
      {pct >= 0 ? '▲' : '▼'} {Math.abs(pct)}%
    </span>
  )
}

function ago(at: string, now: string, t: TT) {
  const m = Math.max(0, Math.round((new Date(now).getTime() - new Date(at).getTime()) / 60000))
  if (m < 1) return t('sd.ago.now')
  if (m < 60) return t('sd.ago.m', { n: m })
  if (m < 60 * 24) return t('sd.ago.h', { n: Math.floor(m / 60) })
  return t('sd.ago.d', { n: Math.floor(m / 1440) })
}

export function liveText(e: LiveItem, t: TT): { emoji: string; text: string; tag?: string } {
  const d = e.d ?? {}
  switch (e.kind) {
    case 'quiz': {
      const what =
        d.mode === 'notebook'
          ? t('nav.notebook')
          : `${scopeLabel(d.scope ?? '', t as (k: DictKey) => string)} ${categoryLabel(d.category ?? '', t as (k: DictKey) => string)}`
      return {
        emoji: '📝',
        text: t('sd.ev.quiz', { what }),
        tag: `${d.correct ?? 0}/${d.total ?? 0}`,
      }
    }
    case 'badge': {
      const b = badgeTitle(d.badge ?? '')
      return {
        emoji: '🏅',
        text: t('sd.ev.badge', { badge: t(b.key, b.values) }),
      }
    }
    case 'joined':
      return { emoji: '✨', text: t('sd.ev.joined') }
    case 'joined_class':
      return {
        emoji: '🏫',
        text: t('sd.ev.joinedClass', { class: d.class ?? '' }),
      }
    case 'cards':
      return { emoji: '🎴', text: t('sd.ev.cards', { n: d.n ?? 0 }) }
    default:
      return { emoji: '👀', text: t('sd.ev.ok', { title: d.title ?? '' }) }
  }
}

function MiniBars({ title, values, days, color, t }: { title: string; values: number[]; days: string[]; color: string; t: TT }) {
  const max = Math.max(1, ...values)
  const total = values.reduce((a, b) => a + b, 0)
  return (
    <div>
      <p className="flex justify-between text-[11px] font-semibold text-ink/70">
        <span>{title}</span>
        <span className="font-normal text-ink/45">{t('sd.ch.total', { n: fmt(total) })}</span>
      </p>
      <div className="mt-1 flex h-14 items-end gap-[2px]" role="img" aria-label={title}>
        {values.map((v, i) => (
          <span
            key={days[i]}
            title={`${days[i]}: ${v}`}
            className="block flex-1 rounded-t-[2px]"
            style={{
              height: `${(v / max) * 100}%`,
              minHeight: v ? 2 : 0,
              background: color,
              opacity: i === values.length - 1 ? 1 : 0.7,
            }}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * The dashboard for admins, teachers and other staff roles. Shows only the
 * boxes the role may see (Admin → Dashboard settings), counted from the
 * people it may see — both decided by the database (staff_dashboard).
 */
export async function StaffDashboard({ days, basePath, viewAs = null }: { days: number; basePath: string; viewAs?: string | null }) {
  const { supabase } = await getSessionUser()
  const t = getT() as unknown as TT
  const lang = getLang()
  const period = (PERIODS as readonly number[]).includes(days) ? days : 1
  const { data, error } = await supabase.rpc('staff_dashboard', {
    p_days: period,
    p_view_as: viewAs,
  })
  if (error || !data) {
    return <p className="rounded-xl bg-incorrect/5 px-4 py-3 text-sm text-incorrect">{friendlyError(error ?? { message: 'not_set_up' })}</p>
  }
  const d = data as DashboardData
  const on = new Set(d.widgets)
  const isAdmin = d.scope === 'all'
  const now = d.generated_at
  const hour = Number(
    new Date(now).toLocaleString('en-US', {
      timeZone: 'Asia/Tokyo',
      hour: 'numeric',
      hour12: false,
    }),
  )
  const greeting = hour >= 5 && hour < 12 ? t('sd.morning') : hour >= 12 && hour < 18 ? t('sd.afternoon') : t('sd.evening')
  const dateText = new Date(now).toLocaleDateString(LOCALES[lang], {
    timeZone: 'Asia/Tokyo',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
  const periodLabel = t(`sd.period.${period}`)
  const n = d.numbers

  const tiles: {
    key: string
    emoji: string
    label: string
    s?: Stat
    color: string
    value: string
    extra?: React.ReactNode
  }[] = n
    ? [
        {
          key: 'students',
          emoji: '👥',
          label: t('sd.tile.students'),
          s: n.students,
          color: '#2F5BD3',
          value: fmt(n.students.v),
          extra: <span className="text-[10px] font-semibold text-correct">{t('sd.tile.new', { n: fmt(n.students.new) })}</span>,
        },
        {
          key: 'active',
          emoji: '🟢',
          label: t('sd.tile.active'),
          s: n.active,
          color: '#16A673',
          value: fmt(n.active.v),
        },
        {
          key: 'quizzes',
          emoji: '📝',
          label: t('sd.tile.quizzes'),
          s: n.quizzes,
          color: '#7048E8',
          value: fmt(n.quizzes.v),
        },
        {
          key: 'answers',
          emoji: '✍️',
          label: t('sd.tile.answers'),
          s: n.answers,
          color: '#3B9EFF',
          value: fmt(n.answers.v),
        },
        {
          key: 'accuracy',
          emoji: '🎯',
          label: t('sd.tile.accuracy'),
          s: n.accuracy,
          color: '#F76B5B',
          value: n.accuracy.v === null ? '—' : `${Math.round(n.accuracy.v ?? 0)}%`,
        },
        {
          key: 'cards',
          emoji: '🎴',
          label: t('sd.tile.cards'),
          s: n.cards,
          color: '#E8590C',
          value: fmt(n.cards.v),
        },
        {
          key: 'badges',
          emoji: '🏅',
          label: t('sd.tile.badges'),
          s: n.badges,
          color: '#F5A524',
          value: fmt(n.badges.v),
        },
        {
          key: 'streak',
          emoji: '🔥',
          label: t('sd.tile.streak'),
          color: '#E8590C',
          value: fmt(n.streak?.v ?? 0),
          extra: <span className="text-[10px] text-ink/45">{t('sd.tile.streakSub')}</span>,
        },
      ]
    : []

  const accCell = (lv: string, cat: string) => d.accuracy?.cells.find((c) => c.level === lv && c.category === cat)
  const bankCell = (lv: string, cat: string) => d.bank?.cells.find((c) => c.level === lv && c.category === cat)?.n ?? 0
  const goalsTotal = (d.goals ?? []).reduce((a, g) => a + g.n, 0)
  const langTotal = (d.countries?.languages ?? []).reduce((a, l) => a + l.n, 0)
  const LANG_COLOR: Record<string, string> = {
    en: '#2F5BD3',
    ne: '#D6336C',
    ja: '#F5A524',
  }
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : '—')
  const link = (href: string) => (isAdmin ? href : null)

  return (
    <div className="space-y-3" data-testid="staff-dashboard">
      <AutoRefresh seconds={60} />

      {/* Header strip */}
      <div
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-[#123a7a] to-indigo p-4 text-white shadow-lg shadow-navy/20 sm:p-5"
        data-testid="sd-hero"
      >
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-sky/25 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Image src="/brand/logo-mark.png" alt="" width={384} height={203} className="h-9 w-auto shrink-0 drop-shadow" />
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-x-2 gap-y-1 font-heading text-lg leading-tight sm:text-xl">
                <span>{greeting},</span>
                <span className="font-sans text-base font-bold" data-testid="sd-username">
                  {d.viewer.username}
                </span>
                <RoleChip role={d.viewer.role} name={d.viewer.role_name} t={t} dark />
              </h1>
              <p className="mt-0.5 text-[11px] text-white/70">
                {dateText} · {t('sd.updated')}
              </p>
            </div>
          </div>
          {on.has('live') && (
            <span
              className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold"
              data-testid="sd-studying"
            >
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#40E0A0] opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#40E0A0]" />
              </span>
              {t('sd.studyingNow', { n: d.studying_now ?? 0 })}
            </span>
          )}
          <nav className="flex gap-1" aria-label={t('sd.title')}>
            {PERIODS.map((p) => (
              <Link
                key={p}
                href={`${basePath}?days=${p}`}
                scroll={false}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${p === period ? 'bg-white text-navy' : 'bg-white/15 text-white hover:bg-white/20'}`}
                aria-current={p === period ? 'true' : undefined}
                data-testid={`sd-period-${p}`}
              >
                {t(`sd.period.${p}`)}
              </Link>
            ))}
          </nav>
        </div>
        {(d.preview || d.scope === 'classes') && (
          <p className="relative mt-3 rounded-xl bg-white/10 px-3 py-1.5 text-[11.5px] text-white/85" data-testid="sd-scope">
            {d.preview
              ? t('sd.preview', {
                  role: roleLabel(d.role, d.role_name, t as (k: DictKey) => string),
                })
              : d.classes
                ? t('sd.scopeClasses', { n: fmt(n?.students.v ?? 0) })
                : t('sd.noClasses')}
          </p>
        )}
      </div>

      {d.widgets.length === 0 && (
        <p className="rounded-2xl bg-white p-4 text-sm text-ink/60 ring-1 ring-sand" data-testid="sd-empty">
          {t('sd.empty')}
        </p>
      )}

      {/* Number tiles */}
      {n && (
        <div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8" data-testid="sd-tiles">
            {tiles.map((x) => (
              <div key={x.key} className="rounded-2xl bg-white px-2.5 py-2 shadow-sm ring-1 ring-sand" data-testid={`sd-tile-${x.key}`}>
                <p className="flex items-center gap-1 truncate text-[10.5px] text-ink/55">
                  <span aria-hidden>{x.emoji}</span>
                  {x.label}
                </p>
                <div className="mt-0.5 flex items-end justify-between gap-1">
                  <span
                    className="text-[22px] font-extrabold leading-none tracking-tight text-ink tabular-nums"
                    data-testid="sd-tile-value"
                  >
                    {x.value}
                  </span>
                  {x.s?.s && <Sparkline values={x.s.s} color={x.color} />}
                </div>
                <div className="mt-0.5 h-4">{x.extra ?? (x.s ? <Change s={x.s} t={t} accuracy={x.key === 'accuracy'} /> : null)}</div>
              </div>
            ))}
          </div>
          <p className="mt-1 text-right text-[10px] text-ink/40">
            {periodLabel} · {t('sd.compared', { prev: t(`sd.prev.${period}`) })}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {on.has('live') && (
          <Box id="live" title={`⚡ ${t('sd.live')}`} sub={t('sd.liveSub')} className="md:col-span-2 xl:col-span-1">
            {d.live?.length ? (
              <ul className="divide-y divide-sand/50">
                {d.live.map((e, i) => {
                  const x = liveText(e, t)
                  return (
                    <li key={i} className="flex items-center gap-2 py-1.5 text-[12px]" data-testid="sd-live-row">
                      <span aria-hidden className="w-4 shrink-0 text-center">
                        {x.emoji}
                      </span>
                      <span className="flex min-w-0 flex-1 items-center gap-1.5">
                        <b className="shrink-0 font-semibold text-ink">{e.username}</b>
                        <RoleChip role={e.role} name={e.role_name} t={t} />
                        <span className="truncate text-ink/70">{x.text}</span>
                      </span>
                      {x.tag && <span className="shrink-0 text-[11px] font-bold text-ink/60">{x.tag}</span>}
                      <span className="w-12 shrink-0 text-right text-[10px] text-ink/40">{ago(e.at, now, t)}</span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-xs text-ink/50">{t('sd.noLive')}</p>
            )}
          <Link href={`${basePath}/activity`} className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-indigo hover:underline" data-testid="sd-live-all">
              {t('sd.seeAll')} →
            </Link>
          </Box>
        )}

        {on.has('accuracy') && d.accuracy && (
          <Box id="accuracy" title={`🎯 ${t('sd.accuracy')}`} sub={t('sd.lastDays', { n: Math.max(period, 7) })}>
            <table className="w-full border-separate border-spacing-[3px] text-center">
              <thead>
                <tr className="text-[10.5px] text-ink/55">
                  <th />
                  {CATS.map((c) => (
                    <th key={c} className="font-semibold">
                      {categoryLabel(c, t as (k: DictKey) => string)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LEVELS.map((lv) => (
                  <tr key={lv}>
                    <th className="text-left text-[11px] font-bold text-ink/60">{lv}</th>
                    {CATS.map((c) => {
                      const cell = accCell(lv, c)
                      const p = cell && cell.answered ? Math.round((100 * cell.correct) / cell.answered) : null
                      return (
                        <td key={c}>
                          <span
                            className={`block rounded-lg py-1 text-[12px] font-bold ${p === null ? 'bg-sand/30 text-ink/30' : 'text-white'}`}
                            style={p === null ? undefined : { background: heat(p) }}
                            title={cell ? `${cell.correct}/${cell.answered}` : undefined}
                            data-testid={`sd-acc-${lv}-${c}`}
                          >
                            {p === null ? '—' : `${p}%`}
                            {cell && (
                              <span className="block text-[8.5px] font-medium opacity-80">
                                {t('sd.answersN', { n: fmt(cell.answered) })}
                              </span>
                            )}
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-[10px] text-ink/45">{t('sd.accLegend')}</p>
          </Box>
        )}

        {on.has('questions') && d.questions && (
          <Box id="questions" title={`⚠️ ${t('sd.questions')}`} sub={t('sd.questionsSub', { n: d.questions.min })}>
            {d.questions.items.length ? (
              <ul className="divide-y divide-sand/50">
                {d.questions.items.map((q) => (
                  <li key={q.id} className="flex items-center gap-2 py-1.5 text-[12px]" data-testid="sd-question">
                    <span className="shrink-0 rounded-md bg-paper px-1.5 py-px font-mono text-[10px] text-ink/70">{q.id}</span>
                    <span className="min-w-0 flex-1 truncate" lang="ja">
                      {q.prompt}
                    </span>
                    <span className="shrink-0 text-[10px] text-ink/45">
                      {q.level}·{categoryLabel(q.category, t as (k: DictKey) => string)}
                    </span>
                    <b className="w-9 shrink-0 text-right text-incorrect">{pct(q.correct, q.answered)}</b>
                    <span className="w-14 shrink-0 text-right text-[10px] text-ink/40">{t('sd.answersN', { n: q.answered })}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink/50">{t('sd.noQuestions')}</p>
            )}
            <p className="mt-1.5 text-[10px] leading-snug text-ink/45">{isAdmin ? t('sd.questionsNote') : t('sd.questionsNoteClass')}</p>
          </Box>
        )}

        {on.has('comeback') && d.comeback && (
          <Box id="comeback" title={`🔁 ${t('sd.comeback')}`} sub={t('sd.comebackSub')}>
            <div className="grid grid-cols-3 gap-1.5 text-center">
              {(
                [
                  ['next', d.comeback.next_day],
                  ['week', d.comeback.week],
                  ['month', d.comeback.month],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-paper px-1 py-1.5" data-testid={`sd-cb-${k}`}>
                  <b className="block text-[17px] text-ink">{v ? pct(v[0], v[1]) : '—'}</b>
                  <span className="block text-[10px] text-ink/55">{t(`sd.cb.${k}`)}</span>
                  <span className="block text-[9.5px] text-ink/40">{v ? t('sd.cb.of', { n: v[0], of: v[1] }) : ''}</span>
                </div>
              ))}
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold text-[#C2410C]">
              <span className="rounded-xl bg-vermillion/10 py-1">{t('sd.streak3', { n: d.comeback.s3 })}</span>
              <span className="rounded-xl bg-vermillion/10 py-1">{t('sd.streak7', { n: d.comeback.s7 })}</span>
              <span className="rounded-xl bg-vermillion/10 py-1">{t('sd.streak30', { n: d.comeback.s30 })}</span>
            </div>
          </Box>
        )}

        {on.has('countries') && d.countries && (
          <Box id="countries" title={`🌏 ${t('sd.countries')}`} sub={t('sd.countriesSub', { n: fmt(d.countries.total) })}>
            <ul className="space-y-1">
              {d.countries.top.map((c) => (
                <li key={c.code} className="grid grid-cols-[22px_minmax(0,6.5rem)_1fr_2.5rem] items-center gap-2 text-[12px]">
                  <Flag code={c.code} />
                  <span className="truncate">{countryName(c.code, lang)}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-paper">
                    <span
                      className="block h-full rounded-full bg-indigo"
                      style={{
                        width: `${(100 * c.n) / Math.max(1, d.countries!.top[0].n)}%`,
                      }}
                    />
                  </span>
                  <b className="text-right text-[11px]">{fmt(c.n)}</b>
                </li>
              ))}
            </ul>
            {langTotal > 0 && (
              <>
                <div className="mt-2 flex h-2 overflow-hidden rounded-full">
                  {d.countries.languages.map((l) => (
                    <span
                      key={l.lang}
                      style={{
                        width: `${(100 * l.n) / langTotal}%`,
                        background: LANG_COLOR[l.lang] ?? '#ADB5BD',
                      }}
                    />
                  ))}
                </div>
                <p className="mt-1 flex flex-wrap gap-x-3 text-[10px] text-ink/55">
                  {d.countries.languages.map((l) => (
                    <span key={l.lang}>
                      {isLang(l.lang) ? LANG_LABELS[l.lang] : l.lang} {pct(l.n, langTotal)}
                    </span>
                  ))}
                </p>
              </>
            )}
          </Box>
        )}

        {on.has('goals') && d.goals && (
          <Box id="goals" title={`🎓 ${t('sd.goals')}`}>
            {[...LEVELS, 'none'].map((lv) => {
              const g = d.goals!.find((x) => x.level === lv)?.n ?? 0
              return (
                <div key={lv} className="grid grid-cols-[2.6rem_1fr_2rem] items-center gap-1.5 py-[3px] text-[11px] font-semibold">
                  <span className="truncate text-ink/70">{lv === 'none' ? t('sd.goalNone') : lv}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-paper">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${goalsTotal ? (100 * g) / goalsTotal : 0}%`,
                        background: LEVEL_COLOR[lv],
                      }}
                    />
                  </span>
                  <span className="text-right text-ink/70">{pct(g, goalsTotal)}</span>
                </div>
              )
            })}
          </Box>
        )}
        {on.has('top') && d.top && (
          <Box id="top" title={`🏆 ${t('sd.top')}`} sub={t('sd.topSub', { period: periodLabel })}>
            {d.top.length ? (
              <ol className="space-y-1">
                {d.top.map((p, i) => (
                  <li key={p.username} className="flex items-center gap-1.5 text-[12px]" data-testid="sd-top-row">
                    <span className="w-5 shrink-0 text-center font-bold">{['🥇', '🥈', '🥉'][i] ?? i + 1}</span>
                    <span className="min-w-0 truncate font-semibold">{p.username}</span>
                    <RoleChip role={p.role} name={p.role_name} t={t} />
                    <b className="ml-auto shrink-0 tabular-nums">{fmt(p.credits)}</b>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-ink/50">{t('sd.noTop')}</p>
            )}
          </Box>
        )}

        {on.has('attention') && d.attention && (
          <Box id="attention" title={`🔔 ${t('sd.attention')}`}>
            <ul className="divide-y divide-sand/50 text-[12px]">
              {(() => {
                const a = d.attention!
                const rows: {
                  pill: string
                  tone: string
                  text: string
                  href: string | null
                  id: string
                }[] = []
                if (a.inactive > 0)
                  rows.push({
                    id: 'inactive',
                    pill: fmt(a.inactive),
                    tone: 'bg-incorrect/10 text-incorrect',
                    text: t('sd.att.inactive'),
                    href: link('/admin/students') ?? '/teacher',
                  })
                if (a.suspended)
                  rows.push({
                    id: 'suspended',
                    pill: fmt(a.suspended),
                    tone: 'bg-sun/15 text-[#B7791F]',
                    text: t('sd.att.suspended'),
                    href: '/admin/students',
                  })
                if (a.exam)
                  rows.push(
                    a.exam.days === 0
                      ? {
                          id: 'exam',
                          pill: '🎌',
                          tone: 'bg-indigo/10 text-indigo',
                          text: t('sd.att.examToday'),
                          href: link('/admin/jlpt-exams') ?? '/jlpt',
                        }
                      : {
                          id: 'exam',
                          pill: t('sd.att.days', { n: a.exam.days }),
                          tone: 'bg-indigo/10 text-indigo',
                          text: t('sd.att.exam', {
                            date: new Date(`${a.exam.date}T00:00:00+09:00`).toLocaleDateString(LOCALES[lang], {
                              timeZone: 'Asia/Tokyo',
                              day: 'numeric',
                              month: 'short',
                            }),
                          }),
                          href: link('/admin/jlpt-exams') ?? '/jlpt',
                        },
                  )
                for (const p of a.popups ?? [])
                  rows.push({
                    id: 'popup',
                    pill: fmt(p.seen),
                    tone: 'bg-correct/10 text-correct',
                    text: t('sd.att.popup', {
                      title: p.title,
                      closed: fmt(p.closed),
                    }),
                    href: '/admin/popups',
                  })
                for (const e of a.events)
                  rows.push({
                    id: 'event',
                    pill: fmt(e.ok),
                    tone: 'bg-correct/10 text-correct',
                    text: t('sd.att.event', { title: e.title }),
                    href: link('/admin/events') ?? '/teacher/messages',
                  })
                if (!rows.length) return <li className="py-1.5 text-ink/50">{t('sd.att.none')}</li>
                return rows.map((r, i) => (
                  <li key={i} data-testid={`sd-att-${r.id}`}>
                    <Link href={r.href ?? '#'} className="flex items-center gap-2 py-1.5 hover:text-indigo">
                      <span className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-extrabold ${r.tone}`}>{r.pill}</span>
                      <span className="min-w-0 flex-1 truncate">{r.text}</span>
                      <span aria-hidden className="text-ink/30">
                        ›
                      </span>
                    </Link>
                  </li>
                ))
              })()}
            </ul>
          </Box>
        )}

        {on.has('charts') && d.charts && (
          <Box
            id="charts"
            title={`📊 ${t('sd.charts')}`}
            sub={`${d.charts.days[0]?.slice(5)} – ${d.charts.days[d.charts.days.length - 1]?.slice(5)}`}
          >
            <div className="space-y-2">
              <MiniBars title={t('sd.ch.active')} values={d.charts.active} days={d.charts.days} color="#16A673" t={t} />
              <MiniBars title={t('sd.ch.quizzes')} values={d.charts.quizzes} days={d.charts.days} color="#7048E8" t={t} />
              <MiniBars
                title={isAdmin ? t('sd.ch.joined') : t('sd.ch.joinedClass')}
                values={d.charts.joined}
                days={d.charts.days}
                color="#2F5BD3"
                t={t}
              />
            </div>
          </Box>
        )}

        {on.has('bank') && d.bank && (
          <Box id="bank" title={`📚 ${t('sd.bank')}`} sub={t('sd.bankSub')}>
            <table className="w-full border-separate border-spacing-[3px] text-center">
              <thead>
                <tr className="text-[10.5px] text-ink/55">
                  <th />
                  {CATS.map((c) => (
                    <th key={c} className="font-semibold">
                      {categoryLabel(c, t as (k: DictKey) => string)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LEVELS.map((lv) => (
                  <tr key={lv}>
                    <th className="text-left text-[11px] font-bold text-ink/60">{lv}</th>
                    {CATS.map((c, i) => (
                      <td key={c}>
                        <span
                          className="block rounded-lg py-1 text-[12px] font-bold text-white"
                          style={{
                            background: ['#2F5BD3', '#3B9EFF', '#7048E8'][i],
                          }}
                        >
                          {fmt(bankCell(lv, c))}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-[10px] text-ink/45">
              {t('sd.bankTotal', {
                n: fmt(d.bank.cells.reduce((a, c) => a + c.n, 0)),
              })}
              {d.bank.updated_at &&
                ` · ${t('sd.bankUpdated', { date: new Date(d.bank.updated_at).toLocaleDateString(LOCALES[lang], { timeZone: 'Asia/Tokyo', day: 'numeric', month: 'short', year: 'numeric' }) })}`}
            </p>
          </Box>
        )}

        {on.has('credits') && d.credits && (
          <Box id="credits" title={`🪙 ${t('sd.credits')}`} sub={periodLabel}>
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl bg-paper py-1.5">
                <b className="block text-[16px] text-correct">+{fmt(d.credits.earned)}</b>
                <span className="text-[10px] text-ink/55">{t('sd.cr.earned')}</span>
              </div>
              <div className="rounded-xl bg-paper py-1.5">
                <b className="block text-[16px] text-incorrect">{fmt(d.credits.penalties)}</b>
                <span className="text-[10px] text-ink/55">{t('sd.cr.penalties')}</span>
              </div>
              <div className="rounded-xl bg-paper py-1.5">
                <b className="block text-[16px] text-ink">{fmt(d.credits.badges)}</b>
                <span className="text-[10px] text-ink/55">{t('sd.cr.badges')}</span>
              </div>
            </div>
            <ul className="mt-1.5 space-y-0.5 text-[11px]">
              {d.credits.kinds.map((k) => (
                <li key={k.kind} className="flex justify-between text-ink/65">
                  <span>{t(`sd.kind.${k.kind}`)}</span>
                  <b className={k.n >= 0 ? 'text-correct' : 'text-incorrect'}>
                    {k.n >= 0 ? '+' : ''}
                    {fmt(k.n)}
                  </b>
                </li>
              ))}
            </ul>
            {d.credits.top_badges.length > 0 && (
              <p className="mt-1.5 text-[10.5px] text-ink/55">
                {t('sd.cr.most')}{' '}
                {d.credits.top_badges
                  .map((b) => {
                    const x = badgeTitle(b.badge)
                    return `${t(x.key, x.values)} (${b.n})`
                  })
                  .join(' · ')}
              </p>
            )}
          </Box>
        )}

        {on.has('adminlog') && d.adminlog && (
          <Box id="adminlog" title={`🛡️ ${t('sd.adminlog')}`}>
            {d.adminlog.length ? (
              <ul className="divide-y divide-sand/50">
                {d.adminlog.map((l, i) => (
                  <li key={i} className="flex items-center gap-1.5 py-1.5 text-[11.5px]">
                    <b className="shrink-0 font-semibold">{l.username}</b>
                    <RoleChip role={l.role ?? 'admin'} name={l.role_name} t={t} />
                    <span className="min-w-0 flex-1 truncate text-ink/65">
                      {l.action.replace(/_/g, ' ')}
                      {l.target ? ` → ${l.target}` : ''}
                    </span>
                    <span className="shrink-0 text-[10px] text-ink/40">{ago(l.at, now, t)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink/50">{t('sd.noLog')}</p>
            )}
            <Link href="/admin/logs" className="mt-1 inline-block text-[11px] font-semibold text-indigo">
              {t('sd.open')} →
            </Link>
          </Box>
        )}
      </div>
    </div>
  )
}
