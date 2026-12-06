import type { RoleOption } from './popups'

/**
 * Meeting rooms (migration 0020): admin-only group chats.
 * Shared types and small helpers for the member pages and Admin → Meeting rooms.
 */

export interface MeetingMessage {
  id: number
  username: string
  role: string
  body: string
  at: string
  mine: boolean
}

export interface MeetingRoomInfo {
  id: string
  title: string
  description: string | null
  status: 'open' | 'closed'
  created_at: string
  people: number
}

export interface MeetingRoomData {
  room: MeetingRoomInfo
  is_admin: boolean
  messages: MeetingMessage[]
}

/** Who is in a room (migration 0021): usernames, role, online now. */
export interface MeetingMember {
  username: string
  role: string
  online: boolean
  me: boolean
}
export interface MeetingMembers {
  total: number
  online: number
  members: MeetingMember[]
}
/** How often the members list (online dots) is refreshed while the chat is open. */
export const MEETING_MEMBERS_MS = 30_000

/** A row on the member list (/meetings). */
export interface MyMeetingRoom {
  id: string
  title: string
  description: string | null
  created_at: string
  last_at: string | null
  last_username: string | null
  last_body: string | null
  messages: number
  unread: number
}

/** A row on Admin → Meeting rooms. */
export interface AdminMeetingRoom {
  id: string
  title: string
  description: string | null
  status: 'open' | 'closed'
  roles: string[]
  named: number
  people: number
  messages: number
  last_at: string | null
  created_at: string
  closed_at: string | null
  exported_at: string | null
}

export interface MeetingPerson {
  username: string
  name: string
  role: string
}

/** One room for the admin edit page. */
export interface AdminMeetingRoomDetail extends Omit<AdminMeetingRoom, 'named' | 'last_at'> {
  named: MeetingPerson[]
}

/** Everything the PDF needs. */
export interface MeetingTranscript {
  room: {
    id: string
    title: string
    description: string | null
    status: 'open' | 'closed'
    roles: string[]
    created_at: string
    closed_at: string | null
    created_by: string | null
    closed_by: string | null
    people: number
  }
  named: string[]
  messages: { id: number; username: string; role: string; body: string; at: string }[]
}

export const MEETING_MAX_LENGTH = 1000
/** How often an open chat asks for new messages (while the page is on screen). */
export const MEETING_POLL_MS = 3000

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function isMeetingId(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

/** "Who is in it": the roles (live) and how many people were added by name. */
export function whoText(roles: string[], named: number, options: RoleOption[]): string {
  const name = (k: string) => options.find((o) => o.key === k)?.name ?? k
  const parts = roles.map((k) => `All ${name(k).toLowerCase()}s`.replace(/ss$/, 's'))
  if (named > 0) parts.push(`${named} ${named === 1 ? 'person' : 'people'} by name`)
  return parts.join(' + ') || '—'
}

export function statusChip(r: Pick<AdminMeetingRoom, 'status' | 'exported_at'>) {
  if (r.status === 'open') return { text: 'Open', cls: 'bg-correct/10 text-correct' }
  if (r.exported_at) return { text: 'Closed · PDF saved — ready to erase', cls: 'bg-indigo/10 text-indigo' }
  return { text: 'Closed · download the PDF', cls: 'bg-vermillion/10 text-vermillion' }
}
