// Places where treasure chests can stand. Deterministic (same seed = same
// places for every player). One per 1,000 px stretch (and one more in the sky / deep valley above or below it), on any spot you can
// stand on in that stretch: ground, roofs, ledges, caves, castle, clouds.
// Each round puts its words into some of these places. No Phaser.

import { CHUNK_COLS, TILE, WORLD_COLS, WORLD_ROWS } from '../constants'
import { rng, type WorldData } from './generate'

export interface ChestSpot {
  id: number
  x: number // centre, world px
  y: number // bottom (top of the tile it stands on), world px
  /** on or above the ground surface (never inside a closed cave) */
  open: boolean
}

function standable(w: WorldData, r: number, c: number): boolean {
  if (r < 3 || r >= WORLD_ROWS) return false
  if (w.tiles[r][c] < 0 || w.tiles[r - 1][c] >= 0 || w.tiles[r - 2][c] >= 0) return false
  const x = c * TILE + TILE / 2
  const y = (r - 1) * TILE + TILE / 2
  return ![...w.water, ...w.lava.map((q) => ({ ...q, col: q.col - 1, cols: q.cols + 2, row: q.row - 3, rows: q.rows + 3 }))].some((q) => x >= q.col * TILE && x < (q.col + q.cols) * TILE && y >= q.row * TILE && y < (q.row + q.rows) * TILE)
}

export function placeChests(w: WorldData, seed = 7): ChestSpot[] {
  const R = rng(seed * 31 + 5)
  const out: ChestSpot[] = []
  // one spot per 20-column stretch on the main level, plus one more where the
  // sky islands float above it (rows < 48) or the treasure valley lies below (rows ≥ 104)
  const bands: [number, number][] = [
    [3, 48],
    [48, 104],
    [104, WORLD_ROWS],
  ]
  for (let first = 0; first < WORLD_COLS; first += CHUNK_COLS)
    for (const [top, bottom] of bands) {
      const spots: [number, number][] = []
      for (let c = Math.max(first + 2, 10); c < Math.min(first + CHUNK_COLS - 2, WORLD_COLS - 2); c++)
        for (let r = top; r < bottom; r++) if (standable(w, r, c)) spots.push([r, c])
      if (!spots.length) continue
      const [r, c] = spots[Math.floor(R() * spots.length)]
      out.push({ id: out.length, x: c * TILE + TILE / 2, y: r * TILE, open: r <= w.surface[c] })
    }
  return out
}
