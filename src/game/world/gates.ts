// Where the 4 Energy Gates stand (they replaced the single Home Door).
// Deterministic: the same world gives the same 4 places for every player,
// so racers all see the gates in the same spots. No Phaser.

import { TILE } from '../constants'
import type { WorldData } from './generate'

export type GateKey = 'fire' | 'water' | 'forest' | 'thunder'
export const GATE_KEYS: GateKey[] = ['fire', 'water', 'forest', 'thunder']

export interface GateSpot {
  key: GateKey
  col: number
  /** centre of the doorway, world px */
  x: number
  /** the ground the gate stands on (top of the tile), world px */
  y: number
}

/** Roughly where each gate goes: near the start, then spread along the land. */
const TARGETS = [34, 175, 345, 545]
/** The start is at column 6: a gate keeps at least this far from it so its guards never reach the start. */
const START_GAP = 26

export function placeGates(w: WorldData): GateSpot[] {
  const cols = w.surface.length
  const rows = w.tiles.length
  const wet = [...w.water, ...w.lava]
  const hazard = (c: number) => wet.some((q) => c >= q.col - 2 && c < q.col + q.cols + 2 && w.surface[c] >= q.row - 2 && w.surface[c] <= q.row + q.rows + 1)
  const free = (r: number, c: number) => r >= 0 && r < rows && w.tiles[r]?.[c] !== undefined && w.tiles[r][c] < 0
  // flat, solid ground `half` columns to each side, open sky 5 tiles up, no water or lava near
  const flat = (c: number, half: number) => {
    if (c - half < 1 || c + half >= cols - 1 || Math.abs(c - 6) < START_GAP) return false
    const s = w.surface[c]
    for (let d = -half; d <= half; d++) {
      const k = c + d
      if (w.surface[k] !== s || !(w.tiles[s]?.[k] >= 0) || hazard(k)) return false
      for (let r = s - 5; r < s; r++) if (!free(r, k)) return false
    }
    return true
  }
  const used: number[] = []
  return TARGETS.map((t, i) => {
    let col = -1
    // wide flat ground first (room for the guards to walk), then narrower
    for (const half of [5, 3, 2]) {
      for (let d = 0; d <= (half > 2 ? 60 : 130) && col < 0; d++)
        for (const c of d ? [t + d, t - d] : [t])
          if (col < 0 && flat(c, half) && used.every((u) => Math.abs(u - c) > 30)) col = c
      if (col >= 0) break
    }
    if (col < 0) col = Math.min(cols - 3, Math.max(START_GAP + 6, t))
    used.push(col)
    return { key: GATE_KEYS[i], col, x: col * TILE + TILE / 2, y: w.surface[col] * TILE }
  })
}
