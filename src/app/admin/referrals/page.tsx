import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { formatDate } from '@/lib/labels'
import { Notice } from '@/components/admin/notice'

export const dynamic = 'force-dynamic'

const PAGE = 50
const DATE = /^\d{4}-\d{2}-\d{2}$/

interface UserRow {
  user_id: string
  username: string
  full_name: string
  role: string
  status: string
  joined_at: string
  referral_code: string
  referred_by: string | null
  total_referrals: number
  referral_impact: number
  pending_referrals: number
  total_count: number
}
interface RecordRow {
  referred_id: string
  referred_username: string
  referred_name: string
  referred_email: string
  joined_at: string
  level: number
  referrer_id: string
  referrer_username: string
  via: 'link' | 'code'
  flags: string[]
  total_count: number
}

const FLAG: Record<string, { label: string; help: string }> = {
  unconfirmed: { label: 'Email not confirmed', help: 'Not counted until the email address is confirmed.' },
  same_email: { label: 'Same email', help: 'Another account has the same email apart from dots or a “+tag”.' },
  same_name: { label: 'Same name', help: 'Another account has exactly the same full name.' },
  burst: { label: 'Many at once', help: 'The referrer brought 5 or more accounts within 24 hours.' },
  suspended: { label: 'Suspended', help: 'This account is suspended (still listed and counted).' },
  no_quiz: { label: 'No quiz yet', help: 'Joined 7+ days ago and has not finished a quiz.' },
}

