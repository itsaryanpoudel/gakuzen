// Builds the whole Game World as plain data (tiles, water, decorations,
// zones). Deterministic: the same seed always gives the same world, so every
// player in a room sees exactly the same map. No Phaser here.

import { BASE_ROW, CHUNK_COLS, T, WORLD_COLS, WORLD_ROWS, type ZoneKey } from '../constants'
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

export interface WorldData {
  tiles: number[][] // [row][col] solid / one-way layer
  back: number[][] // [row][col] background layer (no collision)
  surface: number[] // surface row per column (top of the ground)
  zones: Zone[]
  water: Water[]
  waterfalls: Waterfall[]
  /** lava pits: touching one sends you back to where you last stood */
  lava: Water[]
  decos: Deco[][] // per chunk
  /** gold coins: centre positions, world px */
  coins: { x: number; y: number }[]
  doors: Door[]
  spawn: { x: number; y: number }
}

export const ZONES: Zone[] = [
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

export function zoneAt(col: number): Zone {
  return ZONES.find((z) => col >= z.from && col < z.to) ?? ZONES[ZONES.length - 1]
}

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

export function generateWorld(seed = 7): WorldData {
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
    for (let r = surface[c0] + 3; r < bottom; r += 3) {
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
  const decos: Deco[][] = Array.from({ length: Math.ceil(WORLD_COLS / CHUNK_COLS) }, () => [])
  const addDeco = (kind: DecoKind, col: number, opts: Partial<Deco> = {}) => {
    const c = Math.max(0, Math.min(WORLD_COLS - 1, Math.floor(col)))
    const d: Deco = { kind, x: col * 50 + 25, y: surface[c] * 50, scale: 1, flip: R() < 0.5, ...opts }
    decos[Math.floor(c / CHUNK_COLS)].push(d)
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
    if (r < WORLD_ROWS - 3) decos[Math.floor(c / CHUNK_COLS)].push({ kind: 'torch', x: c * 50 + 25, y: r * 50, scale: 1, flip: false })
  }

  return {
    tiles,
    back,
    surface,
    zones: ZONES,
    water,
    waterfalls,
    lava,
    decos,
    coins,
    doors,
    spawn: { x: 6 * 50, y: (surface[6] - 2) * 50 },
  }
}
