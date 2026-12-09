'use server'

import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import type { DailyGoals } from '@/lib/daily-goals'

/** Daily goals reminder (migration 0039). The database counts everything. */
type R<T> = { ok: true; data: T } | { ok: false; error: string }

export async function getDailyGoalsAction(): Promise<DailyGoals | null> {
  const { supabase, user } = await getSessionUser()
  if (!user) return null
  const { data, error } = await supabase.rpc('my_daily_goals')
  return error ? null : (data as DailyGoals)
}

/** True only the first time today (any device) — the popup then opens by itself. Refused during View As. */
export async function markGoalsShownAction(): Promise<boolean> {
  const { supabase, user } = await getSessionUser()
  if (!user) return false
  const { data, error } = await supabase.rpc('daily_goals_mark_shown')
  return !error && data === true
}

/** "Hide until tomorrow". */
export async function hideGoalsAction(): Promise<boolean> {
  const { supabase, user } = await getSessionUser()
  if (!user) return false
  const { error } = await supabase.rpc('daily_goals_hide')
  return !error
}

/** Every goal done: collect the reward (once a Japan day). */
export async function claimGoalsAction(): Promise<R<DailyGoals>> {
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('daily_goals_claim')
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as DailyGoals }
}
