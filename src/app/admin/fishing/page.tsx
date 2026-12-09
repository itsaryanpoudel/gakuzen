import Link from 'next/link'
import type { FishingSchedule } from '@/lib/fishing'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { formatDate, timeAgo } from '@/lib/labels'
import { kg, type AdminFishingOverview, type AdminFishingPerson } from '@/lib/fishing'
import type { BattleSuspect } from '@/lib/battle'
import { FishingPassForm } from '@/components/admin/fishing-pass-form'
import { declineFishingPassAction, decideFishingAction, endFishingPassAction, giveFishingPassAction, setFishingAutoApproveAction, setFishingScheduleAction } from './actions'

export const dynamic = 'force-dynamic'

const btn = 'rounded-lg px-3 py-1.5 text-sm font-semibold'
const jst = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })

function DecideButton({ who, approve }: { who: string; approve: boolean }) {
  return (
    <form action={decideFishingAction}>
      <input type="hidden" name="username" value={who} />
      <input type="hidden" name="approve" value={approve ? '1' : '0'} />
      <button
        type="submit"
        className={approve ? `${btn} bg-indigo text-white hover:bg-indigo/90` : `${btn} text-incorrect ring-1 ring-incorrect/40 hover:bg-incorrect/5`}
        data-testid={approve ? 'fish-admin-approve' : 'fish-admin-decline'}
      >
        {approve ? 'Approve' : 'Decline'}
      </button>
    </form>
  )
}

function Person({ p, children }: { p: AdminFishingPerson; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-admin-person" data-username={p.username}>
      <div className="min-w-0">
        <p className="font-semibold text-ink">
          {p.name || p.username} <span className="font-normal text-ink/50">@{p.username}</span>
        </p>
        <p className="mt-0.5 text-xs text-ink/60">
          {p.role} · level {p.level} · 🐟 {p.fish} fish · {kg(p.kg)} kg
          {p.status === 'pending' ? ` · asked ${timeAgo(p.requested_at)}` : p.decided_at ? ` · ${p.status} ${formatDate(p.decided_at)}` : ''}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">{children}</div>
    </li>
  )
}

const SUSPECT_REASON: Record<string, string> = {
  wins_most: 'wins 80%+',
  loser_catches_little: 'loser catches under 3 kg',
  many_forfeits: 'half end with someone leaving',
  many_battles: '10+ battles',
}

