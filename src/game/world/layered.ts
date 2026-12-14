// The layered first areas (Sakura Village, terraced farm, Great Forest):
// cliffs, caves inside the cliffs, floating islands, wooden stairs and rope
// bridges, waterfalls into ponds, old ruins and gold coins. Deterministic
// plain data (no Phaser), built into the tile grid by generateWorld().

import { GEN, T, TILE } from '../constants'
const BASE_ROW = GEN.BASE_ROW
const WORLD_COLS = GEN.COLS
const WORLD_ROWS = GEN.ROWS
import type { Deco, DecoKind, Door, Water, Waterfall } from './generate'

/** surface row per column range [from, to) — the rest uses gentle hills */
export const LAYERED: [number, number, number][] = [
  [0, 76, BASE_ROW], // village street (pond carved at 67–75)
  [76, 96, BASE_ROW - 12], // Sakura Cliff (cave inside)
  // terraced farm, stepping down
  [96, 104, BASE_ROW - 10],
  [104, 112, BASE_ROW - 8],
  [112, 120, BASE_ROW - 6],
  [120, 128, BASE_ROW - 4],
  [128, 136, BASE_ROW - 2],
  [136, 146, BASE_ROW],
  [146, 152, BASE_ROW + 8], // ravine (water + bridge)
  [152, 186, BASE_ROW],
  [186, 212, BASE_ROW - 12], // forest mesa A (tunnel through it, ruins on top)
  [212, 222, BASE_ROW],
  [222, 253, BASE_ROW - 16], // forest mesa B (cavern inside, waterfall)
  [253, 263, BASE_ROW],
]

export interface Ctx {
  set: (r: number, c: number, v: number) => void
  setBack: (r: number, c: number, v: number) => void
  tiles: number[][]
  back: number[][]
  surface: number[]
  water: Water[]
  waterfalls: Waterfall[]
  lava: Water[]
  coins: { x: number; y: number }[]
  doors: Door[]
  addDeco: (kind: DecoKind, col: number, opts?: Partial<Deco>) => void
  R: () => number
}

/** Building blocks shared by all the layered areas. */
export function kit(k: Ctx) {
  const { set, setBack, surface, water, coins, addDeco } = k
  const B = BASE_ROW
  const inside = (r: number, c: number) => r >= 0 && r < WORLD_ROWS - 2 && c >= 0 && c < WORLD_COLS
  /** hollow out a cave cell (dark rock wall behind) */
  const hollow = (r0: number, r1: number, c0: number, c1: number) => {
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++)
        if (inside(r, c)) {
          k.tiles[r][c] = T.EMPTY
          setBack(r, c, T.CAVE_WALL)
        }
  }
  /** like hollow, but only inside the ground (open air above stays open) */
  const tunnel = (r0: number, r1: number, c0: number, c1: number) => {
    for (let c = c0; c <= c1; c++) for (let r = Math.max(r0, surface[c] + 1); r <= r1; r++) hollow(r, r, c, c)
  }
  /** open-air hole (pond, ravine): no back wall */
  const dig = (r0: number, r1: number, c0: number, c1: number) => {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (inside(r, c)) k.tiles[r][c] = T.EMPTY
  }
  const fill = (r0: number, r1: number, c0: number, c1: number, v: number) => {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) set(r, c, v)
  }
  const planks = (r: number, c0: number, n: number) => {
    for (let i = 0; i < n; i++) set(r, c0 + i, T.PLANK)
  }
  /** rope bridge: planks + rope rail posts */
  const bridge = (r: number, c0: number, c1: number) => {
    for (let c = c0; c <= c1; c++) {
      set(r, c, T.PLANK)
      addDeco('rail', c, { y: r * TILE + 4, flip: false })
    }
  }
  /** floating island: grass (or snow) on top, rock tapering underneath, vines */
  const island = (c0: number, top: number, w: number, topTile: number = T.GRASS) => {
    const mid = (w - 1) / 2
    for (let i = 0; i < w; i++) {
      const t = Math.abs(i - mid) / (w / 2)
      const depth = Math.max(1, Math.round(1 + 4 * (1 - Math.pow(t, 1.4))))
      set(top, c0 + i, topTile)
      for (let d = 1; d <= depth; d++) set(top + d, c0 + i, d === 1 ? T.DIRT : (i + d) % 3 ? T.ROCK : T.ROCK2)
      if (i % 3 === 1) addDeco('vine', c0 + i, { y: (top + depth + 1) * TILE + 50 + k.R() * 50, scale: 0.45 + k.R() * 0.4, flip: k.R() < 0.5 })
    }
  }
  const coin = (col: number, row: number) => coins.push({ x: col * TILE + TILE / 2, y: row * TILE - 28 })
  const coinRow = (c0: number, n: number, row: number) => {
    for (let i = 0; i < n; i++) coin(c0 + i, row)
  }
  const coinArc = (c0: number, n: number, row: number, height = 2) => {
    for (let i = 0; i < n; i++) coins.push({ x: (c0 + i) * TILE + TILE / 2, y: row * TILE - 28 - Math.sin((i / (n - 1)) * Math.PI) * height * TILE })
  }
  const vine = (col: number, topRow: number, scale = 1) => addDeco('vine', col, { y: topRow * TILE + 160 * scale, scale, flip: k.R() < 0.5 })
  const pool = (c0: number, c1: number, groundRow: number, depth: number) => {
    dig(groundRow, groundRow + depth - 1, c0, c1)
    for (let c = c0; c <= c1; c++) surface[c] = groundRow + depth
    water.push({ col: c0, row: groundRow, cols: c1 - c0 + 1, rows: depth })
  }
  /** lake in uneven ground: water level at the lowest ground in the range */
  const lake = (c0: number, c1: number, depth: number) => {
    let top = 0
    for (let c = c0; c <= c1; c++) top = Math.max(top, surface[c])
    for (let c = c0; c <= c1; c++) {
      dig(surface[c], top + depth - 1, c, c)
      surface[c] = top + depth
    }
    water.push({ col: c0, row: top, cols: c1 - c0 + 1, rows: depth })
    return top
  }
  /** lava pit: touching it sends you back to where you last stood */
  const lavaPit = (c0: number, c1: number, groundRow: number, depth: number, cave = false) => {
    if (cave) hollow(groundRow, groundRow + depth - 1, c0, c1)
    else dig(groundRow, groundRow + depth - 1, c0, c1)
    for (let c = c0; c <= c1; c++) if (!cave) surface[c] = groundRow + depth
    k.lava.push({ col: c0, row: groundRow, cols: c1 - c0 + 1, rows: depth })
  }
  return { B, hollow, tunnel, dig, fill, planks, bridge, island, coin, coinRow, coinArc, vine, pool, lake, lavaPit }
}

