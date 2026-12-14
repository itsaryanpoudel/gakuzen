// The layered later areas (river gorge → treasure valley), built the same
// way as the first areas: cliffs with caves inside, floating islands, rope
// bridges, waterfalls into lakes, ruins, lava under the castle and gold
// coins everywhere. Deterministic plain data (no Phaser).

import { GEN, T, TILE } from '../constants'
const BASE_ROW = GEN.BASE_ROW
import { kit, type Ctx } from './layered'

/** surface row overrides for the later areas [from, to, row] */
export const LAYERED2: [number, number, number][] = [
  [500, 516, BASE_ROW - 3],
  [516, 540, BASE_ROW - 12], // crystal mesa (tunnel through it)
  [540, 548, BASE_ROW - 3],
  [548, 566, BASE_ROW - 15], // tall mesa (cavern + shaft to the top)
  [566, 580, BASE_ROW - 3],
]

export function buildLayered2(k: Ctx) {
  const { set, setBack, surface, waterfalls, addDeco } = k
  const { B, hollow, dig, fill, planks, bridge, island, coinRow, coinArc, vine, lake, lavaPit } = kit(k)
  const deco = (kind: Parameters<typeof addDeco>[0], col: number, row: number, o: Parameters<typeof addDeco>[2] = {}) =>
    addDeco(kind, col, { y: row * TILE, flip: false, ...o })

  // ================= River gorge (300–360) =================
  // cave inside the left cliff (shaft from the top)
  hollow(B - 8, B - 7, 304, 305)
  hollow(B - 6, B - 2, 302, 315)
  planks(B - 5, 304, 1) // 1 wide: you can drop past it into the cave
  planks(B - 3, 306, 3)
  for (const c of [303, 314]) deco('torch', c, B - 1)
  for (const c of [309, 312]) deco('crystal', c, B - 1, { scale: 0.8 })
  coinRow(307, 7, B - 1)
  // ledges up the left gorge wall, stepping stones across the river
  planks(B - 2, 319, 2)
  planks(B - 5, 318, 2)
  for (const c of [322, 329, 335]) fill(B, B + 5, c, c + 1, T.ROCK)
  fill(B - 1, B + 5, 338, 339, T.ROCK)
  coinArc(323, 7, B, 1.6)
  coinArc(330, 6, B, 1.6)
  // cave behind the waterfall (enter from the stones), shaft up to the plateau
  hollow(B - 6, B - 2, 342, 353)
  hollow(B - 8, B - 7, 350, 351)
  planks(B - 5, 350, 1) // 1 wide: you can drop past it into the cave
  planks(B - 3, 347, 3)
  for (const c of [344, 352]) deco('torch', c, B - 1)
  deco('crystal', 346, B - 1, { scale: 1.1 })
  coinRow(343, 4, B - 1)
  // rope rails on the bridge, a floating island above it
  for (let c = 316; c < 344; c += 1) addDeco('rail', c, { y: (B - 9) * TILE + 4, flip: false })
  planks(B - 12, 320, 3)
  planks(B - 15, 323, 3)
  island(326, B - 17, 10)
  deco('sakura', 330, B - 17, { scale: 0.85 })
  coinRow(327, 8, B - 17)
  vine(317.6, B - 8, 0.9)

  // ================= Mountains (360–500) =================
  // a tunnel straight through the mountains at valley level, with caverns
  for (let c = 360; c < 500; c++) {
    if (surface[c] >= B - 12) {
      // low ground: cut a flat path and a cliff face at the tunnel mouth
      if (surface[c] < B - 8) dig(surface[c], B - 9, c, c)
      set(B - 8, c, T.GRASS)
      surface[c] = B - 8
    } else hollow(B - 11, B - 9, c, c)
  }
  const cavern = (cc: number, r0: number, r1: number, half: number) => {
    const mid = (r0 + r1) / 2
    const h = (r1 - r0) / 2
    for (let r = r0; r <= r1; r++) {
      const w = Math.round(half * Math.sqrt(Math.max(0, 1 - ((r - mid) / (h + 0.5)) ** 2)))
      for (let c = cc - w; c <= cc + w; c++) if (r > surface[c] + 1) hollow(r, r, c, c)
    }
  }
  cavern(400, B - 22, B - 9, 9)
  planks(B - 12, 395, 3)
  planks(B - 15, 401, 3)
  planks(B - 18, 396, 3)
  coinRow(395, 3, B - 12)
  coinRow(401, 3, B - 15)
  coinRow(396, 3, B - 18)
  for (const c of [393, 404, 407]) deco('crystal', c, B - 8, { scale: 0.9 + k.R() * 0.6 })
  deco('torch', 398, B - 8)
  // second cavern: underground waterfall into a hidden pool
  cavern(462, B - 20, B - 9, 8)
  hollow(B - 8, B - 6, 458, 466)
  for (let c = 458; c <= 466; c++) setBack(B - 6, c, T.CAVE_WALL)
  k.water.push({ col: 458, row: B - 8, cols: 9, rows: 3 })
  waterfalls.push({ col: 461, topRow: B - 19, bottomRow: B - 8 })
  planks(B - 12, 455, 3)
  planks(B - 15, 467, 3)
  coinArc(457, 11, B - 8, 2)
  for (const c of [456, 469]) deco('crystal', c, B - 8, { scale: 1.2 })
  for (let c = 366; c < 498; c += 22) coinRow(c, 4, B - 8)
  for (const c of [374, 430, 490]) deco('torch', c, B - 8)
  // up top: watchtower on the first peak, a mountain lake in the far valley
  deco('watchtower', 383, surface[383], { scale: 0.9 })
  const lt = lake(448, 458, 2)
  coinArc(448, 11, lt, 2.4)

  // ================= Crystal caves (500–600) =================
  // crystal mesa: stairs up, a tunnel through it, ruins on top
  planks(B - 6, 500, 3) // step back up into the mountain tunnel
  planks(B - 6, 512, 3)
  planks(B - 9, 509, 3)
  hollow(B - 7, B - 4, 516, 539)
  k.doors.push({ col: 516, row: B - 7, rows: 4 }) // Kanji door: tunnel shortcut (the stairs go over the top)
  for (const c of [519, 528, 537]) deco('torch', c, B - 3)
  for (const c of [522, 525, 532, 535]) deco('crystal', c, B - 3, { scale: 0.7 + k.R() * 0.8 })
  coinRow(518, 20, B - 3)
  // short pillars: a doorway 2 tiles high under them, so you can walk into the ruin
  for (let r = B - 16; r <= B - 15; r++) {
    set(r, 524, T.RUIN)
    set(r, 530, T.RUIN)
  }
  for (let c = 523; c <= 531; c++) set(B - 17, c, T.RUIN)
  coinRow(524, 7, B - 17)
  vine(515.6, B - 12, 1)
  // tall mesa: cavern with ledges and a shaft out of the top
  hollow(B - 6, B - 4, 548, 549)
  hollow(B - 6, B - 4, 564, 565) // way back through from the right
  hollow(B - 12, B - 4, 550, 563)
  hollow(B - 15, B - 13, 556, 557)
  planks(B - 6, 551, 3)
  planks(B - 9, 553, 3)
  planks(B - 12, 556, 2)
  coinRow(551, 3, B - 6)
  coinRow(553, 3, B - 9)
  for (const c of [552, 559, 562]) deco('crystal', c, B - 3, { scale: 0.9 + k.R() * 0.6 })
  deco('torch', 561, B - 3)
  // floating crystal island above the tall mesa
  planks(B - 18, 561, 3)
  island(551, B - 22, 9)
  for (const c of [553, 557]) deco('crystal', c, B - 22, { scale: 1.1 })
  coinRow(552, 7, B - 22)
  vine(566.4, B - 15, 1.2)
  // gold in the deep caverns
  for (const [cc, cr, rad] of [
    [540, 66, 6],
    [585, 69, 5],
    [640, 67, 7],
  ]) {
    coinArc(cc - 6, 12, cr + rad + 1, 2)
    for (const dx of [-8, 3, 9]) deco('crystal', cc + dx, cr + rad + 1, { scale: 0.8 + k.R() * 0.7 })
  }

  // ================= Harbor (600–700) =================
  // walk the rooftops: rope bridges between the houses
  planks(B - 2, 607, 3)
  bridge(B - 4, 618, 626)
  bridge(B - 4, 634, 644)
  bridge(B - 4, 652, 660)
  coinRow(619, 8, B - 4)
  coinRow(636, 8, B - 4)
  coinRow(653, 8, B - 4)
  // windmill island above the town
  planks(B - 7, 626, 3)
  planks(B - 10, 629, 3)
  island(632, B - 12, 12)
  deco('windmill', 638, B - 12)
  coinArc(633, 10, B - 12, 1.6)
  // lighthouse on the rocks, then the sea with a long pier to the castle
  fill(B - 3, B - 1, 675, 681, T.ROCK)
  deco('watchtower', 678, B - 3, { scale: 1.15 })
  lake(689, 698, 4)
  bridge(B - 1, 686, 699)
  coinRow(688, 11, B - 1)
  for (const c of [691, 696]) addDeco('boat', c, { y: B * TILE + 22, flip: c > 693 })

  // ================= Castle (700–820) =================
  // lava moat after the castle, with a ruined pillar to hop on
  lavaPit(809, 811, B - 2, 3)
  lavaPit(814, 816, B - 2, 3)
  fill(B - 3, B, 812, 813, T.RUIN)
  coinArc(808, 10, B - 3, 2.5)
  // lava cave under the castle: gaps in the secret tunnel floor
  for (const c0 of [758, 770, 782]) {
    hollow(61, 63, c0 - 2, c0 + 5)
    lavaPit(c0, c0 + 3, 67, 3, true)
    coinArc(c0 - 1, 6, 64, 2)
  }
  // the hidden room: treasure glow
  for (const c of [792, 797, 802]) deco('crystal', c, 67, { scale: 1.3 })
  for (const c of [790, 805]) deco('torch', c, 67)
  coinRow(793, 11, 67)

  // ================= Sky islands (820–920) =================
  island(840, 30, 12)
  deco('windmill', 846, 30, { scale: 0.9 })
  coinRow(841, 10, 30)
  island(864, 18, 12)
  deco('torii', 869.5, 18, { scale: 0.8 })
  deco('sakura', 873, 18, { scale: 0.9 })
  coinRow(865, 10, 18)
  // steps up the left side of the high island (the clouds pass under it)
  planks(25, 858, 3)
  planks(22, 860, 3)
  planks(19, 861, 3)
  island(894, 26, 10)
  deco('watchtower', 899, 26, { scale: 0.8 })
  coinRow(895, 8, 26)
  // a waterfall pours off the high island into a lake below
  const sl = lake(865, 874, 2)
  waterfalls.push({ col: 869, topRow: 22, bottomRow: sl })
  coinArc(865, 10, sl, 2)

  // ================= Treasure valley (920–1000) =================
  // island above the lake (from the hidden stone ledge), with a waterfall
  const L = surface[948] - 13
  planks(L - 3, 954, 3)
  island(957, L - 5, 12)
  deco('sakura', 963, L - 5, { scale: 1 })
  coinRow(958, 10, L - 5)
  waterfalls.push({ col: 965, topRow: L, bottomRow: k.water.find((q) => q.col === 960)!.row })
  // the ruined temple: pillars, a stepped roof, crystals on top
  let R = 99
  for (let c = 980; c <= 997; c++) R = Math.min(R, surface[c] - 7)
  // pillars stop 3 tiles above the ground (arches), so you can walk through the temple
  for (const c of [981, 986, 991, 996]) for (let r = R + 1; r < surface[c] - 3; r++) set(r, c, T.RUIN)
  for (let c = 980; c <= 997; c++) {
    set(R, c, T.RUIN)
    for (let r = R + 1; r < surface[c]; r++) if (![981, 986, 991, 996].includes(c) || r >= surface[c] - 3) setBack(r, c, T.BRICK_WALL)
  }
  for (let c = 984; c <= 993; c++) set(R - 3, c, T.RUIN)
  for (let c = 987; c <= 990; c++) set(R - 5, c, T.RUIN)
  planks(R + 4, 976, 3)
  planks(R + 1, 977, 3)
  for (const c of [987.5, 989.5]) deco('crystal', c, R - 5, { scale: 1.5 })
  for (const c of [983, 989, 994]) deco('torch', c, surface[c])
  coinRow(981, 16, R)
  coinRow(984, 10, R - 3)
}
