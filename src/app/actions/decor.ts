'use server'

import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { DECOR_SPOTS, type DecorSpot, type MyDecor } from '@/lib/decor'
import type { MyAquarium } from '@/lib/aquarium'

/** Aquarium decorations + diver (migration 0040). The database checks owner, prices and spots. */
type R<T> = { ok: true; data: T } | { ok: false; error: string }
const KEY = /^[a-z_]{2,30}$/

/** Helpful items change feeding prices and times: send the fresh aquarium along. */
async function withAquarium(supabase: Awaited<ReturnType<typeof getSessionUser>>['supabase'], d: MyDecor): Promise<MyDecor> {
  const { data } = await supabase.rpc('my_aquarium')
  return { ...d, aquarium: (data as MyAquarium | null) ?? null }
}

export async function buyDecorAction(key: string): Promise<R<MyDecor>> {
  if (!KEY.test(key)) return { ok: false, error: friendlyError({ message: 'decor_not_found' }) }
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('aquarium_buy_decor', { p_key: key })
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: await withAquarium(supabase, data as MyDecor) }
}

/** Put an owned item in a spot, or empty the spot (key null). */
export async function placeDecorAction(spot: DecorSpot, key: string | null): Promise<R<MyDecor>> {
  if (!DECOR_SPOTS.includes(spot) || (key !== null && !KEY.test(key))) return { ok: false, error: friendlyError({ message: 'invalid_request' }) }
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('aquarium_place_decor', { p_spot: spot, p_key: key })
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: await withAquarium(supabase, data as MyDecor) }
}

/** The diver: feed every hungry fish once. Returns the fresh aquarium too. */
export async function diverFeedAction(): Promise<R<{ fed: number; cost: number; short: boolean; aquarium: MyAquarium | null }>> {
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('aquarium_feed_all')
  if (error) return { ok: false, error: friendlyError(error) }
  const { data: aq } = await supabase.rpc('my_aquarium')
  const r = data as { fed: number; cost: number; short: boolean }
  return { ok: true, data: { ...r, aquarium: (aq as MyAquarium | null) ?? null } }
}
