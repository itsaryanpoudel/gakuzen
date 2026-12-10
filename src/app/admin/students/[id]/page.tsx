import Link from 'next/link'
import { countryName } from '@/lib/countries'
import { notFound } from 'next/navigation'
import { requireAdmin, myManagePerms } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import type { DictKey } from '@/lib/i18n'
import { formatDate, scopeLabel, signed } from '@/lib/labels'
import { getDictionary, format } from '@/lib/i18n'
import { Notice } from '@/components/admin/notice'
import {
  adjustCreditsAction,
  deleteCreditTransactionAction,
  deleteStudentAction,
  editCreditTransactionAction,
  setRoleAction,
  setUserBlocksAction,
  setStudentStatusAction,
} from '@/app/admin/actions'
import type { Growth, NotebookEntry, QuizSessionRow } from '@/lib/types'
import { SubmitButton } from '@/components/ui/submit-button'

interface Student {
  id: string
  username: string
  first_name: string
  last_name: string
  email: string
  role: string
  status: string
  suspended_reason: string | null
  suspended_at: string | null
  show_in_community: boolean
  preferred_language: string
  created_at: string
  last_sign_in_at: string | null
  email_confirmed_at: string | null
  spendable_credits: number
  growth: Growth
  notebook_count: number
}

interface Txn {
  id: string
  spendable_delta: number
  lifetime_delta: number
  kind: string
  reason: string | null
  source: string | null
  admin_id: string | null
  created_at: string
  updated_at: string | null
}

const dict = getDictionary('en')
const t = (k: keyof typeof dict, v?: Record<string, string | number>) => format(dict[k], v)

