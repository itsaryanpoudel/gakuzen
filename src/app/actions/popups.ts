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

/**
 * "Welcome to Gakuzen" animation: true at most once every 3 hours per
 * account, on any device (migration 0028). Refused during View As, so an
 * admin preview never plays it.
 */
export async function markWelcomeSeenAction(): Promise<boolean> {
  const { supabase, user } = await getSessionUser()
  if (!user) return false
  const { data, error } = await supabase.rpc('mark_welcome_seen')
  return !error && data === true
}

/** Popup announcements: the user saw, closed, or pressed the link of one. */
export async function markPopupAction(id: string, event: 'shown' | 'closed' | 'clicked'): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !['shown', 'closed', 'clicked'].includes(event)) return
  const { supabase, user } = await getSessionUser()
  if (!user) return
  await supabase.rpc('popup_mark', { p_id: id, p_event: event })
}

export interface CreditGift {
  id: number
  credits: number
  message: string | null
  /** the admin's username, or null when they chose to stay hidden */
  from: string | null
}

/**
 * "Congratulations! You got 500 credits" (migration 0062): gifts not shown
 * yet; the database hands each one out once. Refused during View As, so an
 * admin preview never uses them up.
 */
export async function takeCreditGiftsAction(): Promise<CreditGift[]> {
  const { supabase, user } = await getSessionUser()
  if (!user) return []
  const { data, error } = await supabase.rpc('take_credit_gifts')
  return !error && Array.isArray(data) ? (data as CreditGift[]) : []
}
