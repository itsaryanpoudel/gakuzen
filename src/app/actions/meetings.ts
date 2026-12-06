'use server'

import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { isMeetingId, MEETING_MAX_LENGTH, type MeetingMembers, type MeetingMessage, type MeetingRoomData } from '@/lib/meetings'

/**
 * Meeting room chat (migration 0020). Called from the chat page in the
 * browser; every call goes through the logged-in person's own database
 * connection, so View As stays read-only and the database checks access.
 */
export type MeetingResult<T> = { ok: true; data: T } | { ok: false; error: string; ended: boolean }

function fail(error: { message?: string } | null): { ok: false; error: string; ended: boolean } {
  const raw = error?.message ?? ''
  // the room is gone for this person: stop asking for new messages
  const ended = ['meeting_closed', 'meeting_not_found', 'account_suspended', 'not_authenticated'].some((c) => raw.includes(c))
  return { ok: false, error: friendlyError(error), ended }
}

/** The room and its messages: the latest 300, or only those after message `after`. */
export async function pollMeetingAction(roomId: string, after: number): Promise<MeetingResult<MeetingRoomData>> {
  if (!isMeetingId(roomId)) return fail({ message: 'meeting_not_found' })
  const { supabase, user } = await getSessionUser()
  if (!user) return fail({ message: 'not_authenticated' })
  const { data, error } = await supabase.rpc('meeting_room', {
    p_room: roomId,
    p_after: Math.max(0, Math.floor(Number(after) || 0)),
  })
  if (error) return fail(error)
  return { ok: true, data: data as MeetingRoomData }
}

/** Who is in the room (usernames, role, online now) — shown next to the chat. */
export async function meetingMembersAction(roomId: string): Promise<MeetingResult<MeetingMembers>> {
  if (!isMeetingId(roomId)) return fail({ message: 'meeting_not_found' })
  const { supabase, user } = await getSessionUser()
  if (!user) return fail({ message: 'not_authenticated' })
  const { data, error } = await supabase.rpc('meeting_room_members', { p_room: roomId })
  if (error) return fail(error)
  return { ok: true, data: data as MeetingMembers }
}

/** Send a message (text and emoji, up to 1,000 characters). */
export async function sendMeetingMessageAction(roomId: string, body: string): Promise<MeetingResult<MeetingMessage>> {
  if (!isMeetingId(roomId)) return fail({ message: 'meeting_not_found' })
  const text = String(body ?? '').replace(/\r\n?/g, '\n')
  if (!text.trim()) return { ok: false, error: friendlyError({ message: 'invalid_request' }), ended: false }
  if (Array.from(text.trim()).length > MEETING_MAX_LENGTH) {
    return { ok: false, error: friendlyError({ message: 'message_too_long' }), ended: false }
  }
  const { supabase, user } = await getSessionUser()
  if (!user) return fail({ message: 'not_authenticated' })
  const { data, error } = await supabase.rpc('send_meeting_message', { p_room: roomId, p_body: text })
  if (error) return fail(error)
  return { ok: true, data: data as MeetingMessage }
}

/** "I have seen the messages up to `lastId`" (clears the red dot). Not during View As. */
export async function markMeetingReadAction(roomId: string, lastId: number): Promise<boolean> {
  if (!isMeetingId(roomId)) return false
  const { supabase, user, viewAs } = await getSessionUser()
  if (!user || viewAs) return false
  const { error } = await supabase.rpc('mark_meeting_read', { p_room: roomId, p_last: Math.max(0, Math.floor(Number(lastId) || 0)) })
  return !error
}

/** Admins: delete one message for everyone. */
export async function deleteMeetingMessageAction(messageId: number): Promise<{ ok: boolean; error?: string }> {
  const { supabase, profile } = await getSessionUser()
  if (profile?.role !== 'admin') return { ok: false, error: friendlyError({ message: 'admin_only' }) }
  const id = Math.floor(Number(messageId) || 0)
  const { error } = await supabase.rpc('admin_delete_meeting_message', { p_message: id })
  return error ? { ok: false, error: friendlyError(error) } : { ok: true }
}
