'use server'

import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import type { FishingEvent, FishingResult, FishingStart, FishingStatus } from '@/lib/fishing'

/** Kanji Fishing (migration 0023). The database checks everything again. */
type R<T> = { ok: true; data: T } | { ok: false; error: string }

export async function fishingStatusAction(): Promise<R<FishingStatus>> {
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('fishing_status')
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as FishingStatus }
}

/** Ask an admin for permission to play (level 5+). */
export async function requestFishingAccessAction(): Promise<R<string>> {
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('request_fishing_access')
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: String(data) }
}

/** Below the level: ask an admin for a pass (0025). */
export async function requestFishingPassAction(): Promise<R<string>> {
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('request_fishing_pass')
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: String(data) }
}

/** Pays the round (10 credits) and gets the words. */
export async function startFishingAction(): Promise<R<FishingStart>> {
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('start_fishing_round')
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as FishingStart }
}

export async function finishFishingAction(game: string, events: FishingEvent[]): Promise<R<FishingResult>> {
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const clean = (Array.isArray(events) ? events : [])
    .slice(0, 300)
    .map((e) => ({ q: String(e?.q ?? '').slice(0, 40), r: e?.r === 'c' || e?.r === 'm' || e?.r === 'w' ? e.r : 'w' }))
  const { data, error } = await supabase.rpc('finish_fishing_round', { p_game: String(game), p_events: clean })
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as FishingResult }
}
