import { cookies } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * "View As": an admin previews the site as another role (Admin → View As).
 *
 * - Only the screens change: menus, pages and buttons follow the previewed
 *   role (lib/auth.ts swaps `profile.role`). The admin's real role in the
 *   database is never changed, and the database keeps checking it.
 * - While previewing, the database connection is read-only (below):
 *   anything that would save or change data is refused, so a preview can't
 *   do anything real. Exit with the bar at the top of every page.
 * - The previewed role comes from public.roles, so roles added later work
 *   without code changes.
 */
export const VIEW_AS_COOKIE = 'gz_view_as'

/** The role in the View As cookie, if it looks like a role key. */
export function readViewAsCookie(): string | null {
  try {
    const v = cookies().get(VIEW_AS_COOKIE)?.value ?? ''
    return /^[a-z][a-z0-9_]{1,29}$/.test(v) ? v : null
  } catch {
    return null
  }
}

/** Database functions that only read data — the only ones allowed during View As. */
export const READ_ONLY_RPCS = new Set([
  'my_summary',
  'my_events',
  'my_pending_confirmations',
  'my_classes',
  'my_referrals',
  'my_referral_summary',
  'my_popups',
  'my_flashcards',
  'my_flashcard_summary',
  'my_badges',
  'my_friends',
  'friend_status',
  'friend_request_count',
  'search_people',
  'my_meeting_rooms',
  'meeting_room',
  'my_meeting_counts',
  'meeting_room_members',
  'fishing_status',
  'my_fish_storage',
  'my_aquarium',
  'get_aquarium',
  'my_daily_goals',
  'my_aquarium_decor',
  'get_aquarium_decor',
  'my_notifications',
  'my_notification_count',
  'staff_dashboard',
  'staff_activity',
  'staff_people',
  'get_event',
  'event_counts',
  'event_confirmation_status',
  'get_user_country',
  'get_public_profile',
  'get_profile_extras',
  'get_badge_extras',
  'battle_friends',
  'my_battles',
  'admin_battle_suspects',
  'admin_fishing_results',
  'admin_fishing_leaderboard',
  'admin_fishing_activity',
  'admin_species_list',
  'admin_species_events',
  'admin_species_event_catches',
  'my_species_events',
  'my_species_collection', 'my_aquarium_species', 'get_aquarium_species', 'fishing_schedule',
  'get_profile_activity',
  'get_leaderboard',
  'get_activity_feed',
  'teacher_classes',
  'teacher_class_students',
  'teacher_class_info',
  'teacher_list_events',
  'teacher_get_student',
  'resolve_login_email',
  'referral_code_owner',
])

/** The error a blocked call returns (translated by friendlyError: err.preview_mode). */
export const PREVIEW_ERROR = { message: 'preview_mode', code: 'PREVIEW', details: '', hint: '' }

/** Stands in for a query: every method returns itself, and awaiting it gives the preview error. */
function blocked(): unknown {
  const result = { data: null, error: PREVIEW_ERROR, count: null, status: 403, statusText: 'Preview' }
  const stub: unknown = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === 'then') return (ok: (v: unknown) => unknown, fail: (e: unknown) => unknown) => Promise.resolve(result).then(ok, fail)
      return () => stub
    },
    apply() {
      return stub
    },
  })
  return stub
}

const WRITE_METHODS = new Set(['insert', 'update', 'upsert', 'delete'])
const STORAGE_WRITES = new Set(['upload', 'update', 'remove', 'move', 'copy'])

const bindTo = <T extends object>(target: T, prop: string | symbol, receiver: unknown) => {
  const v = Reflect.get(target, prop, receiver)
  return typeof v === 'function' ? v.bind(target) : v
}

/** A Supabase client that can read but not change anything (used during View As). */
export function readOnlyClient<T extends SupabaseClient>(client: T): T {
  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop === 'rpc') {
        return (fn: string, ...rest: unknown[]) =>
          READ_ONLY_RPCS.has(fn) ? (target.rpc as (...a: unknown[]) => unknown)(fn, ...rest) : blocked()
      }
      if (prop === 'from') {
        return (table: string) =>
          new Proxy(target.from(table), {
            get: (q, p, r) => (typeof p === 'string' && WRITE_METHODS.has(p) ? () => blocked() : bindTo(q, p, r)),
          })
      }
      if (prop === 'storage') {
        return new Proxy(target.storage, {
          get: (st, p, r) =>
            p === 'from'
              ? (bucket: string) =>
                  new Proxy(st.from(bucket), {
                    get: (b, bp, br) => (typeof bp === 'string' && STORAGE_WRITES.has(bp) ? () => blocked() : bindTo(b, bp, br)),
                  })
              : bindTo(st, p, r),
        })
      }
      return bindTo(target, prop, receiver)
    },
  })
}
