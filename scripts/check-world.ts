// Game World check: can a hero reach every chest, and get home from everywhere?
// Run: npx tsx scripts/check-world.ts   (exits with 1 if it finds a problem)
//
// Model (a little generous, so a "problem" here is a real one): the hero is 2 tiles
// tall, jumps up to 4 tiles and drifts up to 5 tiles sideways in the air, falls
// straight down, swims freely in water (jumping 3 tiles from the top of the water,
// 1 tile from deeper down) and never steps into lava.
import { generateWorld } from '../src/game/world/generate'
import { placeChests } from '../src/game/world/chests'
import { ONE_WAY } from '../src/game/constants'

const JUMP = 4
const RUN = 5
const w = generateWorld(7)
const H = w.tiles.length
const W = w.tiles[0].length
const grid = (rs: { col: number; row: number; cols: number; rows: number }[]) => {
  const g = new Uint8Array(H * W)
  for (const q of rs)
    for (let r = Math.max(0, q.row); r < Math.min(H, q.row + q.rows); r++)
      for (let c = Math.max(0, q.col); c < Math.min(W, q.col + q.cols); c++) g[r * W + c] = 1
  return g
}
const water = grid(w.water)
// Kanji doors: walls when going out (every chest must be reachable without
// answering), open on the way home (from the far side they open by themselves)
let doorsShut = true
const doors = grid(w.doors.map((d) => ({ col: d.col, row: d.row, cols: 1, rows: d.rows })))
const lava = grid(w.lava)
const id = (r: number, c: number) => r * W + c
const tile = (r: number, c: number) => (r < 0 ? -1 : r >= H || c < 0 || c >= W ? 99 : w.tiles[r][c])
const solid = (r: number, c: number) => (tile(r, c) >= 0 && !ONE_WAY.has(tile(r, c))) || (doorsShut && r >= 0 && r < H && c >= 0 && c < W && doors[id(r, c)] === 1)
const free = (r: number, c: number) => !solid(r, c) && !(r >= 0 && r < H && lava[id(r, c)])
const wet = (r: number, c: number) => r >= 0 && r < H && c >= 0 && c < W && water[id(r, c)] === 1
const fits = (r: number, c: number) => free(r, c) && free(r - 1, c)
const stands = (r: number, c: number) => fits(r, c) && (solid(r + 1, c) || ONE_WAY.has(tile(r + 1, c)))
const fall = (r: number, c: number) => {
  for (let y = r; y < H; y++) {
    if (!fits(y, c)) return -1
    if (wet(y, c) || stands(y, c)) return id(y, c)
  }
  return -1
}

// every move from every spot where the hero can stand or swim
const buildEdges = () => {
const edges: number[][] = Array.from({ length: H * W }, () => [])
for (let r = 1; r < H - 1; r++)
  for (let c = 0; c < W; c++) {
    const swim = fits(r, c) && wet(r, c)
    if (!stands(r, c) && !swim) continue
    const from = id(r, c)
    const add = (n: number) => n >= 0 && n !== from && edges[from].push(n)
    if (swim)
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]])
        if (fits(r + dr, c + dc)) add(wet(r + dr, c + dc) ? id(r + dr, c + dc) : fall(r + dr, c + dc))
    const seen = new Set<number>()
    const q: [number, number, number, number][] = [[r, c, 0, 0]]
    while (q.length) {
      const [ar, ac, up, side] = q.pop()!
      const k = id(ar, ac) * 64 + up * 8 + side
      if (seen.has(k)) continue
      seen.add(k)
      add(fall(ar, ac))
      if (up < (swim ? (wet(r - 1, c) ? 1 : 3) : JUMP) && fits(ar - 1, ac)) q.push([ar - 1, ac, up + 1, side])
      if (side < RUN) for (const s of [-1, 1]) if (fits(ar, ac + s)) q.push([ar, ac + s, up, side + 1])
    }
  }
return edges
}

const flood = (start: number, adj: number[][]) => {
  const seen = new Uint8Array(H * W)
  const q = [start]
  seen[start] = 1
  while (q.length) for (const m of adj[q.pop()!]) if (!seen[m]) (seen[m] = 1), q.push(m)
  return seen
}
const sc = Math.floor(w.spawn.x / 50)
let start = -1
for (let r = Math.floor(w.spawn.y / 50) - 2; r < H && start < 0; r++) if (stands(r, sc)) start = id(r, sc)
const reach = flood(start, buildEdges())
doorsShut = false
const back: number[][] = Array.from({ length: H * W }, () => [])
buildEdges().forEach((es, n) => es.forEach((m) => back[m].push(n)))
const home = flood(start, back)

let bad = 0
const traps = new Map<number, string>()
for (let n = 0; n < H * W; n++)
  if (reach[n] && !home[n]) traps.set(Math.floor((n % W) / 10), `x=${(n % W) * 50} row ${Math.floor(n / W)}`)
for (const v of traps.values()) console.log('STUCK: you can get here but not back:', v), bad++
for (const s of placeChests(w, 7)) {
  const c = Math.floor(s.x / 50)
  const r = Math.floor((s.y - 1) / 50)
  if (![c - 1, c, c + 1].some((cc) => reach[id(r, cc)])) console.log('CHEST out of reach:', `x=${s.x} y=${s.y}`), bad++
}
console.log(bad ? `${bad} problem(s)` : `OK: ${reach.reduce((a, b) => a + b, 0)} spots reachable, no traps, every chest reachable`)
process.exit(bad ? 1 : 0)
