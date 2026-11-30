'use server'

import { getSessionUser } from '@/lib/auth'

/**
 * Daily bonus pop-up: true only for the first call of the (Japan) day, on
 * any device — the database flips "shown" in one step (migration 0012).
 * During View As the call is refused, so an admin preview never shows it.
 */
export async function markDailyBonusSeenAction(): Promise<boolean> {
  const { supabase, user } = await getSessionUser()
  if (!user) return false
  const { data, error } = await supabase.rpc('mark_daily_bonus_seen')
  return !error && data === true
}

/** Popup announcements: the user saw, closed, or pressed the link of one. */
export async function markPopupAction(id: string, event: 'shown' | 'closed' | 'clicked'): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !['shown', 'closed', 'clicked'].includes(event)) return
  const { supabase, user } = await getSessionUser()
  if (!user) return
  await supabase.rpc('popup_mark', { p_id: id, p_event: event })
}
