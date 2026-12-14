// Builds the whole Game World as plain data (tiles, water, decorations,
// zones). Deterministic: the same seed always gives the same world, so every
// player in a room sees exactly the same map. No Phaser here.

import { CHUNK_COLS, CHUNK_ROWS, GEN, ONE_WAY, T, WORLD_COLS, WORLD_ROWS, type ZoneKey } from '../constants'
import { LAYERED, buildLayered } from './layered'
import { LAYERED2, buildLayered2 } from './layered2'

export interface Zone {
  key: ZoneKey
  from: number // first column
  to: number // last column + 1
  sky: number // sky colour (0xRRGGBB)
}

export interface Water {
  col: number
  row: number // top row of the water
  cols: number
  rows: number
}

export interface Waterfall {
  col: number
  topRow: number
  bottomRow: number
}

export type DecoKind =
  | 'tree'
  | 'pine'
  | 'sakura'
  | 'bush'
  | 'flower'
  | 'house'
  | 'fence'
  | 'crop'
  | 'rock'
  | 'lantern'
  | 'torii'
  | 'tower'
  | 'flag'
  | 'crystal'
  | 'mushroom'
  | 'boat'
  | 'sign'
  | 'snowpine'
  | 'torch'
  | 'well'
  | 'windmill'
  | 'watchtower'
  | 'vine'
  | 'rail'

export interface Deco {
  kind: DecoKind
  x: number // world px, centre bottom
  y: number // world px, bottom (ground line)
  scale: number
  flip: boolean
  tint?: number
}

/** A Kanji door: a gate in a tunnel that opens after a right answer (a shortcut, never the only way). */
export interface Door {
  col: number
  row: number // top row
  rows: number
}

interface Board {
  tiles: number[][]
  back: number[][]
  surface: number[]
  water: Water[]
  waterfalls: Waterfall[]
  lava: Water[]
  decos: Deco[]
  coins: { x: number; y: number }[]
  doors: Door[]
}

export interface WorldData {
  tiles: number[][] // [row][col] solid / one-way layer
  back: number[][] // [row][col] background layer (no collision)
  surface: number[] // surface row per column (top of the ground)
  zones: Zone[]
  water: Water[]
  waterfalls: Waterfall[]
  /** lava pits: touching one sends you back to where you last stood */
  lava: Water[]
  decos: Deco[][] // per 20 × 20 chunk (chunkOf)
  /** gold coins: centre positions, world px */
  coins: { x: number; y: number }[]
  doors: Door[]
  spawn: { x: number; y: number }
}

/** Areas on the drawing board (old layout), used while building. */
const BOARD_ZONES: Zone[] = [
  { key: 'village', from: 0, to: 80, sky: 0x8fd3ff },
  { key: 'farm', from: 80, to: 170, sky: 0x9ad8ff },
  { key: 'forest', from: 170, to: 300, sky: 0x86ccef },
  { key: 'river', from: 300, to: 360, sky: 0x7fc6f2 },
  { key: 'mountains', from: 360, to: 500, sky: 0xa9c8ef },
  { key: 'caves', from: 500, to: 600, sky: 0x9bb6dc },
  { key: 'harbor', from: 600, to: 700, sky: 0xffc89a },
  { key: 'castle', from: 700, to: 820, sky: 0xf6a98a },
  { key: 'sky', from: 820, to: 920, sky: 0xb7a6f0 },
  { key: 'treasure', from: 920, to: 1000, sky: 0x7d8fe0 },
]
function boardZone(col: number): Zone {
  return BOARD_ZONES.find((z) => col >= z.from && col < z.to) ?? BOARD_ZONES[BOARD_ZONES.length - 1]
}

/** Areas in the real world. The sky islands and the treasure valley are stacked: they have rows too. */
export const ZONES: (Zone & { rows?: [number, number] })[] = [
  { key: 'village', from: 0, to: 80, sky: 0x8fd3ff },
  { key: 'farm', from: 80, to: 155, sky: 0x9ad8ff },
  { key: 'forest', from: 155, to: 282, sky: 0x86ccef },
  { key: 'river', from: 282, to: 342, sky: 0x7fc6f2 },
  { key: 'mountains', from: 342, to: 418, sky: 0xa9c8ef },
  { key: 'caves', from: 418, to: 518, sky: 0x9bb6dc },
  { key: 'harbor', from: 518, to: 590, sky: 0xffc89a },
  { key: 'castle', from: 590, to: 700, sky: 0xf6a98a },
  { key: 'sky', from: 468, to: 600, sky: 0xb7a6f0, rows: [0, 48] },
  { key: 'treasure', from: 290, to: 390, sky: 0x7d8fe0, rows: [104, 160] },
]

