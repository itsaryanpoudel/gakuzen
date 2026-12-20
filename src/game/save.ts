// 💾 Solo Treasure Hunt save (migration 0054): what is needed to come back
// to the exact same spot. Kept small (numbers only, no words or pictures):
// the chests come back from the map seed + round number, so only which
// chests are open / unlocked and which words are in the bag are stored.

export const SAVE_VERSION = 1

/** a living oni: [x, row, minX, maxX, chest, gate, hp] */
export type SavedOni = [number, number, number, number, number, number, number]

export interface SavedRound {
  /** chest ids that are open */
  opened: number[]
  /** chest ids whose word is in the bag, oldest first */
  bag: number[]
  /** the 3 blanks: filled or not */
  filled: boolean[]
  /** locked chests already unlocked */
  unlocked: number[]
  /** the oni still standing (beaten ones are gone for the round) */
  onis: SavedOni[]
  /** Energy Gates that are open */
  gates: number[]
  hp: number
  mistakes: number
  /** time played in this round so far (ms) */
  ms: number
  /** all 3 blanks filled: the boss fight comes next */
  boss?: 1
}

export interface GameSave {
  v: typeof SAVE_VERSION
  /** the map */
  seed: number
  /** when it was saved (Date.now()): the newer of this device's copy and the server's wins */
  at: number
  /** round index (0 = round 1) */
  round: number
  /** the round's progress (missing = the round starts fresh) */
  r?: SavedRound
  /** the hero's spot and facing */
  x: number
  y: number
  flip?: 1
  coins: number
  /** coins picked up (their number in the map's coin list) */
  got: number[]
  /** Kanji doors that are open */
  doors: number[]
}

const nums = (a: unknown, max = 5000): a is number[] => Array.isArray(a) && a.length <= max && a.every((n) => Number.isFinite(n))

/** A save from the server or this device: checked before the game uses it (null = not usable). */
export function readSave(raw: unknown): GameSave | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as GameSave
  if (s.v !== SAVE_VERSION || !Number.isFinite(s.seed) || !Number.isFinite(s.round) || s.round < 0 || s.round > 999) return null
  if (!Number.isFinite(s.x) || !Number.isFinite(s.y) || !Number.isFinite(s.coins) || !nums(s.got) || !nums(s.doors)) return null
  const r = s.r
  if (r) {
    if (!nums(r.opened) || !nums(r.bag) || !nums(r.unlocked) || !nums(r.gates)) return null
    if (!Array.isArray(r.filled) || r.filled.length !== 3) return null
    if (!Array.isArray(r.onis) || !r.onis.every((o) => nums(o) && o.length === 7)) return null
    if (!Number.isFinite(r.hp) || !Number.isFinite(r.mistakes) || !Number.isFinite(r.ms)) return null
  }
  return s
}

/** this device's copy (the server one can be a few seconds behind) */
export const localSaveKey = (who: string) => `gakuzen.game.save.${who}`