/** Admin → Kanji Fishing (migration 0023): Auto-approve, requests to play, who may play. */
export default async function AdminFishingPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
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
        <h1 className="font-heading text-2xl text-ink">Kanji Fishing</h1>
        <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/fishing/leaderboard"
          className="rounded-lg bg-[#E67700] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#E67700]/90"
          data-testid="fish-admin-leaderboard-link"
        >
          🏆 Leaderboard &amp; activity
        </Link>
        <Link
          href="/admin/fishing/results"
          className="rounded-lg bg-indigo px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo/90"
          data-testid="fish-admin-results-link"
        >
          📋 Match results
        </Link>
        </div>
      </div>
      <p className="mt-1 max-w-2xl text-sm text-ink/60">
        A round costs {o?.cost ?? 10} credits (fishing gives no credits back — fish go to the player&apos;s storage and the weekly
        Top Fisherman ranking). Students and teachers from level {o?.min_level ?? 5} can ask to play; you say yes here, or turn on
        Auto-approve. Admins can always play. With a pass, someone can play for a while even below level {o?.min_level ?? 5} —
        they can ask for one, and you get a 🔔 notification.
      </p>

      <div className="mt-5">
        <Notice ok={searchParams.ok} error={searchParams.error ?? (error ? 'Kanji Fishing could not be loaded. Has migration 0023 been run in Supabase?' : undefined)} />
      </div>

      {o && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-admin-auto-box">
              <p className="font-semibold text-ink">
                Auto-approve:{' '}
                <span className={o.auto_approve ? 'text-correct' : 'text-ink/60'} data-testid="fish-admin-auto-state">
                  {o.auto_approve ? 'On' : 'Off'}
                </span>
              </p>
              <p className="mt-1 text-sm text-ink/60">
                {o.auto_approve
                  ? `Everyone at level ${o.min_level}+ can play without asking.`
                  : `Off: each person at level ${o.min_level}+ asks first, and you approve them below.`}
              </p>
              <form action={setFishingAutoApproveAction} className="mt-3">
                <input type="hidden" name="on" value={o.auto_approve ? '0' : '1'} />
                <button
                  type="submit"
                  className={o.auto_approve ? `${btn} text-ink ring-1 ring-sand hover:bg-sand/40` : `${btn} bg-indigo text-white hover:bg-indigo/90`}
                  data-testid="fish-admin-auto"
                >
                  {o.auto_approve ? 'Turn Auto-approve off' : 'Turn Auto-approve on'}
                </button>
              </form>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-admin-week">
              <p className="font-semibold text-ink">This week (Japan time, from Monday)</p>
              <p className="mt-1 text-sm text-ink/60">
                {o.week.rounds} rounds played · {kg(o.week.kg)} kg of fish caught
              </p>
            </div>
          </div>

          {schedule && <OpenDaysBox s={schedule} />}

          <h2 className="mt-6 font-heading text-lg text-ink">Asking for a pass ({passRequests.length})</h2>
          {passRequests.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand">
              Nobody is asking. (Below level {o.min_level}, people can press &ldquo;Ask for a pass&rdquo; in Kanji Fishing.)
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
                      {r.role} · level {r.level} · 🐟 {r.fish} fish · asked {timeAgo(r.requested_at)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-ink/60">Give a pass:</span>
                    {(['1', '7', '30'] as const).map((len) => (
                      <form key={len} action={giveFishingPassAction}>
                        <input type="hidden" name="username" value={r.username} />
                        <input type="hidden" name="length" value={len} />
                        <button type="submit" className={`${btn} bg-indigo text-white hover:bg-indigo/90`} data-testid={`fish-pass-req-give-${len}`}>
                          {len === '1' ? '1 day' : `${len} days`}
                        </button>
                      </form>
                    ))}
                    <form action={declineFishingPassAction}>
                      <input type="hidden" name="username" value={r.username} />
                      <button type="submit" className={`${btn} text-incorrect ring-1 ring-incorrect/40 hover:bg-incorrect/5`} data-testid="fish-pass-req-decline">
                        Decline
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mt-6 font-heading text-lg text-ink">Passes ({passes.length} running)</h2>
          <div className="mt-2 grid gap-3 lg:grid-cols-2">
            {/* a new form after each change (the person and length start empty again) */}
            <FishingPassForm key={searchParams.ok ?? searchParams.error ?? ''} minLevel={o.min_level} />
            {passes.length === 0 ? (
              <p className="rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand">No passes running.</p>
            ) : (
              <ul className="space-y-2" data-testid="fish-admin-passes">
                {passes.map((p) => (
                  <li key={p.username} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-admin-pass" data-username={p.username}>
                    <p className="font-semibold text-ink">
                      {p.name || p.username} <span className="font-normal text-ink/50">@{p.username}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink/60">
                      {p.role} · level {p.level} · 🐟 {p.fish} fish · {kg(p.kg)} kg
                    </p>
                    <p className="mt-1 text-sm text-ink" data-testid="fish-admin-pass-until">
                      🎟️ Until <b>{jst(p.until)}</b> (Japan time){p.given_by ? ` · given by @${p.given_by}` : ''}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <form action={giveFishingPassAction}>
                        <input type="hidden" name="username" value={p.username} />
                        <input type="hidden" name="length" value="7" />
                        <input type="hidden" name="extend_from" value={p.until} />
                        <button type="submit" className={`${btn} text-indigo ring-1 ring-indigo/40 hover:bg-indigo/5`} data-testid="fish-pass-extend">
                          +7 days
                        </button>
                      </form>
                      <form action={endFishingPassAction}>
                        <input type="hidden" name="username" value={p.username} />
                        <button type="submit" className={`${btn} text-incorrect ring-1 ring-incorrect/40 hover:bg-incorrect/5`} data-testid="fish-pass-end">
                          End now
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <h2 className="mt-6 font-heading text-lg text-ink">Waiting for a yes ({pending.length})</h2>
          {pending.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand">Nobody is waiting.</p>
          ) : (
            <ul className="mt-2 space-y-2" data-testid="fish-admin-pending">
              {pending.map((p) => (
                <Person key={p.username} p={p}>
                  <DecideButton who={p.username} approve />
                  <DecideButton who={p.username} approve={false} />
                </Person>
              ))}
            </ul>
          )}

          {suspects && (
            <>
              <h2 className="mt-6 font-heading text-lg text-ink">⚔️ Battles: possible farming ({suspects.length})</h2>
              <p className="mt-1 max-w-2xl text-sm text-ink/60">
                Pairs of friends with 3 or more battles in the last 30 days where one side wins almost every time, the loser
                catches almost nothing, many battles end with someone leaving, or they battle very often. This can mean someone
                is beating a second (dummy) account to collect wins. Look at the dates and decide yourself.
              </p>
              {suspects.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand" data-testid="battle-suspects-none">
                  Nothing unusual.
                </p>
              ) : (
                <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
                  <table className="w-full min-w-[640px] text-left text-sm" data-testid="battle-suspects">
                    <thead className="bg-sand/40 text-xs text-ink/60">
                      <tr>
                        <th className="px-3 py-2">Wins most</th>
                        <th className="px-3 py-2">Against</th>
                        <th className="px-3 py-2 text-right">Battles</th>
                        <th className="px-3 py-2 text-right">W – L – D</th>
                        <th className="px-3 py-2 text-right">Left early</th>
                        <th className="px-3 py-2 text-right">Avg kg (winner / loser)</th>
                        <th className="px-3 py-2">Why listed</th>
                        <th className="px-3 py-2">Last battle</th>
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
                          <td className="px-3 py-2 text-xs text-ink/70">{x.reasons.map((r) => SUSPECT_REASON[r] ?? r).join(' · ')}</td>
                          <td className="px-3 py-2 text-xs text-ink/60">{new Date(x.last_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Tokyo' })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          <h2 className="mt-6 font-heading text-lg text-ink">Decided ({decided.length})</h2>
          {decided.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-white px-4 py-4 text-sm text-ink/60 ring-1 ring-sand">Nobody yet.</p>
          ) : (
            <ul className="mt-2 space-y-2" data-testid="fish-admin-decided">
              {decided.map((p) => (
                <Person key={p.username} p={p}>
                  <span
                    className={`self-center rounded-full px-2 py-0.5 text-xs font-semibold ${p.status === 'approved' ? 'bg-correct/10 text-correct' : 'bg-incorrect/10 text-incorrect'}`}
                  >
                    {p.status === 'approved' ? 'Can play' : 'Declined'}
                  </span>
                  <DecideButton who={p.username} approve={p.status !== 'approved'} />
                </Person>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const jstAt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })

/** Admin → Kanji Fishing → Open days (migration 0036): when students may play. */
function OpenDaysBox({ s }: { s: FishingSchedule }) {
  const allDay = !s.from || !s.to
  return (
    <form action={setFishingScheduleAction} className="mt-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-admin-days">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-ink">📅 Open days for students (Japan time)</p>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${s.open ? 'bg-correct/15 text-correct' : 'bg-coral/15 text-coral'}`}
          data-testid="fish-admin-days-state"
          data-open={s.open ? '1' : '0'}
        >
          {s.open ? 'Students can play now' : 'Closed for students now'}
        </span>
      </div>
      <p className="mt-1 text-sm text-ink/60">
        {!s.on
          ? 'Off: students can play every day.'
          : s.open
            ? s.closes_at ? `Open until ${jstAt(s.closes_at)} (Japan time).` : 'Open now.'
            : s.next_open ? `Next opening: ${jstAt(s.next_open)} (Japan time).` : 'No open day chosen.'}{' '}
        Teachers and admins can always play. A round or battle already started may finish.
      </p>
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-1.5">
          <input type="radio" name="on" value="1" defaultChecked={s.on} data-testid="fish-days-on" /> Only on the days below
        </label>
        <label className="flex items-center gap-1.5">
          <input type="radio" name="on" value="0" defaultChecked={!s.on} data-testid="fish-days-off" /> Every day (no limit)
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {DAYS.map((d, i) => (
          <label key={d} className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm ring-1 ring-sand has-[:checked]:bg-indigo/10 has-[:checked]:ring-indigo">
            <input type="checkbox" name="days" value={i + 1} defaultChecked={s.days.includes(i + 1)} data-testid={`fish-day-${i + 1}`} />
            {d}
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1.5">
          <input type="radio" name="all_day" value="1" defaultChecked={allDay} data-testid="fish-allday" /> All day
        </label>
        <label className="flex items-center gap-1.5">
          <input type="radio" name="all_day" value="0" defaultChecked={!allDay} data-testid="fish-hours" /> Only from
        </label>
        <input type="time" name="from" defaultValue={s.from ?? '09:00'} className="rounded-lg px-2 py-1 ring-1 ring-sand" data-testid="fish-from" />
        <span>to</span>
        <input type="time" name="to" defaultValue={s.to ?? '21:00'} className="rounded-lg px-2 py-1 ring-1 ring-sand" data-testid="fish-to" />
      </div>
      <button type="submit" className={`${btn} mt-4 bg-indigo text-white hover:bg-indigo/90`} data-testid="fish-days-save">
        Save open days
      </button>
    </form>
  )
}
