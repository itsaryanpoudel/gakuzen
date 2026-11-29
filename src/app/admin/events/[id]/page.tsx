import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { ConfirmSubmit } from '@/components/events/confirm-submit'
import { ConfirmationList } from '@/components/events/confirmation-list'
import { AdminEventForm, type AdminEventValues } from '@/components/events/admin-event-form'
import { adminAwardRewardAction, adminDeleteEventAction, adminSetEventStatusAction } from '@/app/actions/events'
import { loadAudience } from '@/lib/events-server'
import { STATE_STYLE, displayState, formatJst, type ConfirmationRow } from '@/lib/events'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const STATE_LABEL = { draft: 'Draft', scheduled: 'Scheduled', live: 'Published', ended: 'Ended', completed: 'Completed' }

type Event = AdminEventValues & {
  id: string
  publish_at: string
  created_by_role: 'admin' | 'teacher'
  sender_username: string | null
  created_at: string
  updated_at: string
}

export default async function AdminEventPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { ok?: string; error?: string }
}) {
  if (!UUID.test(params.id)) notFound()
  const { supabase } = await requireAdmin()
  const { data } = await supabase.rpc('get_event', { p_id: params.id })
  if (!data) notFound()
  const e = data as Event

  const [{ classes, students }, confRes, rewardRes] = await Promise.all([
    loadAudience(supabase, 'admin'),
    e.status !== 'draft' ? supabase.rpc('event_confirmation_status', { p_id: e.id }) : Promise.resolve({ data: [] }),
    e.reward_credits
      ? supabase.from('credit_transactions').select('user_id, created_at').eq('source', `event:${e.id}`)
      : Promise.resolve({ data: [] }),
  ])
  const recipients = (confRes.data ?? []) as ConfirmationRow[]
  const nameOf = new Map([
    ...students.map((s) => [s.id, s.username] as const),
    ...recipients.map((r) => [r.user_id, r.username] as const),
  ])
  const winners = ((rewardRes.data ?? []) as { user_id: string; created_at: string }[]).map((w) => ({
    ...w,
    username: nameOf.get(w.user_id) ?? '—',
  }))
  const state = displayState(e)

  return (
    <div>
      <Link href="/admin/events" className="text-sm text-indigo hover:underline">
        ← Events & Announcements
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-heading text-2xl text-ink">{e.title}</h1>
        <span className={`rounded-full px-2.5 py-0.5 text-xs ${STATE_STYLE[state]}`} data-testid="event-state">
          {STATE_LABEL[state]}
        </span>
      </div>
      <p className="mt-1 text-xs text-ink/50">
        {e.created_by_role === 'teacher' ? `Sent by teacher ${e.sender_username ?? ''}` : `Created by ${e.sender_username ?? 'admin'}`}
        {' · '}last changed {formatJst(e.updated_at)} (Japan time)
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <form action={adminSetEventStatusAction} className="flex flex-wrap gap-2">
          <input type="hidden" name="id" value={e.id} />
          {e.status !== 'published' && (
            <SubmitButton name="status" value="published" className="rounded-xl bg-correct px-4 py-2 text-sm font-medium text-white transition active:scale-[0.97]">
              Publish
            </SubmitButton>
          )}
          {e.status !== 'draft' && (
            <SubmitButton name="status" value="draft" className="rounded-xl px-4 py-2 text-sm text-ink/80 ring-1 ring-sand transition hover:bg-sand/30 active:scale-[0.97]">
              Unpublish (back to draft)
            </SubmitButton>
          )}
          {e.status !== 'completed' && (
            <SubmitButton name="status" value="completed" className="rounded-xl px-4 py-2 text-sm text-ink/80 ring-1 ring-sand transition hover:bg-sand/30 active:scale-[0.97]">
              Mark as completed
            </SubmitButton>
          )}
        </form>
        {e.status !== 'draft' && (
          <Link href={`/events/${e.id}`} className="rounded-xl px-4 py-2 text-sm text-indigo ring-1 ring-indigo/30 hover:bg-indigo/5">
            View as students see it
          </Link>
        )}
        <form action={adminDeleteEventAction} className="ml-auto">
          <input type="hidden" name="id" value={e.id} />
          <ConfirmSubmit
            message={`Delete “${e.title}”? Students will no longer see it. This cannot be undone.`}
            className="rounded-xl px-4 py-2 text-sm text-incorrect ring-1 ring-incorrect/30 transition hover:bg-incorrect/5 active:scale-[0.97]"
          >
            Delete
          </ConfirmSubmit>
        </form>
      </div>

      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-6">
          <AdminEventForm values={e} classes={classes} students={students} />
        </div>

        <div className="space-y-6">
          {e.status === 'draft' ? (
            <p className="rounded-2xl bg-sand/20 p-4 text-sm text-ink/60">
              This is a draft: nobody else can see it yet. Publish it to send it to its audience.
            </p>
          ) : e.requires_confirmation ? (
            <ConfirmationList
              rows={recipients}
              formatDate={(d) => formatJst(d)}
              labels={{
                title: 'Who pressed “OK, got it”',
                count: '{n} / {total} confirmed',
                gotIt: 'Got it',
                notYet: 'Not yet (まだ)',
                none: 'Nobody is in this audience yet.',
              }}
            />
          ) : (
            <p className="rounded-2xl bg-white p-4 text-sm text-ink/70 shadow-sm ring-1 ring-sand">
              Sent to <strong>{recipients.length}</strong> {recipients.length === 1 ? 'person' : 'people'}. Turn on
              “Confirmation required” to see who has read it.
            </p>
          )}

          {e.reward_credits ? (
            <section className="rounded-2xl bg-sun/10 p-4 ring-1 ring-sun/40 sm:p-5">
              <h2 className="font-heading text-lg text-ink">🏆 Give prize · {e.reward_credits} credits</h2>
              <p className="mt-1 text-xs text-ink/60">
                Enter the winners’ usernames (separated by spaces, commas or new lines). Each student can get this prize
                only once; it is added to their credits and the admin log.
              </p>
              <form action={adminAwardRewardAction} className="mt-3 space-y-2">
                <input type="hidden" name="id" value={e.id} />
                <textarea name="usernames" rows={3} required className="input text-sm" placeholder="tanaka, priya_s" />
                <input name="reason" maxLength={200} className="input text-sm" placeholder={`Reason (default: “Reward: ${e.title}”)`} />
                <SubmitButton className="rounded-xl bg-sun px-4 py-2 text-sm font-medium text-ink shadow-sm transition active:scale-[0.97]">
                  Give prize
                </SubmitButton>
              </form>
              {winners.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/60">
                    Already received · {winners.length}
                  </h3>
                  <ul className="mt-1 space-y-0.5 text-sm" data-testid="winners">
                    {winners.map((w) => (
                      <li key={w.user_id} className="flex justify-between gap-2">
                        <span>@{w.username}</span>
                        <span className="text-xs text-ink/50">{formatJst(w.created_at)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  )
}
