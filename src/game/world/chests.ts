// Where the treasure chests stand. Deterministic (same seed = same places
// for every player). One chest per 1,000 px chunk, on any spot you can stand
// on in that stretch: ground, ledges, caves, castle floors, clouds. No Phaser.

import { CHUNK_COLS, TILE, WORLD_COLS, WORLD_ROWS } from '../constants'
import { N5_WORDS } from '../words'
import { rng, type WorldData } from './generate'

export interface ChestSpot {
  id: number
  x: number // centre, world px
  y: number // bottom (top of the tile it stands on), world px
  word: number // index into N5_WORDS
}

function standable(w: WorldData, r: number, c: number): boolean {
  if (r < 3 || r >= WORLD_ROWS) return false
  if (w.tiles[r][c] < 0 || w.tiles[r - 1][c] >= 0 || w.tiles[r - 2][c] >= 0) return false
  const x = c * TILE + TILE / 2
  const y = (r - 1) * TILE + TILE / 2
  return !w.water.some((q) => x >= q.col * TILE && x < (q.col + q.cols) * TILE && y >= q.row * TILE && y < (q.row + q.rows) * TILE)
}

export function placeChests(w: WorldData, seed = 7): ChestSpot[] {
  const R = rng(seed * 31 + 5)
  // shuffled word order so neighbours differ
  const order = N5_WORDS.map((_, i) => i).sort(() => R() - 0.5)
  const out: ChestSpot[] = []
  for (let first = 0; first < WORLD_COLS; first += CHUNK_COLS) {
    const spots: [number, number][] = []
    for (let c = Math.max(first + 2, 10); c < Math.min(first + CHUNK_COLS - 2, WORLD_COLS - 2); c++)
      for (let r = 3; r < WORLD_ROWS; r++) if (standable(w, r, c)) spots.push([r, c])
    if (!spots.length) continue
    const [r, c] = spots[Math.floor(R() * spots.length)]
    out.push({ id: out.length, x: c * TILE + TILE / 2, y: r * TILE, word: order[out.length % order.length] })
  }
  return out
}
