import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { formatDate, timeAgo } from '@/lib/labels'
import { statusChip, whoText, type AdminMeetingRoom } from '@/lib/meetings'
import type { RoleOption } from '@/lib/popups'

export const dynamic = 'force-dynamic'

export default async function AdminMeetingsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const [{ data, error }, { data: roleData }] = await Promise.all([
    supabase.rpc('admin_meeting_rooms'),
    supabase.from('roles').select('key, name').order('sort'),
  ])
  const rows = (data ?? []) as AdminMeetingRoom[]
  const roles = (roleData ?? []) as RoleOption[]

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl text-ink">Meeting Rooms</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink/60">
            Group chats that only admins can open and close. Choose whole roles (anyone who has the role, now or later) and/or
            people by name. Text and emoji only. Messages stay until you close the room. After closing: download the PDF, then
            erase the room from the server to save space.
          </p>
        </div>
        <Link href="/admin/meetings/new" className="rounded-xl bg-indigo px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo/90" data-testid="meeting-new">
          ＋ New meeting room
        </Link>
      </div>

      <div className="mt-5">
        <Notice ok={searchParams.ok} error={searchParams.error ?? (error ? 'Meeting rooms could not be loaded. Has migration 0020 been run in Supabase?' : undefined)} />
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-ink/60 ring-1 ring-sand">
          No meeting rooms. Press “＋ New meeting room” to open one.
        </p>
      ) : (
        <ul className="space-y-3" data-testid="meeting-admin-list">
          {rows.map((r) => {
            const chip = statusChip(r)
            return (
              <li key={r.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="meeting-admin-row">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${chip.cls}`}>{chip.text}</span>
                    <p className="mt-1.5 font-semibold text-ink">{r.title}</p>
                    {r.description && <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-sm text-ink/60">{r.description}</p>}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {r.status === 'open' && (
                      <Link href={`/meetings/${r.id}`} className="rounded-lg bg-indigo px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo/90">
                        💬 Open chat
                      </Link>
                    )}
                    <Link href={`/admin/meetings/${r.id}`} className="rounded-lg px-3 py-1.5 text-sm text-indigo ring-1 ring-indigo/40 hover:bg-indigo/5" data-testid="meeting-admin-manage">
                      {r.status === 'open' ? 'Edit / close' : 'PDF / erase'}
                    </Link>
                  </div>
                </div>
                <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-ink/60 sm:grid-cols-2">
                  <div>
                    <dt className="inline font-semibold text-ink/70">Who: </dt>
                    <dd className="inline">{whoText(r.roles, r.named, roles)} · {r.people} can open it (admins included)</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-ink/70">Messages: </dt>
                    <dd className="inline">
                      {r.messages}
                      {r.last_at ? ` · last ${timeAgo(r.last_at)}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-ink/70">Opened: </dt>
                    <dd className="inline">{formatDate(r.created_at)}</dd>
                  </div>
                  {r.closed_at && (
                    <div>
                      <dt className="inline font-semibold text-ink/70">Closed: </dt>
                      <dd className="inline">{formatDate(r.closed_at)}</dd>
                    </div>
                  )}
                </dl>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
