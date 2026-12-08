'use server'

import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import type { SpeciesAnswer, SpeciesQuestion, SpeciesSpawn } from '@/lib/species'

/** Event species in Kanji Fishing (migration 0034). The database checks every rule again. */
type R<T> = { ok: true; data: T } | { ok: false; error: string }

async function call<T>(fn: string, args: Record<string, unknown>): Promise<R<T>> {
  const { supabase, user } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  const { data, error } = await supabase.rpc(fn, args)
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as T }
}

/** Once per round: does a special creature come this round? */
export async function speciesRollAction(place: 'solo' | 'battle', round: string) {
  if (!/^[0-9a-f-]{36}$/.test(round) || (place !== 'solo' && place !== 'battle')) return { ok: false, error: '' } as R<never>
  return call<{ spawn: SpeciesSpawn | null }>('species_roll', { p_place: place, p_round: round })
}

/** Tapped it: the bonus question. */
export async function speciesTapAction(spawn: string) {
  return call<SpeciesQuestion>('species_tap', { p_spawn: spawn })
}

/** The answer: caught or got away. */
export async function speciesAnswerAction(spawn: string, choice: string) {
  return call<SpeciesAnswer>('species_answer', { p_spawn: spawn, p_choice: choice.slice(0, 300) })
}