/** The area at a column (and row: the sky islands are above, the treasure valley below). */
export function zoneAt(col: number, row?: number): Zone {
  if (row !== undefined) {
    const z = current.find((q) => q.rows && col >= q.from && col < q.to && row >= q.rows[0] && row < q.rows[1])
    if (z) return z
  }
  return current.find((z) => !z.rows && col >= z.from && col < z.to) ?? current[current.length - 1]
}

/** Decoration chunks: 20 × 20 tiles, numbered row by row. */
export const CHUNKS_X = Math.ceil(WORLD_COLS / CHUNK_COLS)
export const CHUNKS_Y = Math.ceil(WORLD_ROWS / CHUNK_ROWS)
export const chunkOf = (x: number, y: number) =>
  Math.max(0, Math.min(CHUNKS_Y - 1, Math.floor(y / (CHUNK_ROWS * 50)))) * CHUNKS_X + Math.max(0, Math.min(CHUNKS_X - 1, Math.floor(x / (CHUNK_COLS * 50))))

/** Small seeded random generator (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The long drawing board (old layout, 1,000 × 120): every area in a row. */
function buildBoard(seed: number): Board {
  const WORLD_COLS = GEN.COLS
  const WORLD_ROWS = GEN.ROWS
  const BASE_ROW = GEN.BASE_ROW
  const zoneAt = boardZone
  const R = rng(seed)
  const tiles: number[][] = Array.from({ length: WORLD_ROWS }, () => new Array<number>(WORLD_COLS).fill(T.EMPTY))
  const back: number[][] = Array.from({ length: WORLD_ROWS }, () => new Array<number>(WORLD_COLS).fill(T.EMPTY))
  const set = (r: number, c: number, v: number) => {
    if (r >= 0 && r < WORLD_ROWS && c >= 0 && c < WORLD_COLS) tiles[r][c] = v
  }
  const setBack = (r: number, c: number, v: number) => {
    if (r >= 0 && r < WORLD_ROWS && c >= 0 && c < WORLD_COLS) back[r][c] = v
  }

  // ---------- 1. surface height per column ----------
  const ph = [R() * 6.28, R() * 6.28, R() * 6.28]
  const wave = (c: number, amp: number) =>
    amp * (0.55 * Math.sin(c / 23 + ph[0]) + 0.3 * Math.sin(c / 9.5 + ph[1]) + 0.15 * Math.sin(c / 4.1 + ph[2]))
  const target = (c: number): number => {
    if (c < 300) {
      // layered first areas: village, Sakura Cliff, terraced farm, forest mesas
      const seg = LAYERED.find(([a, b]) => c >= a && c < b)
      if (seg) return seg[2]
      return BASE_ROW - 1 + wave(c, 2) - Math.max(0, (c - 280) * 0.45)
    }
    const seg2 = LAYERED2.find(([a, b]) => c >= a && c < b)
    if (seg2) return seg2[2]
    if (c < 318) return BASE_ROW - 8 // plateau before the river gorge
    if (c < 342) return BASE_ROW + 6 // river gorge (bed)
    if (c < 360) return BASE_ROW - 8 // plateau after the gorge
    if (c < 500) {
      // mountains: two big peaks
      const t = (c - 360) / 140
      return BASE_ROW - 8 - 30 * Math.pow(Math.sin(t * Math.PI), 1.2) - 8 * Math.sin(t * Math.PI * 3) ** 2 + wave(c, 2)
    }
    if (c < 600) return BASE_ROW - 3 + wave(c, 4) // rocky cave land
    if (c < 700) return BASE_ROW // harbor town: flat
    if (c < 820) return BASE_ROW - 2 // castle grounds
    if (c < 920) return BASE_ROW + wave(c, 3) // sky islands (ground below)
    return BASE_ROW - 1 + wave(c, 2) // treasure valley
  }
  const surface: number[] = []
  for (let c = 0; c < WORLD_COLS; c++) {
    let h = Math.round(target(c))
    // every step must be climbable (≤ 2 tiles), except the river gorge walls
    const gorge = (c >= 318 && c < 342) || c < 300 || LAYERED2.some(([a, b]) => c >= a && c <= b) // layered areas: cliffs on purpose
    const gorgeEdge = c === 318 || c === 342 || c === 300
    if (c > 0 && !gorge && !gorgeEdge) h = Math.max(surface[c - 1] - 2, Math.min(surface[c - 1] + 2, h))
    surface.push(Math.max(8, Math.min(WORLD_ROWS - 6, h)))
  }

  // ---------- 2. fill the ground ----------
  for (let c = 0; c < WORLD_COLS; c++) {
    const s = surface[c]
    const zone = zoneAt(c).key
    for (let r = s; r < WORLD_ROWS; r++) {
      let v: number = T.DIRT
      if (r === s) v = zone === 'mountains' && s < BASE_ROW - 26 ? T.SNOW : zone === 'harbor' && c > 680 ? T.SAND : T.GRASS
      else if (r > s + 1) v = (r * 7919 + c * 104729) % 100 < 32 ? T.ROCK2 : T.ROCK
      else if (r > s + 4) v = T.STONE
      if (r >= WORLD_ROWS - 2) v = T.BEDROCK
      set(r, c, v)
    }
  }

  // ---------- 3. caves & underground passages ----------
  // open = true also removes the ground tile itself (for shaft openings; otherwise it stays as a lid)
  const carve = (r: number, c: number, open = false) => {
    if (r < WORLD_ROWS - 2 && c >= 0 && c < WORLD_COLS && (r > surface[c] || (open && r === surface[c]))) {
      tiles[r][c] = T.EMPTY
      setBack(r, c, T.CAVE_WALL)
    }
  }
  // A long underground passage under the cave land and the harbor (cols 505–690)
  for (let c = 505; c < 690; c++) {
    const mid = 68 + Math.round(3 * Math.sin(c / 11) + 1.5 * Math.sin(c / 4.3))
    const half = 2 + Math.round(1.2 + Math.sin(c / 7))
    for (let r = mid - half; r <= mid + half; r++) carve(r, c)
  }
  // big caverns along it
  for (const [cc, cr, rad] of [
    [540, 66, 6],
    [585, 69, 5],
    [640, 67, 7],
  ]) {
    for (let r = cr - rad; r <= cr + rad; r++)
      for (let c = cc - rad * 2; c <= cc + rad * 2; c++) {
        const dx = (c - cc) / (rad * 2)
        const dy = (r - cr) / rad
        if (dx * dx + dy * dy <= 1) carve(r, c)
      }
  }
  // stair shafts down (entrances) — wide enough to jump down/up with ledges
  const shaft = (c0: number, bottom: number) => {
    for (let c = c0; c < c0 + 4; c++) for (let r = surface[c]; r <= bottom; r++) carve(r, c, true)
    // ledges all the way down to the passage floor (the last one a jump above it)
    let floor = bottom
    while (floor < WORLD_ROWS - 2 && tiles[floor][c0 + 1] < 0) floor++
    for (let r = surface[c0] + 3; r < floor - 1; r += 3) {
      // alternate ledges (one-way planks) so you can climb out
      const left = ((r - surface[c0]) / 3) % 2 === 0
      set(r, left ? c0 : c0 + 3, T.PLANK)
    }
  }
  shaft(508, 68)
  shaft(612, 68)
  shaft(684, 68)
  // floating planks inside the caverns
  for (const [c, r] of [
    [534, 63],
    [546, 61],
    [636, 63],
    [648, 61],
    // steps up from the cavern floors to the planks above
    [531, 69],
    [533, 66],
    [630, 71],
    [633, 67],
  ]) for (let i = 0; i < 4; i++) set(r, c + i, T.PLANK)

  // Secret passage under the castle: a narrow tunnel to a hidden room (cols 760–800)
  for (let c = 748; c < 800; c++) for (let r = 64; r <= 66; r++) carve(r, c)
  for (let r = surface[746]; r <= 66; r++) for (let c = 745; c < 748; c++) carve(r, c, true)
  for (let r = 59; r <= 66; r++) for (let c = 790; c < 806; c++) carve(r, c)
  for (let r = surface[745] + 3; r < 66; r += 3) set(r, ((r - surface[745]) / 3) % 2 === 0 ? 745 : 747, T.PLANK)

  // ---------- 4. river, bridge, waterfall ----------
  const water: Water[] = [{ col: 318, row: BASE_ROW + 1, cols: 24, rows: 5 }]
  const bridgeRow = BASE_ROW - 9
  for (let c = 316; c < 344; c++) set(bridgeRow, c, T.PLANK)
  const waterfalls: Waterfall[] = [{ col: 340, topRow: BASE_ROW - 22, bottomRow: BASE_ROW + 1 }]
  // a rocky spring ledge where the waterfall starts
  for (let c = 338; c < 344; c++) for (let r = BASE_ROW - 23; r <= BASE_ROW - 22; r++) set(r, c, T.STONE)
  // a lake in the treasure valley
  const lakeTop = surface[960]
  for (let c = 960; c < 975; c++) {
    for (let r = surface[c]; r <= lakeTop + 3; r++) set(r, c, T.EMPTY)
    surface[c] = lakeTop + 4
  }
  water.push({ col: 960, row: surface[959] + 1, cols: 15, rows: 3 })

  // ---------- 5. houses (with walk-on roofs) ----------
  const decos: Deco[] = []
  const addDeco = (kind: DecoKind, col: number, opts: Partial<Deco> = {}) => {
    const c = Math.max(0, Math.min(WORLD_COLS - 1, Math.floor(col)))
    const d: Deco = { kind, x: col * 50 + 25, y: surface[c] * 50, scale: 1, flip: R() < 0.5, ...opts }
    decos.push(d)
  }
  const house = (c: number, w = 5) => {
    const s = surface[c]
    for (let i = -1; i <= w; i++) set(s - 4, c + i, T.ROOF)
    addDeco('house', c + w / 2 - 0.5, { scale: w / 5, flip: false, tint: [0xffffff, 0xffe3e3, 0xe3f0ff, 0xfff3d6][Math.floor(R() * 4)] })
  }
  for (const c of [10, 24, 40, 56]) house(c)
  for (const c of [612, 628, 646, 662]) house(c)

  // ---------- 6. castle ----------
  const castleFrom = 712
  const castleTo = 808
  const cBase = BASE_ROW - 2
  for (let c = castleFrom; c < castleTo; c++) {
    const wallTop = cBase - 14
    for (let r = wallTop; r < cBase; r++) setBack(r, c, T.BRICK_WALL)
    // outer walls with gates (gap at ground level 3 tiles high)
    if (c === castleFrom || c === castleFrom + 1 || c === castleTo - 1 || c === castleTo - 2)
      for (let r = wallTop; r < cBase - 4; r++) set(r, c, T.BRICK)
    // floors inside (one-way planks) every 4 rows
    if (c > castleFrom + 1 && c < castleTo - 2) for (let r = cBase - 4; r > wallTop; r -= 4) if ((c + r) % 23 > 3) set(r, c, T.PLANK)
    // battlements
    if (c % 2 === 0) set(wallTop - 1, c, T.BRICK)
    set(wallTop, c, T.BRICK)
  }
  // towers
  for (const tc of [castleFrom + 10, castleFrom + 47, castleTo - 12]) {
    for (let r = cBase - 24; r < cBase - 14; r++) {
      set(r, tc - 2, T.BRICK)
      set(r, tc + 3, T.BRICK)
      for (let c = tc - 1; c <= tc + 2; c++) setBack(r, c, T.BRICK_WALL)
    }
    for (let c = tc - 3; c <= tc + 4; c++) set(cBase - 25, c, T.BRICK)
    for (let r = cBase - 17; r > cBase - 25; r -= 3) for (let c = tc - 1; c <= tc + 2; c++) set(r, c, T.PLANK)
    addDeco('flag', tc + 0.5, { y: (cBase - 25) * 50, flip: false })
    // a way up: jump through the roof into the tower, doors out onto the walls, a hatch on top
    for (let c = tc - 1; c <= tc + 2; c++) {
      set(cBase - 14, c, T.PLANK)
      set(cBase - 15, c, T.EMPTY)
    }
    for (const c of [tc - 2, tc + 3]) for (const r of [cBase - 15, cBase - 16, cBase - 17]) set(r, c, T.EMPTY)
    for (const c of [tc + 1, tc + 2]) set(cBase - 25, c, T.PLANK)
  }
  // (no steps outside the left gate: they stood in front of it and blocked the way in)

  // ---------- 7. floating platforms ----------
  const floating = (c: number, r: number, len: number, v: number) => {
    for (let i = 0; i < len; i++) set(r, c + i, v)
  }
  const coins: { x: number; y: number }[] = []
  const lava: Water[] = []
  const doors: Door[] = []
  const ctx = { set, setBack, tiles, back, surface, water, waterfalls, lava, coins, doors, addDeco, R }
  buildLayered(ctx)
  buildLayered2(ctx)
  // mountains: helper ledges
  for (let c = 362; c < 498; c += 6) if (R() < 0.6) floating(c, surface[c] - 4, 3, T.PLANK)
  // sky islands: a staircase of clouds up to high islands and back down
  let skyRow = BASE_ROW - 4
  let up = true
  for (let c = 822; c < 916; c += 5) {
    floating(c, skyRow, 4, T.CLOUD)
    skyRow += up ? -3 : 3
    if (skyRow < 14) up = false
    if (skyRow > BASE_ROW - 4) up = true
  }
  // treasure valley: a hidden ledge high above (secret)
  // (steps 3 rows apart, so each one is a normal jump)
  const ledge = surface[948] - 13
  floating(938, ledge + 9, 3, T.PLANK)
  floating(942, ledge + 6, 3, T.PLANK)
  floating(945, ledge + 3, 3, T.PLANK)
  floating(948, ledge, 6, T.STONE)

  // ---------- 8. decorations by zone ----------
  for (let c = 2; c < WORLD_COLS - 2; c++) {
    const zone = zoneAt(c).key
    const top = tiles[surface[c]][c]
    if (top === T.EMPTY) continue
    const r = R()
    const inCastle = c >= castleFrom - 6 && c < castleTo
    const inRiver = c >= 314 && c < 346
    const inPool = [...water, ...lava].some((q) => c >= q.col - 1 && c <= q.col + q.cols)
    if (inCastle || inRiver || inPool) continue
    switch (zone) {
      case 'village':
        if (r < 0.06) addDeco('sakura', c)
        else if (r < 0.12) addDeco('lantern', c)
        else if (r < 0.2) addDeco('flower', c)
        break
      case 'farm':
        if (c % 14 < 6) addDeco('crop', c, { flip: false })
        else if (r < 0.15) addDeco('fence', c, { flip: false })
        else if (r < 0.2) addDeco('tree', c)
        break
      case 'forest':
        if (r < 0.2) addDeco('tree', c, { scale: 0.9 + R() * 0.6 })
        else if (r < 0.32) addDeco('pine', c, { scale: 0.9 + R() * 0.5 })
        else if (r < 0.4) addDeco('bush', c)
        else if (r < 0.45) addDeco('mushroom', c)
        break
      case 'mountains':
        if (top === T.SNOW && r < 0.15) addDeco('snowpine', c)
        else if (r < 0.1) addDeco('pine', c)
        else if (r < 0.18) addDeco('rock', c)
        break
      case 'caves':
        if (r < 0.12) addDeco('rock', c, { scale: 0.8 + R() })
        else if (r < 0.16) addDeco('crystal', c)
        break
      case 'harbor':
        if (r < 0.08) addDeco('lantern', c)
        else if (c > 680 && r < 0.14) addDeco('boat', c, { flip: false })
        else if (r < 0.18) addDeco('flower', c)
        break
      case 'sky':
        if (r < 0.1) addDeco('bush', c)
        else if (r < 0.14) addDeco('flower', c)
        break
      case 'treasure':
        if (r < 0.08) addDeco('crystal', c, { scale: 1 + R() * 0.6 })
        else if (r < 0.14) addDeco('sakura', c)
        else if (r < 0.2) addDeco('flower', c)
        break
    }
  }
  addDeco('torii', 70, { flip: false, scale: 1.2 })
  addDeco('well', 33, { flip: false })
  addDeco('torii', 925, { flip: false, scale: 1.4 })
  addDeco('sign', 4, { flip: false })
  // torches in the underground passage
  for (let c = 512; c < 688; c += 12) {
    // find a floor: first empty cell, then the first solid below it
    let r = 58
    while (r < WORLD_ROWS - 3 && tiles[r][c] !== T.EMPTY) r++
    while (r < WORLD_ROWS - 3 && tiles[r][c] === T.EMPTY) r++
    if (r < WORLD_ROWS - 3) decos.push({ kind: 'torch', x: c * 50 + 25, y: r * 50, scale: 1, flip: false })
  }

  return {
    tiles,
    back,
    surface,
    water,
    waterfalls,
    lava,
    decos,
    coins,
    doors,
  }
}

