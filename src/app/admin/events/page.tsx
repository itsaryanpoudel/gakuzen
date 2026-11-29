import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { ConfirmSubmit } from '@/components/events/confirm-submit'
import { adminDeleteEventAction, adminSetEventStatusAction } from '@/app/actions/events'
import {
  CATEGORY_ICON,
  EVENT_CATEGORIES,
  EVENT_STATUSES,
  STATE_STYLE,
  displayState,
  formatJst,
  type DisplayState,
  type EventCategory,
} from '@/lib/events'

export const dynamic = 'force-dynamic'

interface Row {
  id: string
  title: string
  category: EventCategory
  status: string
  audience: string
  publish_at: string
  starts_at: string | null
  ends_at: string | null
  requires_confirmation: boolean
  reward_credits: number | null
  created_by_role: 'admin' | 'teacher'
  sender_username: string | null
  target_summary: string | null
}

const CAT_LABEL: Record<EventCategory, string> = { announcement: 'Announcement', event: 'Event', challenge: 'Challenge' }
const STATE_LABEL: Record<DisplayState, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  live: 'Published',
  ended: 'Ended',
  completed: 'Completed',
}

function audienceText(r: Row) {
  if (r.audience === 'everyone') return 'Everyone'
  const who = r.target_summary ?? ''
  return r.audience === 'classes' ? `Class: ${who}` : `Students: ${who}`
}

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: { ok?: string; error?: string; category?: string; status?: string; q?: string }
}) {
  const { supabase } = await requireAdmin()
  const category = EVENT_CATEGORIES.includes(searchParams.category as EventCategory) ? searchParams.category! : ''
  const status = (EVENT_STATUSES as string[]).includes(searchParams.status ?? '') ? searchParams.status! : ''
  const q = (searchParams.q ?? '').trim().slice(0, 100)

  const { data, error } = await supabase.rpc('admin_list_events', {
    p_category: category || null,
    p_status: status || null,
    p_search: q || null,
  })
  const rows = (data ?? []) as Row[]
  const ids = rows.filter((r) => r.requires_confirmation && r.status !== 'draft').map((r) => r.id)
  const { data: countData } = ids.length ? await supabase.rpc('event_counts', { p_ids: ids }) : { data: [] }
  const counts = new Map(
    ((countData ?? []) as { event_id: string; recipients: number; confirmed: number }[]).map((c) => [c.event_id, c]),
  )
  const now = Date.now()

  const actions = (r: Row) => {
    const state = displayState(r, now)
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Link href={`/admin/events/${r.id}`} className="rounded-lg px-2.5 py-1 text-xs text-indigo ring-1 ring-indigo/30 hover:bg-indigo/5">
          Edit
        </Link>
        <form action={adminSetEventStatusAction}>
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="return_to" value="list" />
          {state === 'draft' ? (
            <SubmitButton name="status" value="published" className="rounded-lg bg-correct px-2.5 py-1 text-xs text-white">
              Publish
            </SubmitButton>
          ) : (
            <SubmitButton name="status" value="draft" className="rounded-lg px-2.5 py-1 text-xs text-ink/70 ring-1 ring-sand hover:bg-sand/30">
              Unpublish
            </SubmitButton>
          )}
        </form>
        <form action={adminDeleteEventAction}>
          <input type="hidden" name="id" value={r.id} />
          <ConfirmSubmit
            message={`Delete “${r.title}”? This cannot be undone.`}
            className="rounded-lg px-2.5 py-1 text-xs text-incorrect ring-1 ring-incorrect/30 hover:bg-incorrect/5"
          >
            Delete
          </ConfirmSubmit>
        </form>
      </div>
    )
  }

  const stateBadge = (r: Row) => {
    const s = displayState(r, now)
    return <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${STATE_STYLE[s]}`}>{STATE_LABEL[s]}</span>
  }
  const confirmText = (r: Row) => {
    if (!r.requires_confirmation) return '—'
    const c = counts.get(r.id)
    return c ? `${c.confirmed} / ${c.recipients}` : 'Yes'
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl text-ink">Events & Announcements</h1>
        <Link
          href="/admin/events/new"
          className="rounded-xl bg-indigo px-4 py-2 text-sm font-medium text-paper shadow-sm transition active:scale-[0.97]"
        >
          + New entry
        </Link>
      </div>
      <p className="mt-2 max-w-3xl text-sm text-ink/60">
        Challenges, events and announcements for everyone, whole classes or selected students. Students see the newest
        three on their dashboard. Teachers can also send messages to their own classes (shown here with the teacher’s
        name).
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error ?? (error ? error.message : undefined)} />
      </div>

      <form key={`${q}|${category}|${status}`} className="flex flex-wrap items-end gap-2 rounded-xl bg-sand/15 p-3" role="search">
        <label className="block min-w-[12rem] flex-1">
          <span className="mb-1 block text-xs text-ink/60">Search by title</span>
          <input name="q" defaultValue={q} className="input py-1.5 text-sm" placeholder="Title…" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-ink/60">Category</span>
          <select name="category" defaultValue={category} className="input py-1.5 text-sm">
            <option value="">All</option>
            {EVENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CAT_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-ink/60">Status</span>
          <select name="status" defaultValue={status} className="input py-1.5 text-sm">
            <option value="">All</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="completed">Completed</option>
          </select>
        </label>
        <SubmitButton className="rounded-xl bg-ink px-4 py-2 text-sm text-paper transition active:scale-[0.97]">Filter</SubmitButton>
        {(q || category || status) && (
          <Link href="/admin/events" className="px-2 py-2 text-sm text-indigo hover:underline">
            Clear
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <p className="mt-8 text-sm text-ink/50">{q || category || status ? 'Nothing matches these filters.' : 'No entries yet.'}</p>
      ) : (
        <>
          {/* Desktop: table */}
          <div className="mt-6 hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-sand text-left text-xs text-ink/50">
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">For</th>
                  <th className="py-2 pr-3">Published</th>
                  <th className="py-2 pr-3">Dates</th>
                  <th className="py-2 pr-3 text-right">Confirmed</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-sand/50 align-top" data-testid="event-row">
                    <td className="max-w-[18rem] py-2.5 pr-3">
                      <Link href={`/admin/events/${r.id}`} className="font-medium text-indigo hover:underline">
                        <span aria-hidden="true">{CATEGORY_ICON[r.category]} </span>
                        {r.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-ink/50">
                        {CAT_LABEL[r.category]}
                        {r.reward_credits ? ` · Prize ${r.reward_credits} credits` : ''}
                        {r.created_by_role === 'teacher' ? ` · by teacher ${r.sender_username ?? ''}` : ''}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3">{stateBadge(r)}</td>
                    <td className="max-w-[12rem] truncate py-2.5 pr-3 text-ink/70" title={audienceText(r)}>
                      {audienceText(r)}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-ink/70">{formatJst(r.publish_at)}</td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-ink/70">
                      {r.starts_at || r.ends_at ? `${formatJst(r.starts_at) || '…'} – ${formatJst(r.ends_at) || '…'}` : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-ink/70">{confirmText(r)}</td>
                    <td className="py-2.5">{actions(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone: cards */}
          <ul className="mt-5 space-y-3 md:hidden">
            {rows.map((r) => (
              <li key={r.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="event-card">
                <div className="flex items-start gap-3">
                  <span className="text-2xl leading-none" aria-hidden="true">
                    {CATEGORY_ICON[r.category]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/events/${r.id}`} className="font-medium text-ink hover:text-indigo">
                      {r.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-ink/50">
                      {CAT_LABEL[r.category]} · {audienceText(r)}
                    </p>
                  </div>
                  {stateBadge(r)}
                </div>
                <p className="mt-2 text-xs text-ink/60">
                  {formatJst(r.publish_at)}
                  {r.requires_confirmation ? ` · Confirmed ${confirmText(r)}` : ''}
                  {r.reward_credits ? ` · Prize ${r.reward_credits}` : ''}
                </p>
                <div className="mt-3">{actions(r)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
