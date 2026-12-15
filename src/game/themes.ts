// 🎨 50 background themes for the Treasure Hunt. One is picked from the
// map's seed, so every game looks different and every racer in a room
// sees the same one. Each theme only changes the far background (sky
// colours, sun or moon, stars, tints on the mountains / forest / hills /
// clouds) and adds its own weather; the world itself is untouched.
// Theme 0 is the classic look (no overlay at all).

import { rng } from './world/generate'

export type ThemeFx =
  | ''
  | 'petals'
  | 'leaves'
  | 'ginkgo'
  | 'snow'
  | 'blizzard'
  | 'rain'
  | 'storm'
  | 'fireflies'
  | 'lanterns'
  | 'fireworks'
  | 'embers'
  | 'bubbles'
  | 'aurora'
  | 'mist'
  | 'rainbow'
  | 'sparkle'
  | 'wisps'
  | 'sand'

export interface Theme {
  /** key (also the i18n name: game.theme_<key>) */
  key: string
  emoji: string
  /** sky gradient: top and bottom colour */
  top: number
  bottom: number
  /** how strongly the gradient covers the area's own sky colour (0 = not at all) */
  a: number
  /** sun (or moon) colour; 0 = none */
  sun: number
  moon?: boolean
  /** number of twinkling stars */
  stars?: number
  /** tints for mountains, forest, hills, clouds (0xffffff = as drawn) */
  mt: number
  fo: number
  hi: number
  cl: number
  /** cloud see-through (default 0.85) */
  ca?: number
  fx: ThemeFx
}

const W = 0xffffff

