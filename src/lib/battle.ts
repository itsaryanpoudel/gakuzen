/**
 * Kanji Fishing battle (migration 0032): two friends in one shared pond.
 * Types and the rules the browser shows; the database checks everything.
 *
 * Owner (Dec 2026): shared pond, normal price (10 credits each), live
 * invite pop-up (60 s to accept), the inviter picks the level, most kg after
 * the round wins, same kg = draw, leaving = losing, badge only as a prize,
 * battle history, admin list of possible farming.
 */
import type { FishLevel } from './fishing'

export const BATTLE_LEVELS = ['ALL', 'N5', 'N4', 'N3', 'N2', 'N1'] as const
export type BattleLevel = (typeof BATTLE_LEVELS)[number]
/** Seconds a wrong fish stops you from fishing. */
export const BATTLE_STUN = 3
/** How often the browser asks for the live state (ms). */
export const BATTLE_POLL_MS = 900
/** How often every open page checks for an invite (ms). */
export const BATTLE_INVITE_POLL_MS = 5000

export interface BattleFriend {
  username: string
  country_code: string | null
  online: boolean
  can_fish: boolean
}

export interface BattleWord {
  id: string
  word: string
  answer: string
  near: string[]
  level: FishLevel
  golden: boolean
  kg: number
  /** seconds until it swims away */
  left: number
}

export interface BattleCatch {
  idx: number
  me: boolean
  word: string
  reading: string
  kg: number
  golden: boolean
}

export interface BattleState {
  id: string
  status: 'invited' | 'declined' | 'expired' | 'cancelled' | 'playing' | 'finished'
  level: BattleLevel
  inviter: boolean
  opponent: string
  opponent_country: string | null
  expires_in: number
  starts_in: number | null
  time_left: number | null
  idx: number
  word: BattleWord | null
  stun_left: number
  my_kg: number
  their_kg: number
  my_fish: number
  their_fish: number
  catches: BattleCatch[]
  result: 'win' | 'loss' | 'draw' | null
  forfeit: boolean
  pool: string[]
  balance: number
  /** battle_catch only: did I get it? */
  got?: boolean
}

export interface BattleInvite {
  id: string
  from?: string
  level?: BattleLevel
  expires_in?: number
  cost?: number
  /** a battle I'm already in */
  playing?: boolean
}

export interface BattleHistory {
  played: number
  wins: number
  draws: number
  list: {
    id: string
    opponent: string | null
    level: BattleLevel
    my_kg: number
    their_kg: number
    result: 'win' | 'loss' | 'draw'
    forfeit: boolean
    at: string
  }[]
}

export interface BattleSuspect {
  winner: string
  loser: string
  battles: number
  wins: number
  losses: number
  draws: number
  forfeits: number
  loser_avg_kg: number
  winner_avg_kg: number
  win_rate: number
  first_at: string
  last_at: string
  reasons: ('wins_most' | 'loser_catches_little' | 'many_forfeits' | 'many_battles')[]
}

/** i18n keys `battle.<key>` for the battle screen, the lobby box and the invite pop-up. */
export const BATTLE_LABEL_KEYS = [
  'title', 'waiting', 'waitingLeft', 'cancel', 'declined', 'expired', 'cancelled', 'back', 'getReady', 'go', 'you',
  'tapReading', 'stunned', 'tooLate', 'theyCaught', 'leave', 'leaveConfirm', 'timeUp', 'win', 'loss', 'draw',
  'forfeitWin', 'forfeitLoss', 'fishN', 'again', 'inviteAgain', 'noWebgl', 'sound', 'allLevels', 'level', 'balance',
] as const
export type BattleLabels = Record<(typeof BATTLE_LABEL_KEYS)[number], string>

export const BATTLE_LOBBY_KEYS = [
  'lobbyTitle', 'lobbyIntro', 'level', 'allLevels', 'noFriends', 'findFriends', 'online', 'offline', 'cantFish',
  'battleBtn', 'inviting', 'historyTitle', 'historyLine', 'resWin', 'resLoss', 'resDraw', 'left', 'needAccess', 'loading',
] as const
export type BattleLobbyLabels = Record<(typeof BATTLE_LOBBY_KEYS)[number], string>

export const BATTLE_INVITE_KEYS = ['inviteTitle', 'inviteText', 'inviteCost', 'accept', 'decline', 'inviteLeft', 'inBattle', 'goBack', 'allLevels'] as const
export type BattleInviteLabels = Record<(typeof BATTLE_INVITE_KEYS)[number], string>
