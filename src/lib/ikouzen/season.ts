// Ikouzen: "Best this season" — what is in season now or soon, by climate
// zone. Times are in half-months (1 = Jan 1–15 … 24 = Dec 16–31) for a
// temperate (Kanto/Kansai) town; spring flowers come later in cold places
// and earlier in warm ones, autumn leaves the other way round.

export interface SeasonItem {
  id: string // i18n: ikz.s.<id>
  emoji: string
  jp: string // Japanese search words (for the "look on Google" link)
  from: number
  to: number
  shift: 's' | 'a' | 'f' // spring/summer, autumn, fixed date
}

export const SEASON: SeasonItem[] = [
  { id: 'sunrise', emoji: '🌅', jp: '初日の出 スポット', from: 24, to: 1, shift: 'f' },
  { id: 'hatsumode', emoji: '⛩️', jp: '初詣', from: 1, to: 1, shift: 'f' },
  { id: 'snow', emoji: '❄️', jp: '雪景色 スキー場', from: 1, to: 4, shift: 'f' },
  { id: 'strawberry', emoji: '🍓', jp: 'いちご狩り', from: 1, to: 10, shift: 'f' },
  { id: 'lights', emoji: '✨', jp: 'イルミネーション', from: 21, to: 4, shift: 'f' },
  { id: 'plum', emoji: '🌸', jp: '梅まつり 梅の名所', from: 3, to: 5, shift: 's' },
  { id: 'kawazu', emoji: '🌸', jp: '河津桜', from: 4, to: 5, shift: 's' },
  { id: 'nanohana', emoji: '🌼', jp: '菜の花畑', from: 5, to: 8, shift: 's' },
  { id: 'sakura', emoji: '🌸', jp: '桜 名所 お花見', from: 6, to: 7, shift: 's' },
  { id: 'clams', emoji: '🐚', jp: '潮干狩り', from: 7, to: 12, shift: 'f' },
  { id: 'nemophila', emoji: '💙', jp: 'ネモフィラ', from: 8, to: 9, shift: 's' },
  { id: 'wisteria', emoji: '💜', jp: '藤の花 名所', from: 8, to: 9, shift: 's' },
  { id: 'azalea', emoji: '🌺', jp: 'つつじ 名所', from: 8, to: 9, shift: 's' },
  { id: 'roses', emoji: '🌹', jp: 'バラ園', from: 10, to: 11, shift: 's' },
  { id: 'hydrangea', emoji: '💠', jp: 'あじさい 名所', from: 11, to: 13, shift: 's' },
  { id: 'fireflies', emoji: '🪲', jp: 'ホタル 鑑賞', from: 11, to: 12, shift: 's' },
  { id: 'festivals', emoji: '🏮', jp: '夏祭り', from: 13, to: 16, shift: 'f' },
  { id: 'fireworks', emoji: '🎆', jp: '花火大会', from: 14, to: 16, shift: 'f' },
  { id: 'sunflower', emoji: '🌻', jp: 'ひまわり畑', from: 14, to: 16, shift: 's' },
  { id: 'grapes', emoji: '🍇', jp: 'ぶどう狩り', from: 15, to: 20, shift: 'f' },
  { id: 'higanbana', emoji: '🌺', jp: '彼岸花 名所', from: 18, to: 18, shift: 'f' },
  { id: 'cosmos', emoji: '🌸', jp: 'コスモス畑', from: 18, to: 20, shift: 's' },
  { id: 'apples', emoji: '🍎', jp: 'りんご狩り', from: 17, to: 22, shift: 'f' },
  { id: 'momiji', emoji: '🍁', jp: '紅葉 名所', from: 22, to: 23, shift: 'a' },
  { id: 'ginkgo', emoji: '🍂', jp: 'イチョウ並木', from: 22, to: 23, shift: 'a' },
]

const ZONE_SHIFT: Record<string, number> = { cold: 2, cool: 1, temperate: 0, warm: -1, subtropical: -2 }

const wrap = (h: number) => ((h - 1 + 48) % 24) + 1
/** Is half-month h inside [from, to] (which may wrap past December)? */
const inside = (h: number, from: number, to: number) => (from <= to ? h >= from && h <= to : h >= from || h <= to)

export interface SeasonNow extends SeasonItem {
  state: 'now' | 'soon'
  start: number // half-month it starts in this zone
}

/** In season now, or starting within the next 3 half-months (≈6 weeks). */
export function seasonNow(date: Date, zone: string | null): SeasonNow[] {
  const half = date.getMonth() * 2 + (date.getDate() > 15 ? 2 : 1)
  const z = ZONE_SHIFT[zone ?? 'temperate'] ?? 0
  const out: SeasonNow[] = []
  for (const s of SEASON) {
    const d = s.shift === 's' ? z : s.shift === 'a' ? -z : 0
    const from = wrap(s.from + d)
    const to = wrap(s.to + d)
    if (inside(half, from, to)) out.push({ ...s, state: 'now', start: from })
    else if ([1, 2, 3].some((k) => wrap(half + k) === from)) out.push({ ...s, state: 'soon', start: from })
  }
  return out.sort((a, b) => (a.state === b.state ? 0 : a.state === 'now' ? -1 : 1))
}

/** "early Feb" style label pieces: month 1–12 and early/late. */
export const halfToMonth = (h: number) => ({ month: Math.ceil(h / 2), late: h % 2 === 0 })