export const THEMES: Theme[] = [
  // ---- times of day ----
  { key: 'classic', emoji: '🌤️', top: 0x8fd3ff, bottom: 0xd0ebff, a: 0, sun: 0xfff3bf, mt: W, fo: W, hi: W, cl: W, fx: '' },
  { key: 'noon', emoji: '☀️', top: 0x339af0, bottom: 0xa5d8ff, a: 0.75, sun: 0xffffff, mt: 0xe7f5ff, fo: W, hi: W, cl: W, ca: 0.95, fx: '' },
  { key: 'golden', emoji: '🌾', top: 0xffc078, bottom: 0xfff3bf, a: 0.75, sun: 0xffd43b, mt: 0xffe8cc, fo: 0xffec99, hi: 0xffe066, cl: 0xfff3bf, fx: '' },
  { key: 'sunset', emoji: '🌇', top: 0xff6b6b, bottom: 0xffd43b, a: 0.85, sun: 0xff922b, mt: 0x9c36b5, fo: 0x862e9c, hi: 0xc2255c, cl: 0xffc9c9, fx: '' },
  { key: 'dusk', emoji: '🌆', top: 0x5f3dc4, bottom: 0xf783ac, a: 0.85, sun: 0xffa8a8, mt: 0x5f3dc4, fo: 0x4c3a8c, hi: 0x6741d9, cl: 0xe5dbff, ca: 0.7, fx: '' },
  { key: 'night', emoji: '🌙', top: 0x0b1026, bottom: 0x2b3a67, a: 0.92, sun: 0xf1f3f5, moon: true, stars: 70, mt: 0x3b4a7a, fo: 0x26335c, hi: 0x2f3e6b, cl: 0x5c6b9c, ca: 0.5, fx: '' },
  { key: 'fullmoon', emoji: '🌕', top: 0x1c2541, bottom: 0x3a506b, a: 0.9, sun: 0xfff9db, moon: true, stars: 40, mt: 0x5c7cfa, fo: 0x364fc7, hi: 0x4263eb, cl: 0x91a7ff, ca: 0.55, fx: '' },
  { key: 'dawn', emoji: '🌅', top: 0xfcc2d7, bottom: 0xfff0f6, a: 0.8, sun: 0xffa94d, mt: 0xf8a5c2, fo: 0xe599f7, hi: 0xfcc2d7, cl: W, fx: '' },
  { key: 'bluehour', emoji: '🌌', top: 0x1864ab, bottom: 0x74c0fc, a: 0.85, sun: 0, stars: 20, mt: 0x4dabf7, fo: 0x1c7ed6, hi: 0x339af0, cl: 0xa5d8ff, ca: 0.6, fx: '' },
  { key: 'aurora', emoji: '🟢', top: 0x0b1d3a, bottom: 0x087f5b, a: 0.92, sun: 0, stars: 60, mt: 0x2b4a5a, fo: 0x0b3d2e, hi: 0x12513f, cl: 0x63e6be, ca: 0.4, fx: 'aurora' },
  // ---- seasons and weather ----
  { key: 'sakura', emoji: '🌸', top: 0xffdeeb, bottom: 0xfff0f6, a: 0.7, sun: 0xffffff, mt: 0xfcc2d7, fo: 0xf783ac, hi: 0xfaa2c1, cl: W, fx: 'petals' },
  { key: 'rainy', emoji: '🌧️', top: 0x868e96, bottom: 0xced4da, a: 0.85, sun: 0, mt: 0x868e96, fo: 0x5c7a6a, hi: 0x7d8f86, cl: 0x868e96, ca: 0.95, fx: 'rain' },
  { key: 'storm', emoji: '⛈️', top: 0x212529, bottom: 0x495057, a: 0.92, sun: 0, mt: 0x495057, fo: 0x343a40, hi: 0x3d4a45, cl: 0x495057, ca: 1, fx: 'storm' },
  { key: 'misty', emoji: '🌫️', top: 0xdee2e6, bottom: 0xf8f9fa, a: 0.85, sun: 0xf8f9fa, mt: 0xdee2e6, fo: 0xb2c2b8, hi: 0xc3d0c8, cl: W, ca: 0.95, fx: 'mist' },
  { key: 'snowy', emoji: '❄️', top: 0xd0ebff, bottom: 0xffffff, a: 0.8, sun: 0xffffff, mt: 0xe7f5ff, fo: 0xc5f6fa, hi: 0xe3fafc, cl: W, fx: 'snow' },
  { key: 'blizzard', emoji: '🌨️', top: 0xadb5bd, bottom: 0xe9ecef, a: 0.9, sun: 0, mt: 0xdee2e6, fo: 0xced4da, hi: 0xe9ecef, cl: W, ca: 1, fx: 'blizzard' },
  { key: 'maple', emoji: '🍁', top: 0xffc078, bottom: 0xffe8cc, a: 0.75, sun: 0xffa94d, mt: 0xe8590c, fo: 0xc92a2a, hi: 0xf76707, cl: 0xffe8cc, fx: 'leaves' },
  { key: 'ginkgo', emoji: '🍂', top: 0xffe066, bottom: 0xfff9db, a: 0.75, sun: 0xfff3bf, mt: 0xfab005, fo: 0xf59f00, hi: 0xfcc419, cl: W, fx: 'ginkgo' },
  { key: 'fireflies', emoji: '✨', top: 0x10243a, bottom: 0x2b5a3c, a: 0.9, sun: 0, stars: 30, mt: 0x2f4f4f, fo: 0x1b4332, hi: 0x2d6a4f, cl: 0x52796f, ca: 0.4, fx: 'fireflies' },
  { key: 'rainbow', emoji: '🌈', top: 0x74c0fc, bottom: 0xe7f5ff, a: 0.7, sun: 0xffffff, mt: W, fo: W, hi: W, cl: W, fx: 'rainbow' },
  // ---- Japan ----
  { key: 'fuji', emoji: '🗻', top: 0xff8787, bottom: 0xffe3e3, a: 0.8, sun: 0xff6b6b, mt: 0x748ffc, fo: 0x5c7cfa, hi: 0x91a7ff, cl: 0xffe3e3, fx: '' },
  { key: 'lanterns', emoji: '🏮', top: 0x1a1040, bottom: 0x5f3dc4, a: 0.9, sun: 0, stars: 30, mt: 0x3b2a6e, fo: 0x2a1f55, hi: 0x4c3a8c, cl: 0x7950f2, ca: 0.4, fx: 'lanterns' },
  { key: 'hanabi', emoji: '🎆', top: 0x0b0b26, bottom: 0x2a1f55, a: 0.92, sun: 0, stars: 40, mt: 0x2a1f55, fo: 0x1c1440, hi: 0x2f2366, cl: 0x5f3dc4, ca: 0.3, fx: 'fireworks' },
  { key: 'tanabata', emoji: '🎋', top: 0x0b1026, bottom: 0x364fc7, a: 0.9, sun: 0, stars: 120, mt: 0x364fc7, fo: 0x1b3a2b, hi: 0x2b8a3e, cl: 0x748ffc, ca: 0.35, fx: 'sparkle' },
  { key: 'tsukimi', emoji: '🎑', top: 0x1c2541, bottom: 0x5c4b8a, a: 0.9, sun: 0xffe066, moon: true, stars: 30, mt: 0x5c4b8a, fo: 0x3b3366, hi: 0x6a5d99, cl: 0xb197fc, ca: 0.45, fx: '' },
  { key: 'bamboo', emoji: '🎍', top: 0xb2f2bb, bottom: 0xebfbee, a: 0.75, sun: 0xffffff, mt: 0x8ce99a, fo: 0x2b8a3e, hi: 0x51cf66, cl: W, fx: 'mist' },
  { key: 'zen', emoji: '🪨', top: 0xe9ecef, bottom: 0xfff9db, a: 0.75, sun: 0xffffff, mt: 0xced4da, fo: 0x8f9c8a, hi: 0xd8d0b8, cl: W, fx: '' },
  { key: 'teahouse', emoji: '🍵', top: 0xd9480f, bottom: 0xffd8a8, a: 0.8, sun: 0xffa94d, mt: 0x8a4b1c, fo: 0x5c3d1e, hi: 0xa0582a, cl: 0xffd8a8, fx: '' },
  { key: 'koinobori', emoji: '🎏', top: 0x4dabf7, bottom: 0xe7f5ff, a: 0.7, sun: 0xffffff, mt: 0xa5d8ff, fo: 0x40c057, hi: 0x69db7c, cl: W, ca: 0.95, fx: '' },
  { key: 'newyear', emoji: '🎍', top: 0xffa8a8, bottom: 0xfff5f5, a: 0.75, sun: 0xfa5252, mt: 0xffc9c9, fo: 0xe03131, hi: 0xffa8a8, cl: W, fx: 'sparkle' },
  // ---- fantasy ----
  { key: 'candy', emoji: '🍭', top: 0xf783ac, bottom: 0xc5f6fa, a: 0.8, sun: 0xfff0f6, mt: 0xfcc2d7, fo: 0xb197fc, hi: 0x99e9f2, cl: 0xfff0f6, fx: 'sparkle' },
  { key: 'crystal', emoji: '💎', top: 0x3b5bdb, bottom: 0x99e9f2, a: 0.85, sun: 0, stars: 40, mt: 0x91a7ff, fo: 0x3bc9db, hi: 0x66d9e8, cl: 0xc5f6fa, ca: 0.6, fx: 'sparkle' },
  { key: 'underwater', emoji: '🫧', top: 0x1864ab, bottom: 0x4dabf7, a: 0.88, sun: 0, mt: 0x1c7ed6, fo: 0x0b7285, hi: 0x1098ad, cl: 0x74c0fc, ca: 0.4, fx: 'bubbles' },
  { key: 'volcano', emoji: '🌋', top: 0x3b0a0a, bottom: 0xe8590c, a: 0.9, sun: 0xff6b6b, mt: 0x5c1a1a, fo: 0x2b1111, hi: 0x6b2020, cl: 0x868e96, ca: 0.7, fx: 'embers' },
  { key: 'desert', emoji: '🏜️', top: 0xffa94d, bottom: 0xfff4e6, a: 0.8, sun: 0xffffff, mt: 0xf08c00, fo: 0xd9a066, hi: 0xffc078, cl: W, ca: 0.6, fx: 'sand' },
  { key: 'tropical', emoji: '🏝️', top: 0x22b8cf, bottom: 0xc3fae8, a: 0.75, sun: 0xffffff, mt: 0x66d9e8, fo: 0x20c997, hi: 0x63e6be, cl: W, fx: '' },
  { key: 'pastel', emoji: '🪐', top: 0xd0bfff, bottom: 0xfff0f6, a: 0.8, sun: 0xfff0f6, mt: 0xd0bfff, fo: 0xfcc2d7, hi: 0xb2f2bb, cl: W, fx: '' },
  { key: 'ghost', emoji: '👻', top: 0x1a1a2e, bottom: 0x4a3f6b, a: 0.92, sun: 0xe9ecef, moon: true, stars: 25, mt: 0x3d3a5c, fo: 0x23213a, hi: 0x2f2b4a, cl: 0x6c6a8c, ca: 0.5, fx: 'wisps' },
  { key: 'galaxy', emoji: '🌠', top: 0x0b0620, bottom: 0x5f3dc4, a: 0.94, sun: 0, stars: 150, mt: 0x3b2a6e, fo: 0x24184a, hi: 0x33235e, cl: 0x9775fa, ca: 0.3, fx: 'sparkle' },
  { key: 'neon', emoji: '🌃', top: 0x0b0b1e, bottom: 0x862e9c, a: 0.92, sun: 0xf06595, stars: 20, mt: 0x5f3dc4, fo: 0x0c8599, hi: 0xd6336c, cl: 0xe599f7, ca: 0.35, fx: '' },
  // ---- colour moods ----
  { key: 'mint', emoji: '🌿', top: 0x96f2d7, bottom: 0xe6fcf5, a: 0.75, sun: 0xffffff, mt: 0x96f2d7, fo: 0x38d9a9, hi: 0x63e6be, cl: W, fx: '' },
  { key: 'lavender', emoji: '💜', top: 0xb197fc, bottom: 0xf3f0ff, a: 0.75, sun: 0xffffff, mt: 0xd0bfff, fo: 0x9775fa, hi: 0xb197fc, cl: W, fx: 'petals' },
  { key: 'peach', emoji: '🍑', top: 0xffc9c9, bottom: 0xfff4e6, a: 0.75, sun: 0xffffff, mt: 0xffd8a8, fo: 0xffa8a8, hi: 0xffc078, cl: W, fx: '' },
  { key: 'ocean', emoji: '🌊', top: 0x0c8599, bottom: 0x99e9f2, a: 0.8, sun: 0xe3fafc, mt: 0x3bc9db, fo: 0x0b7285, hi: 0x15aabf, cl: W, fx: '' },
  { key: 'jungle', emoji: '🦜', top: 0x2b8a3e, bottom: 0xb2f2bb, a: 0.8, sun: 0xfff3bf, mt: 0x37b24d, fo: 0x1b5e20, hi: 0x2f9e44, cl: 0xd3f9d8, fx: 'mist' },
  { key: 'inkwash', emoji: '🖌️', top: 0xadb5bd, bottom: 0xf8f9fa, a: 0.88, sun: 0xc92a2a, mt: 0x868e96, fo: 0x495057, hi: 0x6c757d, cl: 0xf1f3f5, fx: 'mist' },
  { key: 'sepia', emoji: '📜', top: 0xc9a86a, bottom: 0xf4e9d2, a: 0.85, sun: 0xfff3dc, mt: 0xb08d57, fo: 0x8a6d3b, hi: 0xa68a5b, cl: 0xf4e9d2, fx: '' },
  { key: 'ice', emoji: '🧊', top: 0x74c0fc, bottom: 0xe3fafc, a: 0.8, sun: 0xffffff, mt: 0xc5f6fa, fo: 0x99e9f2, hi: 0xd0ebff, cl: W, fx: 'snow' },
  { key: 'retro', emoji: '🕹️', top: 0x5f3dc4, bottom: 0xff922b, a: 0.88, sun: 0xffd43b, stars: 25, mt: 0xd6336c, fo: 0x7048e8, hi: 0xf03e3e, cl: 0xffc078, ca: 0.6, fx: '' },
  { key: 'treasure', emoji: '💰', top: 0xf59f00, bottom: 0xfff3bf, a: 0.8, sun: 0xffffff, mt: 0xfab005, fo: 0xe67700, hi: 0xffd43b, cl: 0xfff9db, fx: 'sparkle' },
]

/** The theme for a map: the same seed always gives the same theme. */
export function themeFor(seed: number): number {
  const r = rng(Math.abs(Math.floor(seed)) * 31 + 7)
  return Math.floor(r() * THEMES.length) % THEMES.length
}