// ---------- the real world: the areas as blocks, in a new order every game ----------
/** Board rows move down by DY (room for the sky above). */
const DY = 40
/** The areas as blocks of board columns ([from, to) pieces kept, in order).
 *  The village is always first (home + start); the others come in a random
 *  order and are sometimes flipped left ↔ right. Together exactly 700 columns. */
const BLOCKS: { segs: [number, number][]; flip: boolean }[] = [
  { segs: [[0, 96]], flip: false }, // Sakura Village + Sakura Cliff (always first)
  { segs: [[96, 155]], flip: true }, // terraced farm + ravine
  { segs: [[173, 300]], flip: false }, // Great Forest (mesas, cavern pool) — its Kanji door opens from the far (right) side
  { segs: [[300, 360]], flip: true }, // river gorge
  { segs: [[388, 410], [446, 500]], flip: true }, // mountains: the peak with the big cavern + the far side and lake
  { segs: [[500, 600]], flip: false }, // crystal caves — Kanji door, like the forest
  { segs: [[600, 652], [682, 702]], flip: true }, // harbor town + the long pier
  { segs: [[710, 820]], flip: true }, // castle, secret tunnel, lava moat
]
/** Sky islands: board cols 822–918, rows 8–46 (only what floats). */
const SKY = { c0: 822, c1: 918, r0: 8, r1: 47 }
/** Treasure valley: board cols 920–1000, rows 30–64, carved deep underground (80 rows down). */
const DEEP = { c0: 920, c1: 1000, r0: 30, r1: 65, dy: 80 }

