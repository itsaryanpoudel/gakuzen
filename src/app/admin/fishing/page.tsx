import Link from 'next/link'
import type { FishingSchedule } from '@/lib/fishing'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { formatDate, timeAgo } from '@/lib/labels'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES, type Lang } from '@/lib/i18n'
import { kg, type AdminFishingOverview, type AdminFishingPerson } from '@/lib/fishing'
import type { BattleSuspect } from '@/lib/battle'
import { FishingPassForm, type FishingPassLabels } from '@/components/admin/fishing-pass-form'
import { declineFishingPassAction, decideFishingAction, endFishingPassAction, giveFishingPassAction, setFishingAutoApproveAction, setFishingScheduleAction } from './actions'

export const dynamic = 'force-dynamic'

const btn = 'rounded-lg px-3 py-1.5 text-sm font-semibold'
type T = ReturnType<typeof getT>
const jst = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleString(LOCALES[lang], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })

function DecideButton({ who, approve, t }: { who: string; approve: boolean; t: T }) {
  return (
    <form action={decideFishingAction}>
      <input type="hidden" name="username" value={who} />
      <input type="hidden" name="approve" value={approve ? '1' : '0'} />
      <button
        type="submit"
        className={approve ? `${btn} bg-indigo text-white hover:bg-indigo/90` : `${btn} text-incorrect ring-1 ring-incorrect/40 hover:bg-incorrect/5`}
        data-testid={approve ? 'fish-admin-approve' : 'fish-admin-decline'}
      >
        {approve ? t('adm.approve') : t('adm.decline')}
      </button>
    </form>
  )
}

function Person({ p, t, lang, children }: { p: AdminFishingPerson; t: T; lang: Lang; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-admin-person" data-username={p.username}>
      <div className="min-w-0">
        <p className="font-semibold text-ink">
          {p.name || p.username} <span className="font-normal text-ink/50">@{p.username}</span>
        </p>
        <p className="mt-0.5 text-xs text-ink/60">
          {personLine(t, p)} · {kg(p.kg)} kg
          {p.status === 'pending'
            ? ` · ${t('af.asked', { ago: timeAgo(p.requested_at, lang) })}`
            : p.decided_at
              ? ` · ${p.status === 'approved' ? t('af.statusApproved') : p.status === 'declined' ? t('af.statusDeclined') : p.status} ${formatDate(p.decided_at, lang)}`
              : ''}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">{children}</div>
    </li>
  )
}

const roleName = (t: T, role: string) =>
  role === 'student' || role === 'teacher' || role === 'admin' ? t(`adm.role.${role}`) : role
const personLine = (t: T, p: { role: string; level: number; fish: number }) =>
  t('af.personLine', { role: roleName(t, p.role), level: p.level, fish: p.fish })
const passFormLabels = (t: T, level: number): FishingPassLabels => ({
  title: t('afp.title'), intro: t('afp.intro', { level }), person: t('afp.person'), change: t('afp.change'),
  searchPh: t('afp.searchPh'), nobody: t('afp.nobody'), howLong: t('afp.howLong'), day1: t('adm.day1'),
  days7: t('adm.daysN', { n: 7 }), days30: t('adm.daysN', { n: 30 }), pickDate: t('afp.pickDate'),
  untilEnd: t('afp.untilEnd'), jst: t('adm.jst'), give: t('afp.give'),
  student: t('adm.role.student'), teacher: t('adm.role.teacher'), admin: t('adm.role.admin'),
})
const SUSPECT_REASONS = ['wins_most', 'loser_catches_little', 'many_forfeits', 'many_battles'] as const
const suspectReason = (t: T, r: string) =>
  (SUSPECT_REASONS as readonly string[]).includes(r) ? t(`af.why.${r as (typeof SUSPECT_REASONS)[number]}`) : r

