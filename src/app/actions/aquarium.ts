'use server'

import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import type { AquaFish, AquaSell } from '@/lib/aquarium'

/** Aquarium (migration 0030). The database checks prices, owner and time again. */
type R<T> = { ok: true; data: T } | { ok: false; error: string }
type Spent = { fish: AquaFish; cost: number; balance: number }

export async function addAquariumFishAction(catchId: number): Promise<R<Spent>> {
  if (!Number.isInteger(catchId) || catchId <= 0) return { ok: false, error: friendlyError({ message: 'aquarium_fish_not_found' }) }
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('aquarium_add_fish', { p_catch: catchId })
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as Spent }
}

export type Sold = { price: number; balance: number; sell: AquaSell }

/** Sell a fish (kind 'fish') or an event creature (kind 'creature') from my aquarium (migration 0038). */
export async function sellAquariumAction(kind: 'fish' | 'creature', id: number): Promise<R<Sold>> {
  if (!Number.isInteger(id) || id <= 0 || (kind !== 'fish' && kind !== 'creature')) {
    return { ok: false, error: friendlyError({ message: 'aquarium_fish_not_found' }) }
  }
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = kind === 'fish'
    ? await supabase.rpc('aquarium_sell_fish', { p_fish: id })
    : await supabase.rpc('aquarium_sell_species', { p_id: id })
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as Sold }
}

export async function feedAquariumFishAction(fishId: number): Promise<R<Spent>> {
  if (!Number.isInteger(fishId) || fishId <= 0) return { ok: false, error: friendlyError({ message: 'aquarium_fish_not_found' }) }
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc('aquarium_feed', { p_fish: fishId })
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as Spent }
}
