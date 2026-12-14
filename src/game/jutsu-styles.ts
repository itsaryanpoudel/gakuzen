// 🥷 The jutsu animation styles a player can pick in ⚙️ Settings.
// (No Phaser here, so the settings code can use it without loading the game.)

export const JUTSU_STYLES = ['dash', 'smoke', 'log', 'leaves', 'shadow'] as const
export type JutsuStyle = (typeof JUTSU_STYLES)[number]
export const DEFAULT_JUTSU: JutsuStyle = 'dash'
/** the picture on each style's chip in Settings */
export const JUTSU_ICON: Record<JutsuStyle, string> = { dash: '💨', smoke: '☁️', log: '🪵', leaves: '🍃', shadow: '🌑' }
