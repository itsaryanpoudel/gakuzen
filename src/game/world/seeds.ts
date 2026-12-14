// Map seeds that passed scripts/check-world.ts (every chest reachable, no
// place you can get into but not back out of). Made by
//   npx tsx scripts/check-world.ts --pick 150
// — run it again after changing anything in src/game/world. 713 tried.
export const MAP_SEEDS = [
  3, 16, 17, 20, 21, 26, 27, 28, 29, 38, 47, 50,
  51, 52, 66, 71, 74, 76, 79, 84, 86, 88, 89, 99,
  104, 109, 111, 113, 116, 127, 129, 133, 137, 140, 144, 151,
  152, 153, 157, 160, 168, 169, 174, 175, 177, 183, 184, 209,
  212, 214, 216, 225, 226, 242, 252, 261, 269, 272, 274, 275,
  277, 278, 283, 290, 308, 319, 324, 326, 327, 330, 342, 343,
  346, 351, 358, 359, 362, 365, 368, 377, 384, 385, 387, 392,
  393, 394, 395, 397, 411, 417, 435, 438, 440, 455, 461, 465,
  472, 477, 479, 487, 489, 497, 500, 505, 507, 510, 512, 515,
  517, 518, 521, 529, 531, 534, 535, 541, 542, 553, 555, 563,
  564, 566, 569, 570, 574, 582, 586, 590, 598, 600, 609, 615,
  619, 620, 621, 623, 628, 633, 651, 652, 654, 661, 662, 676,
  679, 687, 688, 698, 703, 713,
]

/** any whole number (a random one, or a race room's seed) → one of the checked maps */
export function mapSeedFor(n: number): number {
  return MAP_SEEDS[Math.abs(Math.floor(n)) % MAP_SEEDS.length]
}