/** the areas of the world being played (set by generateWorld) */
let current: (Zone & { rows?: [number, number] })[] = ZONES

/** a fixed layout instead of the seed's (tests): block order, flips, sky and valley columns */
export interface Layout {
  order: number[]
  flip: boolean[]
  sky?: number
  deep?: number
}

export function generateWorld(seed = 7, fixed?: Layout): WorldData {
  const b = buildBoard(seed)
  // a step out of the mountain lake onto the peak (the cut leaves the peak one jump too high)
  for (let c = 449; c <= 451; c++) b.tiles[22][c] = T.PLANK
  const L = rng(seed * 7919 + 17) // layout: order, flips, sky and valley places
  const tiles: number[][] = Array.from({ length: WORLD_ROWS }, () => new Array<number>(WORLD_COLS).fill(T.EMPTY))
  const back: number[][] = Array.from({ length: WORLD_ROWS }, () => new Array<number>(WORLD_COLS).fill(T.EMPTY))
  const surface = new Array<number>(WORLD_COLS).fill(WORLD_ROWS - 2)
  const inW = (r: number, c: number) => r >= 0 && r < WORLD_ROWS && c >= 0 && c < WORLD_COLS
  const set = (r: number, c: number, v: number) => {
    if (inW(r, c)) tiles[r][c] = v
  }
  const carve = (r: number, c: number) => {
    if (inW(r, c) && r < WORLD_ROWS - 2) {
      tiles[r][c] = T.EMPTY
      if (back[r][c] < 0) back[r][c] = T.CAVE_WALL
    }
  }

  // 0. the order: village first, then the other areas shuffled, some flipped
  const rest = BLOCKS.slice(1).map((_, i) => i + 1)
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(L() * (i + 1))
    ;[rest[i], rest[j]] = [rest[j], rest[i]]
  }
  const order = fixed?.order ?? [0, ...rest]
  const colMap = new Int32Array(GEN.COLS).fill(-1) // board column → world column
  const flipped = new Uint8Array(GEN.COLS)
  const blockStarts: number[] = []
  let n = 0
  for (const bi of order) {
    const segs = BLOCKS[bi].segs
    const len = segs.reduce((a, [f, t]) => a + t - f, 0)
    const coin = L()
    const flip = fixed ? !!fixed.flip[bi] : BLOCKS[bi].flip && coin < 0.5
    let o = 0
    for (const [f, t] of segs)
      for (let c = f; c < t; c++, o++) {
        colMap[c] = flip ? n + len - 1 - o : n + o
        flipped[c] = flip ? 1 : 0
      }
    blockStarts.push(n)
    n += len
  }
  // sky islands and the treasure valley: a new place every game
  const skyAt = fixed?.sky ?? 60 + Math.floor(L() * 430) // world column of board col 822
  const deepAt = fixed?.deep ?? 110 + Math.floor(L() * 500) // world column of board col 920
  const skyDx = skyAt - SKY.c0
  const deepDx = deepAt - DEEP.c0

  // where a board spot lands in the world (null = cut away)
  const place = (col: number, row: number): [number, number] | null => {
    if (col >= SKY.c0 && col < SKY.c1) return row >= SKY.r0 && row < SKY.r1 ? [col + skyDx, row] : null
    if (col >= DEEP.c0 && col < DEEP.c1) return row >= DEEP.r0 && row < DEEP.r1 ? [col + deepDx, row + DEEP.dy] : null
    const c = col >= 0 && col < GEN.COLS ? colMap[col] : -1
    return c >= 0 ? [c, row + DY] : null
  }
  const isFlipped = (col: number) => col >= 0 && col < GEN.COLS && flipped[col] === 1
  /** a board x (px) → world x (px), mirrored inside a flipped block */
  const placeX = (x: number, nc: number) => {
    const col = Math.floor(x / 50)
    const frac = x - col * 50
    return nc * 50 + (isFlipped(col) ? 50 - frac : frac)
  }

  // 1. the main strip
  for (let c = 0; c < GEN.COLS; c++) {
    const nc = colMap[c]
    if (nc < 0) continue
    for (let r = 0; r < GEN.ROWS; r++) {
      tiles[r + DY][nc] = b.tiles[r][c]
      back[r + DY][nc] = b.back[r][c]
    }
    surface[nc] = b.surface[c] + DY
  }
  // 2. sky islands (only what floats: islands, clouds, steps)
  for (let c = SKY.c0; c < SKY.c1; c++)
    for (let r = SKY.r0; r < SKY.r1; r++) {
      if (b.tiles[r][c] >= 0) set(r, c + skyDx, b.tiles[r][c])
    }
  // 3. treasure valley: a cavern carved deep underground, the valley inside
  for (let c = DEEP.c0; c < DEEP.c1; c++)
    for (let r = DEEP.r0; r < DEEP.r1; r++) {
      const [nc, nr] = [c + deepDx, r + DEEP.dy]
      carve(nr, nc) // cave wall behind everything (also behind planks and islands)
      if (b.tiles[r][c] >= 0) set(nr, nc, b.tiles[r][c])
      if (b.back[r][c] >= 0) back[nr][nc] = b.back[r][c]
    }

  // 4. move everything else the same way (mirrored inside flipped blocks)
  const water: Water[] = []
  const lava: Water[] = []
  const waterfalls: Waterfall[] = []
  const doors: Door[] = []
  for (const [from, to] of [
    [b.water, water],
    [b.lava, lava],
  ] as const)
    for (const q of from) {
      const p = place(q.col, q.row)
      if (p) to.push({ ...q, col: isFlipped(q.col) ? p[0] - q.cols + 1 : p[0], row: p[1] })
    }
  for (const f of b.waterfalls) {
    const p = place(f.col, f.topRow)
    const q = place(f.col, f.bottomRow)
    // a waterfall is 2 columns wide
    if (p && q) waterfalls.push({ col: isFlipped(f.col) ? p[0] - 1 : p[0], topRow: p[1], bottomRow: q[1] })
  }
  for (const d of b.doors) {
    const p = place(d.col, d.row)
    if (p) doors.push({ ...d, col: p[0], row: p[1] })
  }
  const coins: { x: number; y: number }[] = []
  for (const c of b.coins) {
    const p = place(Math.floor(c.x / 50), Math.floor(c.y / 50))
    if (p) coins.push({ x: placeX(c.x, p[0]), y: c.y + (p[1] - Math.floor(c.y / 50)) * 50 })
  }
  const decos: Deco[][] = Array.from({ length: CHUNKS_X * CHUNKS_Y }, () => [])
  for (const d of b.decos) {
    // decorations stand on y: look at the tile just above their foot
    const col = Math.floor(d.x / 50)
    const row = Math.ceil(d.y / 50) - 1
    const p = place(col, row)
    if (!p) continue
    const nd = { ...d, x: placeX(d.x, p[0]), y: d.y + (p[1] - row) * 50, flip: isFlipped(col) ? !d.flip : d.flip }
    decos[chunkOf(nd.x, nd.y - 1)].push(nd)
  }

  // 5. where two areas meet at very different heights: plank steps up the side
  const stand3 = (r: number, c0: number) => {
    for (let c = c0; c < c0 + 3; c++) if (!inW(r, c) || tiles[r][c] >= 0 || tiles[r - 1][c] >= 0 || tiles[r - 2][c] >= 0) return false
    return true
  }
  for (const x of blockStarts.slice(1)) {
    const a = surface[x - 1]
    const bb = surface[x]
    if (Math.abs(a - bb) <= 3) continue
    const lowRight = bb > a
    const hi = Math.min(a, bb)
    const lo = Math.max(a, bb)
    let j = 0
    for (let r = hi + 3; r < lo - 1; r += 3, j++) {
      const near = lowRight ? x : x - 3
      const far = lowRight ? x + 3 : x - 6
      const c0 = j % 2 === 0 ? near : far
      if (stand3(r, c0)) for (let c = c0; c < c0 + 3; c++) set(r, c, T.PLANK)
    }
  }

  // 6. ways into the treasure valley: two sloping tunnels down from the surface
  const floorAt = (c: number, from: number) => {
    let r = from
    while (r < WORLD_ROWS - 2 && tiles[r][c] < 0) r++
    return r
  }
  /** a sloping tunnel 5 tiles high; the floor changes at most 1 row per column (jump up, walk down) */
  const tunnel = (c0: number, f0: number, c1: number, f1: number) => {
    const dir = c1 > c0 ? 1 : -1
    const steps = Math.abs(c1 - c0)
    for (let i = 0; i <= steps; i++) {
      const c = c0 + i * dir
      const f = Math.round(f0 + ((f1 - f0) * i) / steps)
      for (let r = f - 5; r < f; r++) carve(r, c)
      if (tiles[f][c] < 0 || ONE_WAY.has(tiles[f][c])) set(f, c, T.STONE)
    }
  }
  const pools = [...water, ...lava, ...waterfalls.map((f) => ({ col: f.col, cols: 2, row: f.topRow, rows: f.bottomRow - f.topRow }))]
  const blocked = (c: number, r0: number, r1: number) =>
    pools.some((q) => c >= q.col - 1 && c <= q.col + q.cols && r1 >= q.row - 1 && r0 <= q.row + q.rows) || doors.some((d) => Math.abs(d.col - c) <= 2 && r1 >= d.row - 1 && r0 <= d.row + d.rows)
  /** the valley floor at its edge column `vc` (the first ground below the cavern's top) */
  const valleyFloor = (vc: number) => floorAt(vc, DEEP.r0 + DEEP.dy)
  /** from the valley's edge column `vc`, find a surface spot `dir` (−1 left, +1 right) to slope down from */
  const ramp = (vc: number, dir: 1 | -1) => {
    const f1 = valleyFloor(vc)
    for (let d = 14; d < 260; d++) {
      const s = vc + dir * d
      if (s < 100 || s > WORLD_COLS - 3) break
      const f0 = surface[s]
      if (f1 - f0 > d || f1 - f0 < 8) continue
      let ok = true
      for (let i = 0; i <= d && ok; i++) {
        const f = Math.round(f0 + ((f1 - f0) * i) / d)
        ok = !blocked(s - dir * i, f - 6, f)
      }
      if (!ok) continue
      tunnel(s, f0, vc, f1)
      return true
    }
    return false
  }
  ramp(deepAt + 3, -1) || ramp(deepAt + 3, 1)
  ramp(deepAt + 76, 1) || ramp(deepAt + 76, -1)

  // 7. cloud steps up to the sky islands, at both ends: from just below the
  // lowest cloud on that side, down to where the ground is a jump away
  const skyTiles: [number, number][] = []
  for (let c = skyAt; c < skyAt + SKY.c1 - SKY.c0; c++) for (let r = SKY.r0; r < SKY.r1; r++) if (inW(r, c) && tiles[r][c] >= 0) skyTiles.push([r, c])
  const lowest = (side: -1 | 1) => {
    const edge = side < 0 ? Math.min(...skyTiles.map((t) => t[1])) : Math.max(...skyTiles.map((t) => t[1]))
    const near = skyTiles.filter((t) => Math.abs(t[1] - edge) < 25)
    const r = Math.max(...near.map((t) => t[0]))
    const cs = near.filter((t) => t[0] === r).map((t) => t[1])
    return { r, c: side < 0 ? Math.min(...cs) : Math.max(...cs) }
  }
  const cloudsDown = (r0: number, c0: number, dc: 1 | -1) => {
    const steps: [number, number][] = []
    for (let r = r0, c = c0; r < WORLD_ROWS - 4; r += 3, c += dc * 3) {
      if (c < 1 || c > WORLD_COLS - 4) return false
      if (!stand3(r, c)) return false
      steps.push([r, c])
      let g = WORLD_ROWS
      for (let cc = c; cc < c + 3; cc++) {
        let y = r + 1
        while (y < WORLD_ROWS && tiles[y][cc] < 0) y++
        g = Math.min(g, y)
      }
      if (g - r <= 4) break
    }
    for (const [r, c] of steps) for (let cc = c; cc < c + 3; cc++) set(r, cc, T.CLOUD)
    return true
  }
  const L0 = lowest(-1)
  const R0 = lowest(1)
  // outwards first; if a mountain is in the way, down underneath the islands instead
  cloudsDown(L0.r + 3, L0.c - 3, -1) || cloudsDown(L0.r + 3, L0.c + 1, 1)
  cloudsDown(R0.r + 3, R0.c + 1, 1) || cloudsDown(R0.r + 3, R0.c - 3, -1)

  // 8. the areas, left to right, for the sky colour, the map and the names
  const zones: (Zone & { rows?: [number, number] })[] = []
  const boardCol = new Int32Array(WORLD_COLS).fill(0)
  for (let c = 0; c < GEN.COLS; c++) if (colMap[c] >= 0) boardCol[colMap[c]] = c
  for (let c = 0; c < WORLD_COLS; c++) {
    const z = boardZone(boardCol[c])
    const last = zones[zones.length - 1]
    if (last && last.key === z.key) last.to = c + 1
    else zones.push({ key: z.key, from: c, to: c + 1, sky: z.sky })
  }
  const skyZ = boardZone(SKY.c0)
  const deepZ = boardZone(DEEP.c0)
  zones.push({ key: skyZ.key, from: Math.max(0, skyAt - 32), to: Math.min(WORLD_COLS, skyAt + 100), sky: skyZ.sky, rows: [0, 48] })
  zones.push({ key: deepZ.key, from: Math.max(0, deepAt - 10), to: Math.min(WORLD_COLS, deepAt + 90), sky: deepZ.sky, rows: [104, 160] })
  current = zones

  const spawnCol = 6
  return {
    tiles,
    back,
    surface,
    zones,
    water,
    waterfalls,
    lava,
    decos,
    coins,
    doors,
    spawn: { x: spawnCol * 50, y: (surface[spawnCol] - 2) * 50 },
  }
}