export default async function AdminReferralsPage({
  searchParams,
}: {
  searchParams: { view?: string; q?: string; from?: string; to?: string; flagged?: string; page?: string }
}) {
  const { supabase } = await requireAdmin()
  const view = searchParams.view === 'records' ? 'records' : 'people'
  const q = (searchParams.q ?? '').trim().slice(0, 60)
  const from = DATE.test(searchParams.from ?? '') ? searchParams.from! : ''
  const to = DATE.test(searchParams.to ?? '') ? searchParams.to! : ''
  const flagged = searchParams.flagged === '1'
  const page = Math.max(1, Number.parseInt(searchParams.page ?? '1', 10) || 1)
  const offset = (page - 1) * PAGE

  const res =
    view === 'people'
      ? await supabase.rpc('admin_referral_users', {
          p_search: q || null, p_from: from || null, p_to: to || null, p_limit: PAGE, p_offset: offset,
        })
      : await supabase.rpc('admin_referral_records', {
          p_search: q || null, p_from: from || null, p_to: to || null, p_flagged: flagged, p_limit: PAGE, p_offset: offset,
        })
  const users = view === 'people' ? ((res.data ?? []) as UserRow[]) : []
  const records = view === 'records' ? ((res.data ?? []) as RecordRow[]) : []
  const total = (view === 'people' ? users[0]?.total_count : records[0]?.total_count) ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE))

  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ view, ...(q && { q }), ...(from && { from }), ...(to && { to }), ...(flagged && { flagged: '1' }), ...extra })
    return `/admin/referrals?${p.toString()}`
  }
  const tab = (v: 'people' | 'records', label: string) => (
    <Link
      href={`/admin/referrals?view=${v}`}
      aria-current={view === v ? 'page' : undefined}
      className={`rounded-lg px-4 py-1.5 text-sm ${view === v ? 'bg-white font-medium text-indigo shadow-sm' : 'text-ink/60 hover:text-ink'}`}
    >
      {label}
    </Link>
  )

  return (
    <div>
      <h1 className="font-heading text-2xl text-ink">Referrals</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink/60">
        Who brought whom to Gakuzen. <strong>Total referrals</strong> counts accounts with a confirmed email;
        <strong> Referral Impact</strong> is the sum of those people’s current growth levels. This is not a reward
        system — nothing is given for referrals. A referrer is set only when an account is created and can’t be changed.
      </p>
      <div className="mt-5">
        <Notice error={res.error ? res.error.message : undefined} />
      </div>

      <div className="inline-flex gap-1 rounded-xl bg-sand/30 p-1">
        {tab('people', 'All users')}
        {tab('records', 'Who referred whom')}
      </div>

      <form key={`${view}|${q}|${from}|${to}|${flagged}`} className="mt-4 flex flex-wrap items-end gap-2 rounded-xl bg-sand/15 p-3" role="search">
        <input type="hidden" name="view" value={view} />
        <label className="block min-w-[10rem] flex-1">
          <span className="mb-1 block text-xs text-ink/60">Username{view === 'people' ? ' or referral code' : ' (new account or referrer)'}</span>
          <input name="q" defaultValue={q} className="input py-1.5 text-sm" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-ink/60">Joined from</span>
          <input type="date" name="from" defaultValue={from} className="input py-1.5 text-sm" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-ink/60">to</span>
          <input type="date" name="to" defaultValue={to} className="input py-1.5 text-sm" />
        </label>
        {view === 'records' && (
          <label className="flex items-center gap-2 pb-2 text-sm text-ink/80">
            <input type="checkbox" name="flagged" value="1" defaultChecked={flagged} className="h-4 w-4 accent-vermillion" />
            Only with warnings
          </label>
        )}
        <button className="rounded-xl bg-ink px-4 py-2 text-sm text-paper transition active:scale-[0.97]">Filter</button>
        {(q || from || to || flagged) && (
          <Link href={`/admin/referrals?view=${view}`} className="px-2 py-2 text-sm text-indigo hover:underline">
            Clear
          </Link>
        )}
      </form>

      <p className="mt-4 text-sm text-ink/60" data-testid="ref-count">
        {total} {view === 'people' ? (total === 1 ? 'user' : 'users') : total === 1 ? 'referral' : 'referrals'}
      </p>

      {view === 'people' ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm" data-testid="ref-users">
            <thead>
              <tr className="border-b border-sand text-left text-xs text-ink/50">
                <th className="py-2 pr-3">User</th>
                <th className="py-2 pr-3">Joined</th>
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3">Referred by</th>
                <th className="py-2 pr-3 text-right">Total referrals</th>
                <th className="py-2 pr-3 text-right">Referral Impact</th>
                <th className="py-2 text-right">Not confirmed</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.user_id} className="border-b border-sand/50">
                  <td className="py-2 pr-3">
                    <Link href={`/admin/students/${u.user_id}`} className="text-indigo hover:underline">
                      {u.username}
                    </Link>
                    <span className="block text-xs text-ink/50">
                      {u.full_name}
                      {u.role !== 'student' ? ` · ${u.role}` : ''}
                      {u.status !== 'active' ? ` · ${u.status}` : ''}
                    </span>
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 text-ink/70">{formatDate(u.joined_at)}</td>
                  <td className="py-2 pr-3 font-mono text-xs tracking-wider">{u.referral_code}</td>
                  <td className="py-2 pr-3 text-ink/70">{u.referred_by ?? '—'}</td>
                  <td className="py-2 pr-3 text-right font-semibold tabular-nums">
                    {u.total_referrals > 0 ? (
                      <Link href={`/admin/referrals?view=records&q=${encodeURIComponent(u.username)}`} className="text-indigo hover:underline">
                        {u.total_referrals}
                      </Link>
                    ) : (
                      0
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right font-semibold tabular-nums">{u.referral_impact}</td>
                  <td className="py-2 text-right tabular-nums text-ink/60">{u.pending_referrals || ''}</td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-4 text-ink/50">Nothing found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm" data-testid="ref-records">
              <thead>
                <tr className="border-b border-sand text-left text-xs text-ink/50">
                  <th className="py-2 pr-3">New account</th>
                  <th className="py-2 pr-3">Joined</th>
                  <th className="py-2 pr-3 text-right">Level</th>
                  <th className="py-2 pr-3">Referred by</th>
                  <th className="py-2 pr-3">How</th>
                  <th className="py-2">Warnings</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.referred_id} className="border-b border-sand/50 align-top">
                    <td className="py-2 pr-3">
                      <Link href={`/admin/students/${r.referred_id}`} className="text-indigo hover:underline">
                        {r.referred_username}
                      </Link>
                      <span className="block text-xs text-ink/50">
                        {r.referred_name} · {r.referred_email}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 text-ink/70">{formatDate(r.joined_at)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.level}</td>
                    <td className="py-2 pr-3">
                      <Link href={`/admin/students/${r.referrer_id}`} className="hover:underline">
                        {r.referrer_username}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-ink/70">{r.via === 'link' ? 'Link' : 'Code'}</td>
                    <td className="py-2">
                      <div className="flex flex-wrap gap-1">
                        {r.flags.map((f) => (
                          <span
                            key={f}
                            title={FLAG[f]?.help}
                            className={`rounded-full px-2 py-0.5 text-xs ${
                              f === 'unconfirmed' || f === 'no_quiz' ? 'bg-sand/60 text-ink/70' : 'bg-vermillion/10 text-vermillion'
                            }`}
                          >
                            {FLAG[f]?.label ?? f}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
                {records.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-4 text-ink/50">Nothing found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <dl className="mt-4 grid max-w-3xl gap-x-4 gap-y-1 text-xs text-ink/60 sm:grid-cols-[auto_1fr]">
            {Object.values(FLAG).map((f) => (
              <div key={f.label} className="contents">
                <dt className="font-medium text-ink/70">{f.label}</dt>
                <dd>{f.help}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {pages > 1 && (
        <div className="mt-4 flex items-center gap-3 text-sm">
          {page > 1 && (
            <Link href={qs({ page: String(page - 1) })} className="text-indigo hover:underline">
              ← Previous
            </Link>
          )}
          <span className="text-ink/50">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={qs({ page: String(page + 1) })} className="text-indigo hover:underline">
              Next →
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
