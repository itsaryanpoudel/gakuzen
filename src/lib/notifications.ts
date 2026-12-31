/**
 * Notifications — the 🔔 bell (migration 0026).
 *
 * The database keeps only the kind of notification and its details (who,
 * which level, which event…); the text is made here in the reader's
 * language. Opening the Notifications page marks everything as seen.
 */
import type { DictKey } from './i18n'
import { EMPTY_BADGE_EXTRAS, badgeTextKeys, computeBadges } from './badges'
import { passEnd } from './fishing'
import { growthLabel } from './labels'
import { CONTACT_TOPICS, type ContactTopic } from './contact'

export interface NotificationItem {
  id: string
  kind: string
  at: string
  /** username of the person it is about (friend requests, Kanji Fishing requests) */
  actor: string | null
  data: Record<string, unknown>
  /** since the page was last opened */
  new: boolean
}

export interface NotificationList {
  seen_at: string
  items: NotificationItem[]
}

export interface NotificationView {
  emoji: string
  text: string
  href: string
}

/** One line in the 🔔 popup (texts already in the reader's language). */
export interface NotificationRow extends NotificationView {
  id: string
  kind: string
  new: boolean
  /** "5 minutes ago" */
  ago: string
}

type T = (key: DictKey, values?: Record<string, string | number>) => string

// Every badge with its emoji and texts (the stats don't matter here).
const ALL_BADGES = computeBadges({
  total_quizzes: 0, total_questions: 0, perfect_count: 0, levels_tried: 0, growth_level: 0, best_streak: 0,
  levels: {}, grammar_quizzes: 0, grammar_levels: {}, more: EMPTY_BADGE_EXTRAS,
})

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))

/** Emoji, text and link for one notification. */
export function notificationView(n: NotificationItem, t: T, ctx: { username: string; locale: string }): NotificationView {
  const user = n.actor ?? t('notif.someone')
  const d = n.data ?? {}
  const date = (v: unknown) => (str(v) ? passEnd(str(v), ctx.locale) : '')
  const me = `/u/${encodeURIComponent(ctx.username)}`
  switch (n.kind) {
    case 'fishing_play_request':
      return { emoji: '🙋', text: t('notif.k.fishing_play_request', { user }), href: '/admin/fishing' }
    case 'fishing_pass_request':
      return { emoji: '🎟️', text: t('notif.k.fishing_pass_request', { user }), href: '/admin/fishing' }
    case 'fishing_play_approved':
      return { emoji: '🎣', text: t('notif.k.fishing_play_approved'), href: '/fishing' }
    case 'fishing_play_declined':
      return { emoji: '🎣', text: t('notif.k.fishing_play_declined'), href: '/fishing' }
    case 'fishing_pass_given':
      return { emoji: '🎟️', text: t('notif.k.fishing_pass_given', { date: date(d.until) }), href: '/fishing' }
    case 'fishing_pass_declined':
      return { emoji: '🎟️', text: t('notif.k.fishing_pass_declined'), href: '/fishing' }
    case 'fishing_pass_ended':
      return { emoji: '🎟️', text: t('notif.k.fishing_pass_ended'), href: '/fishing' }
    case 'fishing_pass_ending':
      return { emoji: '⏰', text: t('notif.k.fishing_pass_ending', { date: date(d.until) }), href: '/fishing' }
    case 'friend_request':
      return { emoji: '👥', text: t('notif.k.friend_request', { user }), href: '/friends?tab=requests' }
    case 'friend_accepted':
      return {
        emoji: '🤝',
        text: t('notif.k.friend_accepted', { user }),
        href: n.actor ? `/u/${encodeURIComponent(n.actor)}` : '/friends',
      }
    case 'level_up': {
      const n = Number(d.level) || 0
      const text = t('notif.k.level_up', { level: growthLabel(n, str(d.name) || `Level ${n}`, t('rules.level')) })
      return d.fishing === true
        ? { emoji: '🌱', text: `${text} ${t('notif.k.level_fishing')}`, href: '/fishing' }
        : { emoji: '🌱', text, href: me }
    }
    case 'badge': {
      const b = ALL_BADGES.find((x) => x.id === str(d.badge))
      if (!b) return { emoji: '🏅', text: t('notif.k.badge', { title: str(d.badge) }), href: `${me}#badges` }
      const keys = badgeTextKeys(b)
      return { emoji: b.emoji, text: t('notif.k.badge', { title: t(keys.title as DictKey, keys.values) }), href: `${me}#badges` }
    }
    case 'species_legendary': {
      // someone caught a legendary event species (migration 0034)
      const name = ctx.locale.startsWith('ja') && str(d.name_ja) ? str(d.name_ja) : str(d.name_en)
      return { emoji: '🌟', text: t('notif.k.species_legendary', { user, name }), href: '/fishing' }
    }
    case 'event': {
      const cat = str(d.category)
      const key: DictKey = cat === 'announcement' ? 'notif.k.announcement' : cat === 'challenge' ? 'notif.k.challenge' : 'notif.k.event'
      return {
        emoji: cat === 'announcement' ? '📢' : cat === 'challenge' ? '🏁' : '📣',
        text: t(key, { title: str(d.title) }),
        href: str(d.id) ? `/events/${encodeURIComponent(str(d.id))}` : '/events',
      }
    }
    case 'meeting':
      return {
        emoji: '💬',
        text: t('notif.k.meeting', { title: str(d.title) }),
        href: str(d.id) ? `/meetings/${encodeURIComponent(str(d.id))}` : '/meetings',
      }
    case 'contact_message': {
      // to admins (migration 0027): someone sent a message on the Contact page
      const topic = CONTACT_TOPICS.includes(str(d.topic) as ContactTopic) ? str(d.topic) : 'other'
      return {
        emoji: '📩',
        text: t('notif.k.contact_message', { name: str(d.name) || user, topic: t(`contact.topic.${topic}` as DictKey) }),
        href: '/admin/messages',
      }
    }
    case 'credit_gift': {
      // credits from an admin, sent straight or by code (migration 0062); no name = the admin stayed hidden
      const amount = (Number(d.credits) || 0).toLocaleString('en')
      const line = n.actor ? t('notif.k.credit_gift', { n: amount, user: n.actor }) : t('notif.k.credit_gift_team', { n: amount })
      return { emoji: '🎁', text: str(d.message) ? `${line} “${str(d.message)}”` : line, href: '/dashboard' }
    }
    default:
      return { emoji: '🔔', text: t('notif.k.other'), href: '/dashboard' }
  }
}

/** "9+" style number for the bell. */
export const bellCount = (n: number) => (n > 99 ? '99+' : String(n))

/** Sent by the Notifications page once it has marked everything as seen (the bell then clears). */
export const NOTIFICATIONS_SEEN_EVENT = 'gz:notifications-seen'
