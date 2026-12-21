// Game World: shared sizes and numbers. Pure data — safe to import anywhere
// (no Phaser here, so the server can read it too).

/** One tile is 50 × 50 world pixels. */
export const TILE = 50
/** The world is 35,000 × 8,000 pixels = 700 × 160 tiles. */
export const WORLD_COLS = 700
export const WORLD_ROWS = 160
export const WORLD_W = WORLD_COLS * TILE
export const WORLD_H = WORLD_ROWS * TILE
/** Decorations are created/destroyed per chunk of 20 columns × 20 rows (1,000 × 1,000 px). */
export const CHUNK_COLS = 20
export const CHUNK_ROWS = 20
/** Ground level (row of the surface) in flat places. */
export const BASE_ROW = 96
/**
 * The areas are first built on a long "drawing board" (1,000 × 120 tiles,
 * ground at row 56), then cut and stacked into the real world: the sky
 * islands go up into the sky, the treasure valley deep underground.
 */
export const GEN = { COLS: 1000, ROWS: 120, BASE_ROW: 56 } as const

/** Tile numbers in the tileset (0 = nothing). */
export const T = {
  EMPTY: -1,
  GRASS: 0,
  DIRT: 1,
  STONE: 2,
  SNOW: 3,
  PLANK: 4, // one-way (stand on top, jump through from below)
  BRICK: 5,
  CLOUD: 6, // one-way
  SAND: 7,
  BEDROCK: 8,
  CAVE_WALL: 9, // background only (behind caves)
  BRICK_WALL: 10, // background only (inside the castle)
  ROOF: 11, // one-way (house roofs)
  ROCK: 12, // cliff rock with moss (layered areas)
  RUIN: 13, // old mossy stone bricks
  ROCK2: 14, // darker cliff rock (mixed in so walls don't repeat)
} as const
export const TILE_COUNT = 15
export const ONE_WAY = new Set<number>([T.PLANK, T.CLOUD, T.ROOF])

/** Player movement (pixels / second). */
export const PLAYER = {
  speed: 340,
  accel: 2600,
  jump: 760, // ≈ 4 tiles high
  gravity: 1500,
  maxFall: 1100,
  coyoteMs: 110,
  bufferMs: 130,
}

export type ZoneKey =
  | 'village'
  | 'farm'
  | 'forest'
  | 'river'
  | 'mountains'
  | 'caves'
  | 'harbor'
  | 'castle'
  | 'sky'
  | 'treasure'

/** The 20 playable heroes (all original designs, same size and 30-frame
 *  animation set; each throws its own-looking magic ball at the same speed). */
export const HERO_KINDS = [
  'explorer', 'ninja', 'robot', 'fox', 'bunny', 'panda', 'dragon', 'sea', 'sakura', 'cat',
  'owl', 'pirate', 'astro', 'witch', 'tanuki', 'knight', 'cloud', 'desert', 'bee', 'dino',
] as const
export type HeroKind = (typeof HERO_KINDS)[number]
/** The 4 heroes the race database knows (migration 0048); the others race as
 *  their nearest one there and show their own look over the live channel. */
export type RaceHero = 'explorer' | 'ninja' | 'robot' | 'fox'
/** The race database (0048) only knows 4 heroes, so each hero races as the
 *  closest of them; the real hero is sent with the moves. */
const RACE_BASE: Partial<Record<HeroKind, RaceHero>> = {
  ninja: 'ninja', sea: 'ninja', sakura: 'ninja', witch: 'ninja', bee: 'ninja',
  robot: 'robot', astro: 'robot', knight: 'robot',
  fox: 'fox', bunny: 'fox', panda: 'fox', cat: 'fox', owl: 'fox', tanuki: 'fox',
}
export const raceBase = (k: HeroKind): RaceHero => RACE_BASE[k] ?? 'explorer'

/** Labels the page passes in (translated). */
/** boss numbers (one boss per round, rounds 1–10) */
export type BossNo = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
export type GameLabels = Record<`zone_${ZoneKey}`, string> &
  Record<`hero_${HeroKind}` | `magic_${HeroKind}`, string> &
  Record<`boss_${BossNo}` | `bossAtk_${BossNo}`, string> & Record<`gate_${'fire' | 'water' | 'forest' | 'thunder'}`, string> & Partial<Record<`theme_${string}`, string>> & {
  underground: string
  help: string
  backpack: string
  backpackEmpty: string
  gateSealed: string
  gateOpen: string // {g}
  guardDown: string
  lastChance: string
  heroDown: string
  doorOpen: string
  jutsuWait: string
  jutsuStyle: string
  jutsuDash: string
  jutsuSmoke: string
  jutsuLog: string
  jutsuLeaves: string
  jutsuShadow: string
  warpHome: string
  round: string // {n}
  findWords: string
  /** under the big Round card when a new round starts */
  roundGo: string
  bagFull: string
  tapToDrop: string
  quest: string
  fillTitle: string
  fillHelp: string
  close: string
  roundDone: string
  nextRound: string
  goDoor: string
  questStep1: string
  questStep2: string // {n}
  questStep3: string
  questFound: string
  questGo: string
  menuTitle: string
  start: string
  /** 💾 saved solo game (0054) */
  continueGame: string // {n}
  newGame: string
  startOverTitle: string
  startOverHelp: string
  startOverYes: string
  startOverNo: string
  resumed: string
  multiplayer: string
  comingSoon: string
  settings: string
  howTo: string
  backGakuzen: string
  sound: string
  on: string
  off: string
  music: string
  controls: string
  easy: string
  normal: string
  easyHelp: string
  how1: string
  how2: string
  how3: string
  how4: string
  map: string
  youAreHere: string
  worldView: string
  worldTap: string
  lockTitle: string
  themeToday: string
  chestInside: string
  chestTapOpen: string
  chestFound: string
  putInBag: string
  leaveIt: string
  bagFullStep1: string
  bagFullStep2: string
  threwAway: string
  lockAsk: string
  lockWrong: string
  iceTitle: string
  iceWrong: string
  iceFree: string
  doorTitle: string
  lockWait: string
  oniGuard: string
  oniCaught: string
  guardCaught: string
  bossComing: string
  bossRoar: string
  bossQuiz: string
  bossRight: string
  bossWrong: string
  bossBusy: string
  bossLostTitle: string
  bossLostHelp: string
  bossTryAgain: string
  bossContinue: string
  bossCrown: string
  bossNoCrown: string
  oniGulp: string
  oniBleh: string
  oniDown: string
  character: string
  chooseHero: string
  nameSet: string
  nameTitle: string
  raceTaken: string
  raceHave: string
  raceFinished: string
  raceHurry: string
  raceResults: string
  raceOk: string
}
