import type { DictKey } from '@/lib/i18n'

/**
 * Staff dashboards (admin, teacher, roles added later) — migration 0015.
 * The database function staff_dashboard(days, view_as) returns only the
 * boxes the role may see, counted from the people it may see (admins:
 * everyone; other roles: the students in their own classes).
 */
export const WIDGETS = [
  'numbers', 'live', 'accuracy', 'questions', 'comeback', 'countries', 'goals',
  'top', 'attention', 'charts', 'bank', 'credits', 'adminlog',
] as const
export type Widget = (typeof WIDGETS)[number]
export const PERIODS = [1, 7, 30, 90] as const

export interface Stat {
  v: number | null
  p?: number | null
  s?: (number | null)[]
  new?: number
  new_prev?: number
}
export interface Person {
  username: string
  role: string
  role_name: string | null
}
export interface LiveItem extends Person {
  kind: 'quiz' | 'badge' | 'joined' | 'joined_class' | 'cards' | 'ok'
  at: string
  d: { scope?: string; category?: string; mode?: string; correct?: number; total?: number; badge?: string; class?: string; n?: number; title?: string }
}

export interface DashboardData {
  role: string
  role_name: string | null
  viewer: Person
  preview: boolean
  scope: 'all' | 'classes'
  classes: number | null
  widgets: Widget[]
  days: number
  today: string
  series_from: string
  generated_at: string
  studying_now?: number
  numbers?: Record<'students' | 'active' | 'quizzes' | 'answers' | 'accuracy' | 'cards' | 'badges' | 'streak', Stat>
  live?: LiveItem[]
  accuracy?: { from: string; cells: { level: string; category: string; answered: number; correct: number }[] }
  questions?: { from: string; min: number; items: { id: string; level: string; category: string; type: string; prompt: string; answered: number; correct: number }[] }
  comeback?: { s3: number; s7: number; s30: number; next_day?: [number, number]; week?: [number, number]; month?: [number, number] }
  countries?: { total: number; top: { code: string; n: number }[]; languages: { lang: string; n: number }[] }
  goals?: { level: string; n: number }[]
  top?: (Person & { credits: number })[]
  attention?: {
    inactive: number
    suspended: number | null
    exam: { date: string; days: number } | null
    popups: { title: string; seen: number; closed: number }[] | null
    events: { title: string; ok: number }[]
  }
  charts?: { days: string[]; active: number[]; quizzes: number[]; joined: number[] }
  bank?: { cells: { level: string; category: string; n: number }[]; updated_at: string | null }
  credits?: { earned: number; penalties: number; kinds: { kind: string; n: number }[]; badges: number; top_badges: { badge: string; n: number }[] }
  adminlog?: (Person & { at: string; action: string; target: string | null })[]
}

/** i18n key + values for a badge's name from its id (quiz-10, star-N3 …). */
export function badgeTitle(id: string): { key: DictKey; values: Record<string, string> } {
  const star = /^(star|gstar)-(N[1-5])$/.exec(id)
  if (star) return { key: `badge.${star[1]}.title` as DictKey, values: { level: star[2] } }
  return { key: `badge.${id}.title` as DictKey, values: {} }
}

/** Built-in roles are translated; roles added later show their own name. */
export function roleLabel(role: string, name: string | null, t: (k: DictKey) => string): string {
  if (role === 'student' || role === 'teacher' || role === 'admin') return t(`role.${role}` as DictKey)
  return name ?? role
}