/** Admin → Kanji Fishing (migration 0023): Auto-approve, requests to play, who may play. */
export default async function AdminFishingPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const lang = getLang()
  const [{ data, error }, suspectsRes, scheduleRes] = await Promise.all([
    supabase.rpc('admin_fishing_overview'),
    supabase.rpc('admin_battle_suspects', { p_days: 30 }), // migration 0032; the box is hidden without it
    supabase.rpc('fishing_schedule'), // migration 0036; the box is hidden without it
  ])
  const schedule = scheduleRes.error ? null : (scheduleRes.data as FishingSchedule)
  const suspects = suspectsRes.error ? null : ((suspectsRes.data ?? []) as BattleSuspect[])
  const o = data as AdminFishingOverview | null
  const pending = o?.people.filter((p) => p.status === 'pending') ?? []
  const decided = o?.people.filter((p) => p.status !== 'pending') ?? []
  const passes = o?.passes ?? [] // missing until migration 0025 is run
  const passRequests = o?.pass_requests ?? []

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-heading text-2xl text-ink">{t('anav.fishing')}</h1>
        <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/fishing/leaderboard"
          className="rounded-lg bg-[#E67700] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#E67700]/90"
          data-testid="fish-admin-leaderboard-link"
        >
          {t('af.lbLink')}
        </Link>
        <Link
          href="/admin/fishing/results"
          className="rounded-lg bg-indigo px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo/90"
          data-testid="fish-admin-results-link"
        >
          {t('af.resultsLink')}
        </Link>
        </div>
      </div>
      <p className="mt-1 max-w-2xl text-sm text-ink/60">
        {t('af.intro', { cost: o?.cost ?? 10, level: o?.min_level ?? 5 })}
      </p>

      <div className="mt-5">
        <Notice ok={searchParams.ok} error={searchParams.error ?? (error ? t('af.loadError') : undefined)} />
      </div>

      {o && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-admin-auto-box">
              <p className="font-semibold text-ink">
                {t('af.auto')}{' '}
                <span className={o.auto_approve ? 'text-correct' : 'text-ink/60'} data-testid="fish-admin-auto-state">
                  {o.auto_approve ? t('af.on') : t('af.off')}
                </span>
              </p>
              <p className="mt-1 text-sm text-ink/60">
                {o.auto_approve
                  ? t('af.autoOnText', { level: o.min_level })
                  : t('af.autoOffText', { level: o.min_level })}
              </p>
              <form action={setFishingAutoApproveAction} className="mt-3">
                <input type="hidden" name="on" value={o.auto_approve ? '0' : '1'} />
                <button
                  type="submit"
                  className={o.auto_approve ? `${btn} text-ink ring-1 ring-sand hover:bg-sand/40` : `${btn} bg-indigo text-white hover:bg-indigo/90`}
                  data-testid="fish-admin-auto"
                >
                  {o.auto_approve ? t('af.autoTurnOff') : t('af.autoTurnOn')}
                </button>
              </form>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-admin-week">
              <p className="font-semibold text-ink">{t('af.week')}</p>
              <p className="mt-1 text-sm text-ink/60">
                {t('af.weekLine', { rounds: o.week.rounds, kg: kg(o.week.kg) })}
              </p>
            </div>
          </div>

          {schedule && <OpenDaysBox s={schedule} t={t} lang={lang} />}

          <h2 className="mt-6 font-heading text-lg text-ink">{t('af.askingTitle', { n: passRequests.length })}</h2>
          {passRequests.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand">
              {t('af.askingNone', { level: o.min_level })}
            </p>
          ) : (
            <ul className="mt-2 space-y-2" data-testid="fish-admin-pass-requests">
              {passRequests.map((r) => (
                <li
                  key={r.username}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand"
                  data-testid="fish-admin-pass-request"
                  data-username={r.username}
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {r.name || r.username} <span className="font-normal text-ink/50">@{r.username}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink/60">
                      {personLine(t, r)} · {t('af.asked', { ago: timeAgo(r.requested_at, lang) })}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-ink/60">{t('af.givePass')}</span>
                    {(['1', '7', '30'] as const).map((len) => (
                      <form key={len} action={giveFishingPassAction}>
                        <input type="hidden" name="username" value={r.username} />
                        <input type="hidden" name="length" value={len} />
                        <button type="submit" className={`${btn} bg-indigo text-white hover:bg-indigo/90`} data-testid={`fish-pass-req-give-${len}`}>
                          {len === '1' ? t('adm.day1') : t('adm.daysN', { n: len })}
                        </button>
                      </form>
                    ))}
                    <form action={declineFishingPassAction}>
                      <input type="hidden" name="username" value={r.username} />
                      <button type="submit" className={`${btn} text-incorrect ring-1 ring-incorrect/40 hover:bg-incorrect/5`} data-testid="fish-pass-req-decline">
                        {t('adm.decline')}
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mt-6 font-heading text-lg text-ink">{t('af.passesTitle', { n: passes.length })}</h2>
          <div className="mt-2 grid gap-3 lg:grid-cols-2">
            {/* a new form after each change (the person and length start empty again) */}
            <FishingPassForm key={searchParams.ok ?? searchParams.error ?? ''} minLevel={o.min_level} labels={passFormLabels(t, o.min_level)} />
            {passes.length === 0 ? (
              <p className="rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand">{t('af.noPasses')}</p>
            ) : (
              <ul className="space-y-2" data-testid="fish-admin-passes">
                {passes.map((p) => (
                  <li key={p.username} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-admin-pass" data-username={p.username}>
                    <p className="font-semibold text-ink">
                      {p.name || p.username} <span className="font-normal text-ink/50">@{p.username}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink/60">
                      {personLine(t, p)} · {kg(p.kg)} kg
                    </p>
                    <p className="mt-1 text-sm text-ink" data-testid="fish-admin-pass-until">
                      {t('af.passUntil', { date: jst(p.until, lang) })}
                      {p.given_by ? t('af.givenBy', { who: p.given_by }) : ''}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <form action={giveFishingPassAction}>
                        <input type="hidden" name="username" value={p.username} />
                        <input type="hidden" name="length" value="7" />
                        <input type="hidden" name="extend_from" value={p.until} />
                        <button type="submit" className={`${btn} text-indigo ring-1 ring-indigo/40 hover:bg-indigo/5`} data-testid="fish-pass-extend">
                          {t('af.extend')}
                        </button>
                      </form>
                      <form action={endFishingPassAction}>
                        <input type="hidden" name="username" value={p.username} />
                        <button type="submit" className={`${btn} text-incorrect ring-1 ring-incorrect/40 hover:bg-incorrect/5`} data-testid="fish-pass-end">
                          {t('af.endNow')}
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <h2 className="mt-6 font-heading text-lg text-ink">{t('af.waitingTitle', { n: pending.length })}</h2>
          {pending.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand">{t('af.nobodyWaiting')}</p>
          ) : (
            <ul className="mt-2 space-y-2" data-testid="fish-admin-pending">
              {pending.map((p) => (
                <Person key={p.username} p={p} t={t} lang={lang}>
                  <DecideButton who={p.username} approve t={t} />
                  <DecideButton who={p.username} approve={false} t={t} />
                </Person>
              ))}
            </ul>
          )}

          {suspects && (
            <>
              <h2 className="mt-6 font-heading text-lg text-ink">{t('af.suspectsTitle', { n: suspects.length })}</h2>
              <p className="mt-1 max-w-2xl text-sm text-ink/60">
                {t('af.suspectsIntro')}
              </p>
              {suspects.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand" data-testid="battle-suspects-none">
                  {t('af.nothingUnusual')}
                </p>
              ) : (
                <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
                  <table className="w-full min-w-[640px] text-left text-sm" data-testid="battle-suspects">
                    <thead className="bg-sand/40 text-xs text-ink/60">
                      <tr>
                        <th className="px-3 py-2">{t('af.thWinsMost')}</th>
                        <th className="px-3 py-2">{t('af.thAgainst')}</th>
                        <th className="px-3 py-2 text-right">{t('af.thBattles')}</th>
                        <th className="px-3 py-2 text-right">{t('af.thWLD')}</th>
                        <th className="px-3 py-2 text-right">{t('af.thLeft')}</th>
                        <th className="px-3 py-2 text-right">{t('af.thAvg')}</th>
                        <th className="px-3 py-2">{t('af.thWhy')}</th>
                        <th className="px-3 py-2">{t('af.thLast')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {suspects.map((x) => (
                        <tr key={`${x.winner}-${x.loser}`} className="border-t border-sand" data-testid="battle-suspect-row">
                          <td className="px-3 py-2 font-semibold">
                            <Link href={`/u/${encodeURIComponent(x.winner)}`} className="text-indigo hover:underline">
                              {x.winner}
                            </Link>
                          </td>
                          <td className="px-3 py-2">
                            <Link href={`/u/${encodeURIComponent(x.loser)}`} className="text-indigo hover:underline">
                              {x.loser}
                            </Link>
                          </td>
                          <td className="px-3 py-2 text-right">{x.battles}</td>
                          <td className="px-3 py-2 text-right">
                            {x.wins} – {x.losses} – {x.draws} <span className="text-ink/45">({x.win_rate}%)</span>
                          </td>
                          <td className="px-3 py-2 text-right">{x.forfeits}</td>
                          <td className="px-3 py-2 text-right">
                            {kg(x.winner_avg_kg)} / {kg(x.loser_avg_kg)}
                          </td>
                          <td className="px-3 py-2 text-xs text-ink/70">{x.reasons.map((r) => suspectReason(t, r)).join(' · ')}</td>
                          <td className="px-3 py-2 text-xs text-ink/60">{new Date(x.last_at).toLocaleDateString(LOCALES[lang], { timeZone: 'Asia/Tokyo' })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          <h2 className="mt-6 font-heading text-lg text-ink">{t('af.decidedTitle', { n: decided.length })}</h2>
          {decided.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand">{t('af.nobodyYet')}</p>
          ) : (
            <ul className="mt-2 space-y-2" data-testid="fish-admin-decided">
              {decided.map((p) => (
                <Person key={p.username} p={p} t={t} lang={lang}>
                  <span
                    className={`self-center rounded-full px-2 py-0.5 text-xs font-semibold ${p.status === 'approved' ? 'bg-correct/10 text-correct' : 'bg-incorrect/10 text-incorrect'}`}
                  >
                    {p.status === 'approved' ? t('af.canPlay') : t('af.declined')}
                  </span>
                  <DecideButton who={p.username} approve={p.status !== 'approved'} t={t} />
                </Person>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/** Monday..Sunday in the page language (2024-01-01 was a Monday). */
const dayNames = (lang: Lang) =>
  Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(LOCALES[lang], { weekday: 'long', timeZone: 'UTC' }))
const jstAt = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleString(LOCALES[lang], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })

/** Admin → Kanji Fishing → Open days (migration 0036): when students may play. */
function OpenDaysBox({ s, t, lang }: { s: FishingSchedule; t: T; lang: Lang }) {
  const allDay = !s.from || !s.to
  return (
    <form action={setFishingScheduleAction} className="mt-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-admin-days">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-ink">{t('af.daysTitle')}</p>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${s.open ? 'bg-correct/15 text-correct' : 'bg-coral/15 text-coral'}`}
          data-testid="fish-admin-days-state"
          data-open={s.open ? '1' : '0'}
        >
          {s.open ? t('af.openNowState') : t('af.closedNowState')}
        </span>
      </div>
      <p className="mt-1 text-sm text-ink/60">
        {!s.on
          ? t('af.daysOffText')
          : s.open
            ? s.closes_at ? t('af.openUntil', { date: jstAt(s.closes_at, lang) }) : t('af.openNow')
            : s.next_open ? t('af.nextOpen', { date: jstAt(s.next_open, lang) }) : t('af.noDay')}{' '}
        {t('af.staffAlways')}
      </p>
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-1.5">
          <input type="radio" name="on" value="1" defaultChecked={s.on} data-testid="fish-days-on" /> {t('af.onlyDays')}
        </label>
        <label className="flex items-center gap-1.5">
          <input type="radio" name="on" value="0" defaultChecked={!s.on} data-testid="fish-days-off" /> {t('af.everyDay')}
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {dayNames(lang).map((d, i) => (
          <label key={d} className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm ring-1 ring-sand has-[:checked]:bg-indigo/10 has-[:checked]:ring-indigo">
            <input type="checkbox" name="days" value={i + 1} defaultChecked={s.days.includes(i + 1)} data-testid={`fish-day-${i + 1}`} />
            {d}
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1.5">
          <input type="radio" name="all_day" value="1" defaultChecked={allDay} data-testid="fish-allday" /> {t('af.allDay')}
        </label>
        <label className="flex items-center gap-1.5">
          <input type="radio" name="all_day" value="0" defaultChecked={!allDay} data-testid="fish-hours" /> {t('af.onlyFrom')}
        </label>
        <input type="time" name="from" defaultValue={s.from ?? '09:00'} className="rounded-lg px-2 py-1 ring-1 ring-sand" data-testid="fish-from" />
        <span>{t('af.to')}</span>
        <input type="time" name="to" defaultValue={s.to ?? '21:00'} className="rounded-lg px-2 py-1 ring-1 ring-sand" data-testid="fish-to" />
      </div>
      <button type="submit" className={`${btn} mt-4 bg-indigo text-white hover:bg-indigo/90`} data-testid="fish-days-save">
        {t('af.saveDays')}
      </button>
    </form>
  )
}
