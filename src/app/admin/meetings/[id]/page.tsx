import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { ConfirmSubmit } from '@/components/events/confirm-submit'
import { SubmitButton } from '@/components/ui/submit-button'
import { MeetingRoomForm } from '@/components/admin/meeting-room-form'
import { MeetingPdfButton } from '@/components/admin/meeting-pdf-button'
import { formatDate } from '@/lib/labels'
import { isMeetingId, statusChip, whoText, type AdminMeetingRoomDetail } from '@/lib/meetings'
import type { RoleOption } from '@/lib/popups'
import { closeMeetingRoomAction, eraseMeetingRoomAction, reopenMeetingRoomAction } from '../actions'

export const dynamic = 'force-dynamic'

/** One meeting room: edit + close (open), or PDF → erase / reopen (closed). */
export default async function AdminMeetingRoomPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { ok?: string; error?: string }
}) {
  const { supabase } = await requireAdmin()
  if (!isMeetingId(params.id)) notFound()
  const [{ data, error }, { data: roleData }] = await Promise.all([
    supabase.rpc('admin_get_meeting_room', { p_room: params.id }),
    supabase.from('roles').select('key, name').order('sort'),
  ])
  if (error?.message?.includes('meeting_not_found')) notFound()
  const room = data as AdminMeetingRoomDetail | null
  const roles = (roleData ?? []) as RoleOption[]
  if (!room) {
    return <Notice error="This room could not be loaded. Has migration 0020 been run in Supabase?" />
  }
  const chip = statusChip(room)
  const step = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-5'

  return (
    <div className="max-w-2xl">
      <Link href="/admin/meetings" className="text-sm text-indigo hover:underline">
        ← Meeting Rooms
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <h1 className="font-heading text-2xl text-ink" data-testid="meeting-admin-title">
          {room.title}
        </h1>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${chip.cls}`} data-testid="meeting-admin-status">
          {chip.text}
        </span>
      </div>
      <p className="mt-1 text-sm text-ink/60">
        {whoText(room.roles, room.named.length, roles)} · {room.people} can open it · {room.messages} messages · opened{' '}
        {formatDate(room.created_at)}
        {room.closed_at ? ` · closed ${formatDate(room.closed_at)}` : ''}
      </p>

      <div className="mt-5">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      {room.status === 'open' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start gap-3">
            <Link href={`/meetings/${room.id}`} className="rounded-xl bg-indigo px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo/90" data-testid="meeting-open-chat">
              💬 Open chat
            </Link>
            <MeetingPdfButton roomId={room.id} closed={false} roles={roles} primary={false} />
          </div>

          <MeetingRoomForm initial={{ id: room.id, title: room.title, description: room.description, roles: room.roles, named: room.named }} roles={roles} />

          <section className="rounded-2xl border border-vermillion/40 bg-vermillion/5 p-4 sm:p-5">
            <h2 className="font-semibold text-ink">Close this room</h2>
            <p className="mt-1 text-sm text-ink/70">
              Nobody can write any more and members no longer see it. Then you download the PDF and erase the room from the
              server. You can reopen it until it is erased.
            </p>
            <form action={closeMeetingRoomAction} className="mt-3">
              <input type="hidden" name="id" value={room.id} />
              <ConfirmSubmit
                message={`Close “${room.title}”? Nobody will be able to read or write in it until you reopen it.`}
                className="rounded-xl bg-vermillion px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-vermillion/90"
                data-testid="meeting-close"
              >
                🔒 Close room
              </ConfirmSubmit>
            </form>
          </section>
        </div>
      ) : (
        <ol className="space-y-4" data-testid="meeting-closed-steps">
          <li className={step}>
            <p className="text-xs font-bold uppercase tracking-wide text-indigo">Step 1</p>
            <h2 className="mt-0.5 font-semibold text-ink">Download the PDF</h2>
            <p className="mt-1 text-sm text-ink/70">
              The whole chat — every message with name, role, date and time (Japan time) — as a PDF on this device. On iPhone
              or iPad, choose “Download”, then find it in the Files app.
            </p>
            <div className="mt-3">
              <MeetingPdfButton roomId={room.id} closed roles={roles} />
            </div>
            {room.exported_at && (
              <p className="mt-2 text-xs text-correct" data-testid="meeting-exported">
                ✓ PDF downloaded on {formatDate(room.exported_at)}.
              </p>
            )}
          </li>
          <li className={`${step} ${room.exported_at ? '' : 'opacity-60'}`}>
            <p className="text-xs font-bold uppercase tracking-wide text-incorrect">Step 2</p>
            <h2 className="mt-0.5 font-semibold text-ink">Erase from the server</h2>
            <p className="mt-1 text-sm text-ink/70">
              Deletes the room and all {room.messages} messages for good, to save space. Only a short line stays in the Admin
              Log (name, dates, number of messages — never the messages). This cannot be undone.
            </p>
            <form action={eraseMeetingRoomAction} className="mt-3">
              <input type="hidden" name="id" value={room.id} />
              <input type="hidden" name="title" value={room.title} />
              {room.exported_at ? (
                <ConfirmSubmit
                  message={`Erase “${room.title}” and its ${room.messages} messages from the server for good? Make sure the PDF opens on your device first.`}
                  className="rounded-xl bg-incorrect px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-incorrect/90"
                  data-testid="meeting-erase"
                >
                  🗑 Erase from server
                </ConfirmSubmit>
              ) : (
                <button type="button" disabled className="cursor-not-allowed rounded-xl bg-incorrect/50 px-5 py-2.5 text-sm font-semibold text-white" data-testid="meeting-erase-locked">
                  🗑 Erase from server (download the PDF first)
                </button>
              )}
            </form>
          </li>
          <li className="px-1">
            <form action={reopenMeetingRoomAction} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="id" value={room.id} />
              <SubmitButton className="rounded-lg px-3 py-1.5 text-sm text-ink/70 ring-1 ring-sand hover:bg-sand/30" data-testid="meeting-reopen">
                ↩ Reopen room
              </SubmitButton>
              <span className="text-xs text-ink/50">Closed by mistake? Reopen it — members can read and write again.</span>
            </form>
          </li>
        </ol>
      )}
    </div>
  )
}
