'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { GAME_PASS_COOKIE, gamePassValue, isGamePassword } from '@/lib/game-pass'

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
