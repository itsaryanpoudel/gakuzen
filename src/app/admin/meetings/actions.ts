'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { isMeetingId, type MeetingPerson, type MeetingTranscript } from '@/lib/meetings'

/**
 * Admin → Meeting rooms (migration 0020): create / edit, close, reopen,
 * PDF, erase. The database checks admin rights again on every call.
 */
export interface MeetingFormState {
  error?: string
}

/** Unknown usernames are listed by name, so the admin can fix them. */
function adminError(error: { message?: string } | null): string {
  const m = /user_not_found:\s*(.+)$/.exec(error?.message ?? '')
  return m ? `No account with this username: ${m[1]}` : friendlyError(error)
}

/** Create (no id) or edit an open room. */
export async function saveMeetingRoomAction(_prev: MeetingFormState | null, formData: FormData): Promise<MeetingFormState> {
  const { supabase } = await requireAdmin()
  const str = (k: string) => String(formData.get(k) ?? '').trim()
  const id = str('id')
  const { data, error } = await supabase.rpc('admin_save_meeting_room', {
    p_id: isMeetingId(id) ? id : null,
    p_title: str('title'),
    p_description: str('description').replace(/\r\n?/g, '\n'),
    p_roles: formData.getAll('roles').map(String),
    p_usernames: formData.getAll('usernames').map(String),
  })
  if (error) return { error: adminError(error) }
  revalidatePath('/admin/meetings')
  revalidatePath('/', 'layout') // the Meetings tile appears for the people in it
  const roomId = String(data)
  redirect(`/admin/meetings/${roomId}?ok=${encodeURIComponent(isMeetingId(id) ? 'Saved.' : 'Meeting room created — the people in it can open it from MENU → Meetings now.')}`)
}

/** Username / name search for "Add people" (2+ letters). */
export async function findPeopleAction(q: string): Promise<MeetingPerson[]> {
  const { supabase } = await requireAdmin()
  const { data } = await supabase.rpc('admin_find_people', { p_q: String(q ?? '').slice(0, 60) })
  return (data ?? []) as MeetingPerson[]
}

async function roomAction(formData: FormData, rpc: string, ok: string, to?: string) {
  const { supabase } = await requireAdmin()
  const id = String(formData.get('id') ?? '')
  if (!isMeetingId(id)) redirect('/admin/meetings')
  const { error } = await supabase.rpc(rpc, { p_room: id })
  revalidatePath('/admin/meetings')
  revalidatePath('/', 'layout')
  if (error) redirect(`/admin/meetings/${id}?error=${encodeURIComponent(adminError(error))}`)
  redirect(to ?? `/admin/meetings/${id}?ok=${encodeURIComponent(ok)}`)
}

/** Close: nobody can write; members no longer see the room. Next: PDF, then erase. */
export async function closeMeetingRoomAction(formData: FormData) {
  await roomAction(formData, 'admin_close_meeting_room', 'Room closed. Nobody can write in it now. Next: download the PDF, then erase it from the server.')
}

/** Reopen a closed room (until it is erased). */
export async function reopenMeetingRoomAction(formData: FormData) {
  await roomAction(formData, 'admin_reopen_meeting_room', 'Room reopened. Members can read and write again.')
}

/** Erase a closed room whose PDF was downloaded. */
export async function eraseMeetingRoomAction(formData: FormData) {
  const title = String(formData.get('title') ?? '').slice(0, 80)
  await roomAction(
    formData,
    'admin_erase_meeting_room',
    '',
    `/admin/meetings?ok=${encodeURIComponent(`“${title}” was erased from the server. Only a short line stays in the Admin Log.`)}`,
  )
}

/** Everything the PDF needs (read only). */
export async function meetingTranscriptAction(id: string): Promise<{ data?: MeetingTranscript; error?: string }> {
  const { supabase } = await requireAdmin()
  if (!isMeetingId(id)) return { error: friendlyError({ message: 'meeting_not_found' }) }
  const { data, error } = await supabase.rpc('admin_meeting_transcript', { p_room: id })
  if (error) return { error: adminError(error) }
  return { data: data as MeetingTranscript }
}

/** The PDF of a closed room was saved on this device: erasing is allowed now. */
export async function markMeetingExportedAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const { supabase } = await requireAdmin()
  if (!isMeetingId(id)) return { ok: false, error: friendlyError({ message: 'meeting_not_found' }) }
  const { error } = await supabase.rpc('admin_mark_meeting_exported', { p_room: id })
  revalidatePath(`/admin/meetings/${id}`)
  return error ? { ok: false, error: adminError(error) } : { ok: true }
}
