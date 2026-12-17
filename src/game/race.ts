// Multiplayer race (migration 0048): the room's state comes from the
// database (checked there), moving heroes and emoji go over Supabase
// Realtime Broadcast (nothing stored). Only ever runs in the browser.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { HeroKind, RaceHero } from './constants'

export interface RacePlayer {
  slot: number
  name: string
  hero: HeroKind
  left: boolean
  done: boolean
  place: number | null
  /** how many of the 3 right words they hold */
  words: number
  /** freeze attacks (0049): froze others / was frozen / when last frozen (ms) */
  froze?: number
  frozen?: number
  fz?: number | null
}

export interface RaceState {
  status: 'waiting' | 'playing' | 'done'
  code: string
  seed: number
  /** players in the race (= copies of each right word) */
  n: number
  me: number
  host: number | null
  /** server clock (ms) when this was read */
  now: number
  /** race start (ms, after the 3-2-1); null while waiting */
  start: number | null
  /** when the winner finished (ms) */
  first: number | null
  players: RacePlayer[]
  /** host turned on ❄️ freeze attacks (undefined = migration 0049 not run) */
  freeze?: boolean
  /** [chest number, slot of the player who took it] */
  chests: [number, number][]
}

/** One hero's place on the screen, sent about 10 times a second. */
/** a ✨ magic ball shot by `s` from (x, y), flying left (d = −1) or right (d = 1) */
export interface RaceMagic {
  s: number
  x: number
  y: number
  d: 1 | -1
  /** 🎯 a big (charged) orb */
  b?: boolean
  /** the shooter's real hero (its own magic ball look) */
  h?: HeroKind
}

export interface GhostPos {
  s: number
  x: number
  y: number
  /** frame of the hero picture */
  fr: number
  f: boolean
  /** the real hero (the database only knows 4, so it is sent here) */
  h?: HeroKind
}

export const RACE_EMOJI = ['👋', '😂', '👍', '❗', '🆘'] as const

export type RaceResult = { ok: true; room: string; code: string } | { ok: false; error: string }

export class RaceNet {
  state: RaceState | null = null
  /** server clock − this device's clock */
  offset = 0
  onState?: (s: RaceState) => void
  onPos?: (p: GhostPos) => void
  onEmoji?: (slot: number, emoji: string) => void
  /** someone shot a ✨ magic ball (drawn on everyone's screen; hits are decided by the shooter + server) */
  onMagic?: (m: RaceMagic) => void
  private channel: RealtimeChannel | null = null
  private timer = 0
  private gone = false

  constructor(
    private sb: SupabaseClient,
    readonly room: string,
  ) {}

  static async create(sb: SupabaseClient, hero: RaceHero): Promise<RaceResult> {
    const { data, error } = await sb.rpc('game_create_room', { p_hero: hero })
    return error || !data ? { ok: false, error: 'network' } : (data as RaceResult)
  }

  static async join(sb: SupabaseClient, code: string, hero: RaceHero): Promise<RaceResult> {
    const { data, error } = await sb.rpc('game_join_room', { p_code: code, p_hero: hero })
    return error || !data ? { ok: false, error: 'network' } : (data as RaceResult)
  }

  /** server time now (ms) */
  now() {
    return Date.now() + this.offset
  }

  async refresh(): Promise<RaceState | null> {
    if (this.gone) return null
    const { data, error } = await this.sb.rpc('game_room_state', { p_room: this.room })
    if (error || !data || this.gone) return this.state
    const s = data as RaceState
    this.offset = s.now - Date.now()
    this.state = s
    this.onState?.(s)
    return s
  }

  /** Read the room every `ms` (and right away). */
  poll(ms: number) {
    window.clearInterval(this.timer)
    this.refresh()
    this.timer = window.setInterval(() => this.refresh(), ms)
  }

  /** Live channel for moving heroes and emoji (the room id is the secret). */
  connect() {
    if (this.channel) return
    this.channel = this.sb
      .channel(`game-race:${this.room}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'pos' }, (m) => this.onPos?.(m.payload as GhostPos))
      .on('broadcast', { event: 'emoji' }, (m) => {
        const p = m.payload as { s: number; e: string }
        if ((RACE_EMOJI as readonly string[]).includes(p.e)) this.onEmoji?.(p.s, p.e)
      })
      .on('broadcast', { event: 'magic' }, (m) => {
        const p = m.payload as RaceMagic
        if (Number.isFinite(p?.x) && Number.isFinite(p?.y) && (p.d === 1 || p.d === -1)) this.onMagic?.(p)
      })
      // someone took or dropped a chest: read the room now, not in a second
      .on('broadcast', { event: 'sync' }, () => this.refresh())
      .subscribe()
  }

  sendPos(p: GhostPos) {
    this.channel?.send({ type: 'broadcast', event: 'pos', payload: p })
  }

  sendMagic(m: RaceMagic) {
    this.channel?.send({ type: 'broadcast', event: 'magic', payload: m })
  }

  sendEmoji(e: string) {
    if (this.state) this.channel?.send({ type: 'broadcast', event: 'emoji', payload: { s: this.state.me, e } })
  }

  private async call(fn: string, args: Record<string, unknown>) {
    const { data, error } = await this.sb.rpc(fn, { p_room: this.room, ...args })
    if (error) return { ok: false, error: 'network' } as { ok: boolean; error?: string; place?: number }
    return (data ?? { ok: true }) as { ok: boolean; error?: string; place?: number }
  }

  async start() {
    const r = await this.call('game_start_room', {})
    await this.refresh()
    return r
  }

  async take(chest: number) {
    const r = await this.call('game_take_chest', { p_chest: chest })
    if (r.ok) this.channel?.send({ type: 'broadcast', event: 'sync', payload: {} })
    return r
  }

  async drop(chest: number) {
    await this.call('game_drop_chest', { p_chest: chest })
    this.channel?.send({ type: 'broadcast', event: 'sync', payload: {} })
  }

  /** host: ❄️ freeze attacks on/off (before the start) */
  async setFreeze(on: boolean) {
    const r = await this.call('game_set_room_freeze', { p_on: on })
    if (r.ok) this.channel?.send({ type: 'broadcast', event: 'sync', payload: {} })
    await this.refresh()
    return r
  }

  /** my orb hit the hero in this slot (the server checks cooldown and shield) */
  async freeze(slot: number) {
    const r = await this.call('game_freeze_player', { p_slot: slot })
    if (r.ok) this.channel?.send({ type: 'broadcast', event: 'sync', payload: {} })
    await this.refresh()
    return r
  }

  async finish() {
    const r = await this.call('game_finish_race', {})
    this.channel?.send({ type: 'broadcast', event: 'sync', payload: {} })
    await this.refresh()
    return r
  }

  /** Leave the room and stop everything. */
  async leave() {
    window.clearInterval(this.timer)
    await this.sb.rpc('game_leave_room', { p_room: this.room })
    this.channel?.send({ type: 'broadcast', event: 'sync', payload: {} })
    this.stop()
  }

  stop() {
    this.gone = true
    window.clearInterval(this.timer)
    if (this.channel) this.sb.removeChannel(this.channel)
    this.channel = null
  }
}
