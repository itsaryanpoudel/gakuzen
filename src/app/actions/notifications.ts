'use server'

import { getSessionUser } from '@/lib/auth'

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
