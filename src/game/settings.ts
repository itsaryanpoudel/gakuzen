// Game settings chosen in the start menu, remembered on this device only
// (localStorage). Nothing here is sent anywhere.

import { HERO_KINDS, type HeroKind } from './constants'
import { DEFAULT_JUTSU, JUTSU_STYLES, type JutsuStyle } from './jutsu-styles'

export interface GameSettings {
  /** sound effects + zone sounds on/off */
  sound: boolean
  /** background sounds volume 0–1 */
  music: number
  /** easy = bigger touch buttons and the compass arrow helps sooner */
  controls: 'normal' | 'easy'
  /** the chosen hero */
  hero: HeroKind
  /** the hero was picked once (otherwise Start asks first) */
  heroChosen: boolean
  /** 🥷 how the jutsu looks (speed dash unless changed) */
  jutsu: JutsuStyle
}

const KEY = 'gakuzen-game-settings'
export const DEFAULT_SETTINGS: GameSettings = { sound: true, music: 0.4, controls: 'normal', hero: 'explorer', heroChosen: false, jutsu: DEFAULT_JUTSU }

export function loadSettings(): GameSettings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<GameSettings>
    return {
      sound: typeof s.sound === 'boolean' ? s.sound : DEFAULT_SETTINGS.sound,
      music: typeof s.music === 'number' ? Math.min(1, Math.max(0, s.music)) : DEFAULT_SETTINGS.music,
      controls: s.controls === 'easy' ? 'easy' : 'normal',
      hero: HERO_KINDS.includes(s.hero as HeroKind) ? (s.hero as HeroKind) : 'explorer',
      heroChosen: s.heroChosen === true,
      jutsu: JUTSU_STYLES.includes(s.jutsu as JutsuStyle) ? (s.jutsu as JutsuStyle) : DEFAULT_JUTSU,
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(s: GameSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // private mode / storage blocked: settings just last for this visit
  }
}
