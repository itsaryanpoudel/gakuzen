'use server'

import { revalidatePath } from 'next/cache'
import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { isFishingLevel, type FishingEvent, type FishingOverview, type FishingResult, type FishingStart } from '@/lib/fishing'

/** Kanji Fishing (migration 0022). The database checks everything again. */
type R<T> = { ok: true; data: T } | { ok: false; error: string }

export async function startFishingAction(level: string): Promise<R<FishingStart>> {
  if (!isFishingLevel(level)) return { ok: false, error: friendlyError({ message: 'invalid_request' }) }
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('start_fishing', { p_level: level })
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as FishingStart }
}

export async function finishFishingAction(game: string, events: FishingEvent[]): Promise<R<FishingResult>> {
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const clean = (Array.isArray(events) ? events : [])
    .slice(0, 300)
    .map((e) => ({ q: String(e?.q ?? '').slice(0, 40), r: e?.r === 'c' || e?.r === 'm' || e?.r === 'w' ? e.r : 'w' }))
  const { data, error } = await supabase.rpc('finish_fishing', { p_game: String(game), p_events: clean })
  if (error) return { ok: false, error: friendlyError(error) }
  revalidatePath('/', 'layout') // credits and level on Home
  return { ok: true, data: data as FishingResult }
}

export async function fishingOverviewAction(level: string): Promise<R<FishingOverview>> {
  if (!isFishingLevel(level)) return { ok: false, error: friendlyError({ message: 'invalid_request' }) }
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('fishing_overview', { p_level: level })
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as FishingOverview }
}
