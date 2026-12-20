'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { GAME_PASS_COOKIE, gamePassValue, hasGamePass, isGamePassword } from '@/lib/game-pass'

export type GameGateState = { wrong: boolean } | null

/** The Game World test password: right → remember it (30 days) and open the game. */
export async function enterGameAction(_prev: GameGateState, formData: FormData): Promise<GameGateState> {
  const { user } = await requireStudent()
  const input = String(formData.get('password') ?? '').slice(0, 40)
  if (!isGamePassword(input)) {
    await new Promise((r) => setTimeout(r, 800)) // slow down guessing
    return { wrong: true }
  }
  cookies().set(GAME_PASS_COOKIE, gamePassValue(user.id), {
    path: '/game',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 30,
  })
  redirect('/game')
}

export type HeroNameResult = { ok: true; name: string } | { ok: false; message: string }

/** Name your hero (migration 0047): unique across Gakuzen, checked on the server. */
export async function setHeroNameAction(name: string): Promise<HeroNameResult> {
  const { supabase, user } = await requireStudent()
  const t = getT()
  if (!hasGamePass(user.id)) return { ok: false, message: t('game.nameErr') }
  const { data, error } = await supabase.rpc('set_game_hero_name', { p_name: String(name ?? '').slice(0, 40) })
  const r = data as { ok: boolean; name?: string; error?: string } | null
  if (error || !r) return { ok: false, message: t('game.nameErr') }
  if (r.ok && r.name) return { ok: true, name: r.name }
  const key =
    r.error === 'name_taken' ? 'game.nameTaken'
    : r.error === 'name_invalid' ? 'game.nameInvalid'
    : r.error === 'name_not_allowed' ? 'game.nameNotAllowed'
    : r.error === 'name_too_many' ? 'game.nameTooMany'
    : 'game.nameErr'
  return { ok: false, message: t(key) }
}

/** 💾 Save the solo Treasure Hunt (0054). Quietly does nothing if the SQL is not run yet. */
export async function saveGameAction(data: unknown): Promise<{ ok: boolean }> {
  const { supabase, user } = await requireStudent()
  if (!hasGamePass(user.id) || !data || typeof data !== 'object') return { ok: false }
  const { data: r, error } = await supabase.rpc('game_save', { p_data: data })
  return { ok: !error && (r as { ok?: boolean } | null)?.ok === true }
}

/** 💾 "New game": forget the saved game. */
export async function clearGameSaveAction(): Promise<{ ok: boolean }> {
  const { supabase, user } = await requireStudent()
  if (!hasGamePass(user.id)) return { ok: false }
  const { error } = await supabase.rpc('game_clear')
  return { ok: !error }
}