export function buildLayered(k: Ctx) {
  const { set, setBack, surface, waterfalls, addDeco } = k
  const { B, hollow, dig, planks, bridge, island, coinRow, coinArc, vine, pool } = kit(k)
  const water = k.water

  // ================= Sakura Village =================
  // floating island 1 (windmill), reached from the first house roof
  planks(B - 7, 15, 3)
  planks(B - 10, 12, 3)
  island(18, B - 13, 14)
  addDeco('windmill', 24, { y: (B - 13) * TILE, flip: false })
  addDeco('sakura', 29, { y: (B - 13) * TILE, scale: 0.8 })
  addDeco('flower', 20, { y: (B - 13) * TILE })
  coinRow(26, 3, B - 13)
  // floating island 2 (little shrine), higher up
  planks(B - 16, 32, 3)
  island(36, B - 19, 10)
  addDeco('torii', 40.5, { y: (B - 19) * TILE, scale: 0.7, flip: false })
  addDeco('pine', 44, { y: (B - 19) * TILE, scale: 0.8 })
  coinArc(36, 5, B - 19, 1.5)
  coinArc(13, 6, B - 10, 2)
  // pond under the Sakura Cliff waterfall
  pool(67, 75, B, 3)
  waterfalls.push({ col: 74, topRow: B - 11, bottomRow: B })
  coinArc(67, 8, B, 2)
  // wooden stairs from the last house roof up to a rope bridge to the cliff
  planks(B - 7, 62, 3)
  planks(B - 10, 58, 3)
  bridge(B - 12, 61, 75)
  coinRow(63, 10, B - 12)
  // Sakura Cliff: watchtower on top, hidden cave inside (shaft from the top)
  addDeco('watchtower', 91, { y: (B - 12) * TILE, flip: false })
  addDeco('sakura', 80, { y: (B - 12) * TILE, scale: 0.9 })
  hollow(B - 12, B - 3, 84, 85) // shaft
  hollow(B - 7, B - 3, 78, 94) // cave room (floor at row B-2) — before the steps, or it erases them
  planks(B - 11, 85, 1)
  planks(B - 8, 84, 1)
  planks(B - 5, 85, 1)
  for (const c of [79, 93]) addDeco('torch', c, { y: (B - 2) * TILE, flip: false })
  for (const c of [81, 89, 91]) addDeco('crystal', c, { y: (B - 2) * TILE, scale: 0.7 + k.R() * 0.4 })
  coinRow(86, 5, B - 2)
  vine(76, B - 12, 0.9)
  vine(95.6, B - 12, 0.5)

  // ================= Terraced farm =================
  addDeco('windmill', 116, { y: (B - 6) * TILE, flip: false, scale: 1.15 })
  for (let t = 0; t < 5; t++) coinArc(101 + t * 8, 5, B - 10 + t * 2, 1.4)
  // ravine with a stream and a bridge over it
  dig(B, B + 7, 146, 151)
  water.push({ col: 146, row: B + 5, cols: 6, rows: 3 })
  planks(B + 3, 150, 2)
  planks(B + 3, 146, 2)
  bridge(B, 146, 151)
  coinArc(146, 6, B + 5, 1.5)
  vine(145.6, B, 0.6)
  vine(152.4, B, 0.6)

  // ================= Great Forest =================
  // mesa A: stairs on the left, a tunnel through it at ground level, ruins on top
  planks(B - 3, 182, 3)
  planks(B - 6, 179, 3)
  planks(B - 9, 182, 3)
  hollow(B - 4, B - 1, 186, 211)
  k.doors.push({ col: 186, row: B - 4, rows: 4 }) // Kanji door: tunnel shortcut (the stairs go over the top)
  for (const c of [189, 198, 207]) addDeco('torch', c, { y: B * TILE, flip: false })
  for (const c of [193, 203]) addDeco('crystal', c, { y: B * TILE, scale: 0.8 })
  coinRow(188, 22, B)
  for (let r = B - 14; r <= B - 13; r++) for (let c = 194; c <= 196; c++) set(r, c, T.RUIN)
  for (let r = B - 16; r <= B - 13; r++) {
    set(r, 201, T.RUIN)
    set(r, 205, T.RUIN)
  }
  for (let c = 201; c <= 205; c++) set(B - 17, c, T.RUIN)
  coinRow(201, 5, B - 17)
  vine(185.6, B - 12, 1)
  vine(212.4, B - 12, 0.8)
  // floating island above the ruins
  planks(B - 20, 200, 3)
  island(206, B - 23, 11)
  addDeco('pine', 210, { y: (B - 23) * TILE, scale: 0.9 })
  addDeco('pine', 214, { y: (B - 23) * TILE, scale: 0.75 })
  coinArc(207, 6, B - 23, 1.5)
  // rope bridge from mesa A to mesa B, then a step up
  bridge(B - 12, 212, 221)
  planks(B - 14, 219, 3)
  coinArc(212, 10, B - 12, 1.2)
  // mesa B: cavern inside (tunnel from the valley), watchtower, waterfall
  hollow(B - 4, B - 1, 222, 236)
  hollow(B - 11, B - 1, 236, 248)
  hollow(B - 4, B - 1, 249, 252) // back door to the pool, so you can come back west
  planks(B - 3, 239, 3)
  planks(B - 6, 244, 3)
  planks(B - 9, 240, 3)
  for (const c of [224, 233, 246]) addDeco('torch', c, { y: B * TILE, flip: false })
  for (const c of [238, 241, 247]) addDeco('crystal', c, { y: B * TILE, scale: 0.8 + k.R() * 0.5 })
  coinRow(239, 3, B - 3)
  coinRow(244, 3, B - 6)
  coinRow(240, 3, B - 9)
  addDeco('watchtower', 249, { y: (B - 16) * TILE, flip: false, scale: 0.9 })
  addDeco('pine', 226, { y: (B - 16) * TILE })
  addDeco('tree', 231, { y: (B - 16) * TILE, scale: 1.1 })
  vine(221.6, B - 16, 1.2)
  pool(253, 262, B, 3)
  waterfalls.push({ col: 253, topRow: B - 15, bottomRow: B })
  coinArc(254, 8, B, 2.2)
  // high floating island above mesa B
  planks(B - 19, 230, 3)
  planks(B - 22, 233, 3)
  island(236, B - 25, 11)
  addDeco('sakura', 241, { y: (B - 25) * TILE, scale: 0.85 })
  coinRow(237, 9, B - 25)
  // underground cavern below the forest (shaft with ledges, a hidden pool)
  const shaftTop = surface[268]
  hollow(shaftTop, B + 6, 268, 269)
  for (let r = B + 3; r <= B + 10; r++) {
    const half = Math.round(13 * Math.sqrt(Math.max(0, 1 - ((r - (B + 7)) / 4.5) ** 2)))
    hollow(r, r, 279 - half, 279 + half)
  }
  // ledges up the shaft — after the cavern, or carving it erases the lowest ones
  for (let r = shaftTop + 3, i = 0; r <= B + 7; r += 3, i++) planks(r, i % 2 ? 268 : 269, 1)
  dig(B + 11, B + 12, 276, 284)
  for (let r = B + 11; r <= B + 12; r++) for (let c = 276; c <= 284; c++) setBack(r, c, T.CAVE_WALL)
  water.push({ col: 276, row: B + 10, cols: 9, rows: 3 })
  for (const c of [270, 273, 287]) addDeco('crystal', c, { y: (B + 11) * TILE, scale: 0.9 + k.R() * 0.6 })
  addDeco('torch', 289, { y: (B + 11) * TILE, flip: false })
  coinArc(276, 9, B + 10, 1.5)
  planks(B + 8, 270, 3)
}
