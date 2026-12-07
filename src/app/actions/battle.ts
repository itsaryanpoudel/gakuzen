'use server'

import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { BATTLE_LEVELS, type BattleFriend, type BattleHistory, type BattleInvite, type BattleState } from '@/lib/battle'

/** Kanji Fishing battle (migration 0032). Nothing during View As; the database checks everything again. */
type R<T> = { ok: true; data: T } | { ok: false; error: string }

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<R<T>> {
  const { supabase, user, viewAs } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  if (viewAs) return { ok: false, error: friendlyError({ message: 'preview_mode' }) }
  const { data, error } = await supabase.rpc(fn, args)
  if (error) return { ok: false, error: friendlyError(error) }
  return { ok: true, data: data as T }
}

const uuid = (v: unknown) => (typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : '00000000-0000-0000-0000-000000000000')

export async function battleFriendsAction() {
  return call<BattleFriend[]>('battle_friends')
}

export async function battleInviteAction(username: string, level: string) {
  const lv = (BATTLE_LEVELS as readonly string[]).includes(level) ? level : 'ALL'
  return call<string>('battle_invite', { p_username: String(username ?? '').slice(0, 40), p_level: lv })
}

/** The invite pop-up: an invite waiting for me (or a battle I'm in). Quiet on errors. */
export async function myBattleInviteAction(): Promise<BattleInvite | null> {
  const res = await call<BattleInvite | null>('my_battle_invite')
  return res.ok ? res.data : null
}

export async function battleRespondAction(battle: string, accept: boolean) {
  return call<BattleState>('battle_respond', { p_battle: uuid(battle), p_accept: !!accept })
}

export async function battleStateAction(battle: string) {
  return call<BattleState>('battle_state', { p_battle: uuid(battle) })
}

export async function battleCatchAction(battle: string, idx: number) {
  return call<BattleState>('battle_catch', { p_battle: uuid(battle), p_idx: Math.max(0, Math.floor(Number(idx) || 0)) })
}

export async function battleWrongAction(battle: string) {
  return call<BattleState>('battle_wrong', { p_battle: uuid(battle) })
}

export async function battleQuitAction(battle: string) {
  return call<BattleState>('battle_quit', { p_battle: uuid(battle) })
}

export async function myBattlesAction() {
  return call<BattleHistory>('my_battles', { p_limit: 10 })
}
