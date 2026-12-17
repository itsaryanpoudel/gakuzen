// Words for each vegetable, per language (loaded on the server only).
import type { Lang } from '@/lib/i18n'

export interface VegText {
  name: string
  desc: string
  tips: [string, string][] // [title, body]
  problems: string[]
}

export async function vegTexts(lang: Lang): Promise<Record<string, VegText>> {
  if (lang === 'ja') return (await import('./garden-text-ja')).VEG_JA
  if (lang === 'ne') return (await import('./garden-text-ne')).VEG_NE
  return (await import('./garden-text-en')).VEG_EN
}

/** Japanese names (shown under every name, in every language). */
export const VEG_JP: Record<string, string> = {
  komatsuna: '小松菜', spinach: 'ほうれん草', mizuna: '水菜', lettuce: 'リーフレタス', cabbage: 'キャベツ', hakusai: '白菜',
  shungiku: '春菊', chingensai: 'チンゲンサイ', negi: 'ねぎ', nira: 'ニラ', tomato: 'ミニトマト', eggplant: 'なす',
  cucumber: 'きゅうり', piman: 'ピーマン', shishito: 'ししとう', okra: 'オクラ', zucchini: 'ズッキーニ', kabocha: 'かぼちゃ',
  goya: 'ゴーヤ', strawberry: 'いちご', corn: 'とうもろこし', edamame: '枝豆', ingen: 'いんげん', snappea: 'スナップえんどう',
  peanut: '落花生', daikon: '大根', radish: 'ラディッシュ(二十日大根)', carrot: 'にんじん', kabu: 'かぶ', potato: 'じゃがいも',
  sweetpotato: 'さつまいも', satoimo: '里芋', onion: '玉ねぎ', garlic: 'にんにく', ginger: 'しょうが', broccoli: 'ブロッコリー',
  shiso: '大葉(しそ)', basil: 'バジル', parsley: 'パセリ', mitsuba: '三つ葉',
}
