// Game World check: can a hero reach every chest, and get home from everywhere?
// Run: npx tsx scripts/check-world.ts [seeds…]   (exits with 1 if it finds a problem)
// The map is different for every seed (areas shuffled and flipped), so by
// default it checks seed 7 plus 60 more; `SEEDS=300` checks 300.
//
// Model (a little generous, so a "problem" here is a real one): the hero is 2 tiles
// tall, jumps up to 4 tiles and drifts up to 5 tiles sideways in the air, falls
// straight down, swims freely in water (jumping 3 tiles from the top of the water,
// 1 tile from deeper down) and never steps into lava.
import { generateWorld } from '../src/game/world/generate'
import { placeChests } from '../src/game/world/chests'
import { placeGates } from '../src/game/world/gates'
import { ONE_WAY } from '../src/game/constants'
import { writeFileSync } from 'node:fs'

/** debug: a picture of the map (PPM): grey = rock, green = reachable, red = trap */
function dump(seed: number, w: ReturnType<typeof generateWorld>, reach: Uint8Array, home: Uint8Array, H: number, W: number) {
  const px = Buffer.alloc(W * H * 3)
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const i = (r * W + c) * 3
      const t = w.tiles[r][c]
      let col = t >= 0 ? (ONE_WAY.has(t) ? [200, 150, 60] : [90, 90, 100]) : [190, 220, 250]
      if (reach[r * W + c]) col = home[r * W + c] ? [40, 200, 60] : [230, 30, 30]
      px.set(col, i)
    }
  for (const q of w.water) for (let r = q.row; r < q.row + q.rows; r++) for (let c = q.col; c < q.col + q.cols; c++) if (r < H && c < W && !reach[r * W + c]) px.set([40, 90, 230], (r * W + c) * 3)
  writeFileSync(`${process.env.MAPPNG}/map-${seed}.ppm`, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), px]))
}

const JUMP = 4
const RUN = 5
function check(seed: number): number {
  const w = generateWorld(seed, process.env.LAYOUT ? JSON.parse(process.env.LAYOUT) : undefined)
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
  let doorsShut = true as boolean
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

  if (process.env.MAPPNG) dump(seed, w, reach, home, H, W)
  let bad = 0
  const traps = new Map<number, string>()
  for (let n = 0; n < H * W; n++)
    if (reach[n] && !home[n]) traps.set(Math.floor((n % W) / 10), `x=${(n % W) * 50} row ${Math.floor(n / W)}`)
  for (const v of traps.values()) console.log(`seed ${seed} STUCK: you can get here but not back:`, v), bad++
  for (const s of placeChests(w, seed)) {
    const c = Math.floor(s.x / 50)
    const r = Math.floor((s.y - 1) / 50)
    if (![c - 1, c, c + 1].some((cc) => reach[id(r, cc)])) console.log(`seed ${seed} CHEST out of reach:`, `x=${s.x} y=${s.y}`), bad++
  }
  // ⛩️ the 4 Energy Gates: on reachable ground, away from the start
  const gates = placeGates(w)
  for (const g of gates) {
    const r = Math.floor((g.y - 1) / 50)
    if (![g.col - 1, g.col, g.col + 1].some((cc) => reach[id(r, cc)])) console.log(`seed ${seed} GATE out of reach:`, g.key, `x=${g.x} y=${g.y}`), bad++
  }
  if (new Set(gates.map((g) => g.col)).size !== 4) console.log(`seed ${seed} GATES overlap`), bad++
  if (bad) console.log(`seed ${seed}: ${bad} problem(s)`)
  return bad
}

// `--pick N`: try seeds from 1 up and keep the first N maps that pass, into
// src/game/world/seeds.ts (the only maps the game uses). Run it again after
// changing anything in src/game/world.
const pick = process.argv.indexOf('--pick')
if (pick >= 0) {
  const want = Number(process.argv[pick + 1] ?? 120)
  const good: number[] = []
  const quiet = console.log
  let tried = 0
  for (let seed = 1; good.length < want; seed++) {
    tried++
    console.log = () => {}
    const bad = check(seed)
    console.log = quiet
    if (!bad) good.push(seed)
    if (tried % 50 === 0) quiet(`tried ${tried}, kept ${good.length}`)
  }
  const lines = []
  for (let i = 0; i < good.length; i += 12) lines.push('  ' + good.slice(i, i + 12).join(', ') + ',')
  writeFileSync(
    'src/game/world/seeds.ts', // run from the project folder
    `// Map seeds that passed scripts/check-world.ts (every chest reachable, no\n// place you can get into but not back out of). Made by\n//   npx tsx scripts/check-world.ts --pick ${want}\n// — run it again after changing anything in src/game/world. ${tried} tried.\nexport const MAP_SEEDS = [\n${lines.join('\n')}\n]\n\n/** any whole number (a random one, or a race room's seed) → one of the checked maps */\nexport function mapSeedFor(n: number): number {\n  return MAP_SEEDS[Math.abs(Math.floor(n)) % MAP_SEEDS.length]\n}\n`,
  )
  quiet(`kept ${good.length} of ${tried} maps → src/game/world/seeds.ts`)
  process.exit(0)
}

const args = process.argv.slice(2).map(Number).filter((x) => Number.isFinite(x))
let seeds: number[]
if (args.length) seeds = args
else {
  // every checked map the game can use (or 60 random ones before there is a list)
  let list: number[] = []
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    list = require('../src/game/world/seeds').MAP_SEEDS
  } catch {}
  seeds = list.length ? list : [7, ...Array.from({ length: Number(process.env.SEEDS ?? 60) }, (_, i) => 1000 + i * 7919)]
}
let failed = 0
for (const seed of seeds) if (check(seed)) failed++
console.log(failed ? `${failed} of ${seeds.length} maps have problems` : `OK: ${seeds.length} maps, no traps, every chest and gate reachable`)
process.exit(failed ? 1 : 0)