/** "7/10" -> 0.7, for sorting score buckets. */
function ratio(key: string) {
  const [score, outOf] = key.split('/').map(Number)
  return outOf ? score / outOf + outOf / 1e6 : 0
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-5">
      <h2 className="font-heading text-lg text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export default async function AdminStudentPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { ok?: string; error?: string }
}) {
  const { supabase, user } = await requireAdmin()
  const { data } = await supabase.rpc('admin_get_student', { p_user: params.id })
  if (!data) notFound()
  const s = data as Student

  const [{ data: sessionsData }, { data: txnData }, { data: notebookData }, { data: refData }, { data: countryRow }] = await Promise.all([
    supabase.from('quiz_sessions').select('*').eq('user_id', s.id).order('started_at', { ascending: false }).limit(500),
    supabase.from('credit_transactions').select('*').eq('user_id', s.id).order('created_at', { ascending: false }).limit(500),
    supabase.from('notebook_entries').select('*').eq('user_id', s.id).order('created_at', { ascending: false }).limit(500),
    supabase.rpc('admin_referral_users', { p_search: s.username, p_limit: 200 }),
    supabase.from('profiles').select('country_code').eq('id', s.id).maybeSingle<{ country_code: string | null }>(),
  ])
  const ref = ((refData ?? []) as { username: string; referral_code: string; referred_by: string | null; total_referrals: number; referral_impact: number }[]).find(
    (r) => r.username === s.username,
  )
  const country = countryRow?.country_code ?? null
  // Roles & feature blocks (migration 0046)
  const tt = getT()
  const manage = await myManagePerms() // null = the admin
  const isAdminMe = manage === null
  const canBlock = (isAdminMe || manage.includes('m_suspend')) && s.role !== 'admin'
  const [{ data: blockData }, { data: permData }] = canBlock
    ? await Promise.all([supabase.rpc('admin_user_blocks', { p_user: s.id }), supabase.from('permissions').select('key, grp, sort').eq('grp', 'use').order('sort')])
    : [{ data: null }, { data: null }]
  const blocks = (blockData ?? []) as { perm: string; reason: string | null }[]
  const usePerms = ((permData ?? []) as { key: string }[]).map((p) => p.key)
  const blockedSet = new Set(blocks.map((b) => b.perm))
  const sessions = (sessionsData ?? []) as QuizSessionRow[]
  const txns = (txnData ?? []) as Txn[]
  const notebook = (notebookData ?? []) as NotebookEntry[]

  const completed = sessions.filter((x) => x.status === 'completed' && x.mode === 'standard')
  const distribution = new Map<string, number>()
  for (const x of completed) {
    const key = `${x.correct_count}/${x.question_count}`
    distribution.set(key, (distribution.get(key) ?? 0) + 1)
  }
  const byScope = new Map<string, { n: number; correct: number; total: number }>()
  for (const x of completed) {
    const cur = byScope.get(x.scope) ?? { n: 0, correct: 0, total: 0 }
    byScope.set(x.scope, { n: cur.n + 1, correct: cur.correct + x.correct_count, total: cur.total + x.question_count })
  }
  const isSelf = s.id === user.id

  return (
    <div>
      <Link href="/admin/students" className="text-sm text-ink/50 hover:text-ink">
        ← Students
      </Link>
      <h1 className="mt-2 font-heading text-2xl text-ink">
        {s.username}
        {s.role === 'admin' && <span className="ml-3 align-middle text-xs text-vermillion">admin</span>}
        {s.status === 'suspended' && <span className="ml-3 align-middle text-xs text-incorrect">suspended</span>}
      </h1>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      <Section title="Registration information">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {[
            ['Name', `${s.first_name} ${s.last_name}`.trim() || '—'],
            ['Email', s.email],
            ['Email confirmed', s.email_confirmed_at ? formatDate(s.email_confirmed_at) : 'Not yet'],
            ['Joined', formatDate(s.created_at)],
            ['Last login', s.last_sign_in_at ? formatDate(s.last_sign_in_at) : '—'],
            ['Country', country ? `${countryName(country)} (${country})` : 'Not set'],
            ['Language', s.preferred_language === 'ne' ? 'Nepali' : s.preferred_language === 'ja' ? 'Japanese' : 'English'],
            ['Shown in activity/leaderboard', s.show_in_community ? 'Yes' : 'No'],
            ['Growth level', `${s.growth.level} — ${s.growth.name} (${s.growth.lifetime_credits ?? 0} lifetime credits)`],
            ['Referral code', ref?.referral_code ?? '—'],
            ['Referred by', ref?.referred_by ?? '—'],
            ['Referrals', ref ? `${ref.total_referrals} (Referral Impact ${ref.referral_impact})` : '—'],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="w-44 shrink-0 text-ink/50">{k}</dt>
              <dd className="break-all text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        <Link href={`/u/${s.username}`} className="mt-4 inline-block text-sm text-indigo hover:underline">
          Open public profile →
        </Link>
      </Section>

      <Section title="Role">
        {s.role === 'admin' ? (
          <p className="text-sm text-ink/60">Administrator. Admin rights can only be changed in the Supabase SQL Editor.</p>
        ) : !isAdminMe ? (
          <p className="text-sm text-ink/60">{s.role}</p>
        ) : (
          <form action={setRoleAction} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={s.id} />
            <label className="block">
              <span className="mb-1 block text-xs text-ink/60">Role</span>
              <select name="role" defaultValue={s.role} className="input w-48">
                <option value="student">Student</option>
                <option value="senior">Senior</option>
                <option value="teacher">Teacher</option>
                <option value="subadmin">Sub-admin</option>
              </select>
            </label>
            <SubmitButton className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-4 py-2 text-sm text-paper">Save role</SubmitButton>
          </form>
        )}
        <p className="mt-3 text-xs text-ink/50">
          Teachers get a “Teacher” page where they create classes and see the progress, name, email, level and credits of
          the students in their classes (read-only). Manage classes under Admin → Classes.
        </p>
      </Section>

      {canBlock && (
        <div id="blocks">
          <Section title={`🔒 ${tt('block.title')}`}>
            <p className="text-sm text-ink/60">{tt('block.intro')}</p>
            <form action={setUserBlocksAction} className="mt-3 space-y-3" data-testid="block-form">
              <input type="hidden" name="id" value={s.id} />
              <div className="grid gap-2 sm:grid-cols-2">
                {usePerms.map((p) => (
                  <label key={p} className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm ring-1 ring-sand">
                    <input type="checkbox" name="perm" value={p} defaultChecked={blockedSet.has(p)} className="h-5 w-5 accent-incorrect" data-testid={`block-${p}`} />
                    {tt(`perm.${p}` as DictKey)}
                  </label>
                ))}
              </div>
              <label className="block text-sm">
                <span className="mb-1 block text-xs text-ink/60">{tt('block.reason')}</span>
                <input name="reason" maxLength={200} defaultValue={blocks.find((b) => b.reason)?.reason ?? ''} className="input" data-testid="block-reason" />
              </label>
              <SubmitButton className="rounded-xl bg-incorrect px-4 py-2 text-sm text-paper" data-testid="block-save">
                {tt('block.save')}
              </SubmitButton>
            </form>
          </Section>
        </div>
      )}

      <Section title="Account status">
        {isSelf ? (
          <p className="text-sm text-ink/60">This is your own account.</p>
        ) : s.status === 'active' ? (
          <form action={setStudentStatusAction} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={s.id} />
            <input type="hidden" name="status" value="suspended" />
            <label className="block flex-1">
              <span className="mb-1 block text-xs text-ink/60">Reason (recorded in the admin log)</span>
              <input name="reason" required className="input" />
            </label>
            <SubmitButton className="rounded-lg border border-incorrect px-4 py-2 text-sm text-incorrect hover:bg-incorrect/5">
              Suspend account
            </SubmitButton>
          </form>
        ) : (
          <form action={setStudentStatusAction} className="flex flex-wrap items-end gap-3">
            <p className="w-full text-sm text-ink/70">
              Suspended {s.suspended_at ? formatDate(s.suspended_at) : ''}
              {s.suspended_reason ? ` — ${s.suspended_reason}` : ''}
            </p>
            <input type="hidden" name="id" value={s.id} />
            <input type="hidden" name="status" value="active" />
            <label className="block flex-1">
              <span className="mb-1 block text-xs text-ink/60">Reason</span>
              <input name="reason" className="input" />
            </label>
            <SubmitButton className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-4 py-2 text-sm text-paper">Reactivate account</SubmitButton>
          </form>
        )}
        <p className="mt-3 text-xs text-ink/50">
          Suspending blocks login and every learning feature. All records are kept, and reactivating restores access.
        </p>
      </Section>

      <Section title="Credits">
        <div className="flex flex-wrap gap-8 text-sm">
          <p>
            Spendable balance: <span className="font-heading text-xl text-ink">{s.spendable_credits}</span>
          </p>
          <p>
            Lifetime growth credits: <span className="font-heading text-xl text-ink">{s.growth.lifetime_credits ?? 0}</span>
          </p>
        </div>
        <form action={adjustCreditsAction} className="mt-4 grid gap-3 rounded-lg bg-sand/15 p-4 sm:grid-cols-6 sm:items-end">
          <input type="hidden" name="id" value={s.id} />
          <label className="block sm:col-span-1">
            <span className="mb-1 block text-xs text-ink/60">Action</span>
            <select name="kind" className="input">
              <option value="add">Add</option>
              <option value="deduct">Deduct</option>
            </select>
          </label>
          <label className="block sm:col-span-1">
            <span className="mb-1 block text-xs text-ink/60">Amount</span>
            <input name="amount" type="number" min={1} step={1} required className="input" />
          </label>
          <label className="block sm:col-span-3">
            <span className="mb-1 block text-xs text-ink/60">Reason</span>
            <input name="reason" required className="input" />
          </label>
          <SubmitButton className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-4 py-2 text-sm text-paper sm:col-span-1">Save</SubmitButton>
          <label className="flex items-center gap-2 text-xs text-ink/60 sm:col-span-6">
            <input type="checkbox" name="count_toward_growth" defaultChecked className="accent-indigo" />
            Added credits also count toward lifetime growth (deductions never lower growth)
          </label>
        </form>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-sand text-left text-xs text-ink/50">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Reason</th>
                <th className="py-2 pr-3 text-right">Balance</th>
                <th className="py-2 pr-3 text-right">Lifetime</th>
                <th className="py-2">Correct / delete</th>
              </tr>
            </thead>
            <tbody>
              {txns.map((x) => (
                <tr key={x.id} className="border-b border-sand/50 align-top">
                  <td className="py-2 pr-3 text-ink/60">{new Date(x.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Tokyo' })}</td>
                  <td className="py-2 pr-3">{x.kind.replace(/_/g, ' ')}{x.updated_at && <span className="ml-1 text-xs text-vermillion">edited</span>}</td>
                  <td className="py-2 pr-3 text-ink/70">{x.reason}</td>
                  <td className="py-2 pr-3 text-right">{signed(x.spendable_delta)}</td>
                  <td className="py-2 pr-3 text-right">{signed(x.lifetime_delta)}</td>
                  <td className="py-2">
                    <details>
                      <summary className="cursor-pointer text-xs text-indigo">Manage</summary>
                      <form action={editCreditTransactionAction} className="mt-2 grid gap-2">
                        <input type="hidden" name="student" value={s.id} />
                        <input type="hidden" name="transaction" value={x.id} />
                        <div className="flex gap-2">
                          <input name="spendable_delta" type="number" step={1} defaultValue={x.spendable_delta} className="input w-24" aria-label="Balance change" />
                          <input name="lifetime_delta" type="number" step={1} defaultValue={x.lifetime_delta} className="input w-24" aria-label="Lifetime change" />
                        </div>
                        <input name="reason" required placeholder="Reason for correction" className="input" />
                        <SubmitButton className="rounded-lg border border-indigo px-3 py-1 text-xs text-indigo">Save correction</SubmitButton>
                      </form>
                      <form action={deleteCreditTransactionAction} className="mt-2 grid gap-2">
                        <input type="hidden" name="student" value={s.id} />
                        <input type="hidden" name="transaction" value={x.id} />
                        <input name="reason" required placeholder="Reason for deleting" className="input" />
                        <SubmitButton className="rounded-lg border border-incorrect px-3 py-1 text-xs text-incorrect">Delete entry</SubmitButton>
                      </form>
                    </details>
                  </td>
                </tr>
              ))}
              {txns.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-3 text-ink/50">No credit records yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="grid gap-0 lg:grid-cols-2 lg:gap-6">
        <Section title="JLPT progress">
          <ul className="grid grid-cols-3 gap-2 text-sm">
            {['N5', 'N4', 'N3', 'N2', 'N1', 'ALL'].map((lv) => {
              const v = byScope.get(lv)
              return (
                <li key={lv} className="rounded-lg bg-sand/20 px-3 py-2">
                  <p className="text-xs text-ink/50">{lv === 'ALL' ? 'All Levels' : lv}</p>
                  <p>{v ? `${v.n} quizzes · ${Math.round((100 * v.correct) / Math.max(1, v.total))}%` : '—'}</p>
                </li>
              )
            })}
          </ul>
        </Section>
        <Section title="Score distribution">
          {distribution.size === 0 ? (
            <p className="text-sm text-ink/50">No completed quizzes.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {Array.from(distribution.entries())
                .sort((a, b) => ratio(b[0]) - ratio(a[0]))
                .map(([k, n]) => (
                  <li key={k}>
                    {k}: {n} time{n === 1 ? '' : 's'}
                  </li>
                ))}
            </ul>
          )}
        </Section>
      </div>

      <Section title={`Quiz history (${sessions.length})`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-sand text-left text-xs text-ink/50">
                <th className="py-2 pr-3">Started</th>
                <th className="py-2 pr-3">Quiz</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3 text-right">Score</th>
                <th className="py-2 pr-3 text-right">C / W / S / T</th>
                <th className="py-2 text-right">Credits</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((x) => (
                <tr key={x.id} className="border-b border-sand/50">
                  <td className="py-2 pr-3 text-ink/60">{formatDate(x.started_at)}</td>
                  <td className="py-2 pr-3">
                    <Link href={`/admin/students/${s.id}/quiz/${x.id}`} className="text-indigo hover:underline">
                      {x.mode === 'notebook' ? 'Notebook practice' : `${scopeLabel(x.scope, t)} · ${x.category}`}
                    </Link>
                  </td>
                  <td className="py-2 pr-3 text-ink/60">{x.status}</td>
                  <td className="py-2 pr-3 text-right">{x.correct_count}/{x.question_count}</td>
                  <td className="py-2 pr-3 text-right text-ink/60">
                    {x.correct_count} / {x.wrong_count} / {x.skipped_count} / {x.timeout_count}
                  </td>
                  <td className="py-2 text-right">{signed(x.credits_change)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title={`Study Notebook (${notebook.length})`}>
        {notebook.length === 0 ? (
          <p className="text-sm text-ink/50">Empty.</p>
        ) : (
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {notebook.map((n) => (
              <li key={n.id} className="rounded-lg bg-sand/15 px-3 py-2">
                <span lang="ja" className="font-heading text-base">{n.prompt}</span> → {n.correct_answer}
                <span className="ml-2 text-xs text-ink/50">
                  {n.level} · {n.reason}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {!isSelf && isAdminMe && s.role !== 'admin' && (
        <section className="mt-8 rounded-lg border border-incorrect/50 p-5">
          <h2 className="font-heading text-lg text-incorrect">Permanently delete account</h2>
          <p className="mt-2 text-sm text-ink/70">
            This deletes the login, profile, quiz history, Study Notebook and credit records for this student. It cannot be
            undone. An entry is kept in the admin log. Consider suspending instead.
          </p>
          <form action={deleteStudentAction} className="mt-4 grid gap-3 sm:grid-cols-3 sm:items-end">
            <input type="hidden" name="id" value={s.id} />
            <label className="block">
              <span className="mb-1 block text-xs text-ink/60">
                Type <strong>{s.username}</strong> to confirm
              </span>
              <input name="confirm_username" required autoComplete="off" className="input" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-ink/60">Reason</span>
              <input name="reason" required className="input" />
            </label>
            <SubmitButton className="rounded-lg bg-incorrect px-4 py-2 text-sm text-paper">Delete permanently</SubmitButton>
          </form>
        </section>
      )}
    </div>
  )
}
