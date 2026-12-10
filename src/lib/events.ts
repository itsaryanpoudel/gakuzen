// Shared helpers for Events & Announcements.

export type EventCategory = 'challenge' | 'event' | 'announcement'
export type EventStatus = 'draft' | 'published' | 'completed'
export type EventAudience = 'everyone' | 'classes' | 'students'

export const EVENT_CATEGORIES: EventCategory[] = ['announcement', 'event', 'challenge']
export const EVENT_STATUSES: EventStatus[] = ['draft', 'published', 'completed']
export const IMAGE_BUCKET = 'event-images'
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export const CATEGORY_ICON: Record<EventCategory, string> = { announcement: '📣', event: '🎉', challenge: '🏆' }
export const CATEGORY_TINT: Record<EventCategory, string> = {
  announcement: 'bg-sky/15 text-indigo',
  event: 'bg-mint/15 text-mint',
  challenge: 'bg-sun/20 text-ink',
}

export interface EventRow {
  id: string
  title: string
  description?: string
  category: EventCategory
  image_path: string | null
  reward_credits: number | null
  starts_at: string | null
  ends_at: string | null
  publish_at: string
  audience?: EventAudience
  requires_confirmation: boolean
  confirm_by: string | null
  status: EventStatus
  sender_username?: string | null
  sender_role?: 'admin' | 'teacher'
  created_by_role?: 'admin' | 'teacher'
  confirmed_at?: string | null
  is_current?: boolean
}

/** Pictures that ship with the site (public/announce), used by ready-made announcement drafts. */
export const SITE_IMAGE_PREFIX = 'site/'

/** Public URL of an uploaded event image (or a site picture: 'site/<file>' → /announce/<file>). */
export function eventImageUrl(path: string | null | undefined): string | null {
  if (!path) return null
  if (path.startsWith(SITE_IMAGE_PREFIX)) return `/announce/${path.slice(SITE_IMAGE_PREFIX.length)}`
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  return base ? `${base}/storage/v1/object/public/${IMAGE_BUCKET}/${path}` : null
}

/** "2026-12-01T09:00" (typed in Japan time) → ISO string, or '' when empty. */
export function jstInputToIso(value: string | null | undefined): string {
  const v = (value ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return ''
  return new Date(`${v}:00+09:00`).toISOString()
}

/** ISO string → "2026-12-01T09:00" in Japan time, for <input type="datetime-local">. */
export function isoToJstInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(new Date(iso).getTime() + 9 * 3600 * 1000)
  return d.toISOString().slice(0, 16)
}

/** Short date + time in Japan time, in the visitor's language. */
export function formatJst(iso: string | null | undefined, locale = 'en-GB'): string {
  if (!iso) return ''
  return new Date(iso).toLocaleString(locale, {
    timeZone: 'Asia/Tokyo',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export type DisplayState = 'draft' | 'scheduled' | 'live' | 'ended' | 'completed'

/** What an entry looks like right now (a published entry can be scheduled or already over). */
export function displayState(
  e: { status: string; publish_at: string; ends_at?: string | null },
  now = Date.now(),
): DisplayState {
  if (e.status === 'draft') return 'draft'
  if (e.status === 'completed') return 'completed'
  if (new Date(e.publish_at).getTime() > now) return 'scheduled'
  if (e.ends_at && new Date(e.ends_at).getTime() < now) return 'ended'
  return 'live'
}

export const STATE_STYLE: Record<DisplayState, string> = {
  draft: 'bg-sand/50 text-ink/70',
  scheduled: 'bg-sky/15 text-indigo',
  live: 'bg-correct/10 text-correct',
  ended: 'bg-ink/5 text-ink/50',
  completed: 'bg-ink/5 text-ink/50',
}

export interface ConfirmationRow {
  user_id: string
  username: string
  first_name: string | null
  last_name: string | null
  role: string
  class_names: string | null
  confirmed_at: string | null
}

export function personName(p: { first_name?: string | null; last_name?: string | null; username: string }): string {
  const n = `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim()
  return n || p.username
}
