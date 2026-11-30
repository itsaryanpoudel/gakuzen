// Popup announcements (migration 0012): shared types and wording for the
// admin pages. The popup itself is components/popup-announcements.tsx.
import { formatJst } from './events'

export interface PopupItem {
  id: string
  title: string | null
  message: string
  link_url: string | null
  link_label: string | null
}

export type PopupState = 'active' | 'scheduled' | 'draft' | 'off' | 'expired'
export const POPUP_STATES: PopupState[] = ['active', 'scheduled', 'draft', 'off', 'expired']

export interface PopupRow extends PopupItem {
  audience_roles: string[] | null
  display_type: 'until_closed' | 'scheduled'
  frequency: 'once' | 'every_login'
  starts_at: string | null
  ends_at: string | null
  status: 'draft' | 'published' | 'off'
  state: PopupState
  created_at: string
  updated_at: string
  created_by_username: string | null
  audience_size: number
  reached: number
  closed: number
  clicked: number
  times_shown: number
}

export interface RoleOption {
  key: string
  name: string
}

export const STATE_LABEL: Record<PopupState, string> = {
  active: 'Active',
  scheduled: 'Scheduled',
  draft: 'Draft',
  off: 'Turned off',
  expired: 'Expired',
}

export const STATE_STYLE: Record<PopupState, string> = {
  active: 'bg-correct/10 text-correct',
  scheduled: 'bg-sky/15 text-indigo',
  draft: 'bg-sand/60 text-ink/70',
  off: 'bg-ink/10 text-ink/60',
  expired: 'bg-vermillion/10 text-vermillion',
}

/** "Everyone", or the chosen roles by name ("Students, Teachers"). */
export function audienceText(roles: string[] | null, options: RoleOption[]): string {
  if (!roles) return 'Everyone'
  const name = (k: string) => options.find((o) => o.key === k)?.name ?? k
  return roles.map((k) => `${name(k)}s`.replace(/ss$/, 's')).join(', ')
}

/** When and how often it shows, in Japan time. */
export function displayText(r: Pick<PopupRow, 'display_type' | 'frequency' | 'starts_at' | 'ends_at'>): string {
  if (r.display_type === 'until_closed') return 'Once per user, until they close it'
  return `${formatJst(r.starts_at)} → ${formatJst(r.ends_at)} (JST) · ${
    r.frequency === 'every_login' ? 'on every login until it ends' : 'once per user'
  }`
}

/** Links to pages on this site open in the same tab; other websites in a new tab. */
export const isInternalLink = (url: string) => url.startsWith('/')
