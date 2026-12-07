'use server'

import { getSessionUser } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'
import { timeAgo } from '@/lib/labels'
import { notificationView, type NotificationList, type NotificationRow } from '@/lib/notifications'

/**
 * Opening the Notifications page: everything so far counts as seen (the red
 * number on the bell goes away). Nothing during View As (read-only preview).
 */
export async function markNotificationsSeenAction(): Promise<boolean> {
  const { supabase, user, viewAs } = await getSessionUser()
  if (!user || viewAs) return false
  const { error } = await supabase.rpc('mark_notifications_seen')
  return !error
}

/** The bell's number, checked again as people move around the site (the header itself isn't reloaded). */
export async function notificationCountAction(): Promise<number | null> {
  const { supabase, user } = await getSessionUser()
  if (!user) return null
  const { data, error } = await supabase.rpc('my_notification_count')
  return error || typeof data !== 'number' ? null : data
}

/**
 * Tapping the 🔔 bell: the newest notifications for the popup, with their
 * texts in the reader's language, then everything counts as seen (`seen`
 * true = the bell's number can go away). "New" labels stay in this list.
 * Nothing is marked during View As (read-only preview).
 */
export async function openNotificationsAction(): Promise<{ items: NotificationRow[]; seen: boolean } | { error: string }> {
  const { supabase, user, profile, viewAs } = await getSessionUser()
  const t = getT()
  if (!user || !profile) return { error: t('err.not_authenticated') }
  const lang = getLang()
  const { data, error } = await supabase.rpc('my_notifications', { p_limit: 20 })
  if (error) return { error: friendlyError(error) }
  const list = (data as NotificationList | null)?.items ?? []
  const now = Date.now()
  const items = list.map((n) => {
    const v = notificationView(n, t, { username: profile.username, locale: LOCALES[lang] })
    return { id: n.id, kind: n.kind, new: n.new, ago: timeAgo(n.at, lang, now), ...v }
  })
  let seen = false
  if (!viewAs && list.some((n) => n.new)) {
    const { error: markError } = await supabase.rpc('mark_notifications_seen')
    seen = !markError
  }
  return { items, seen }
}
