import { redirect } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { LESSONS, ZERO_BUILT } from '@/lib/zero/course'
import { KANA_BY_CH } from '@/lib/zero/kana'
import { ITEMS, SENTS } from '@/lib/zero/items'
import { zeroText } from '@/lib/zero/text'
import { isOpen, isPassed, playableUpTo, zeroProgressFrom } from '@/lib/zero/progress'
import { ZeroLesson, type LessonText } from '@/components/zero/zero-lesson'

export const dynamic = 'force-dynamic'

export default async function ZeroLessonPage({ params }: { params: { n: string } }) {
  const n = Number(params.n)
  if (!Number.isInteger(n) || n < 1 || n > ZERO_BUILT || !LESSONS[n]) redirect('/zero')
  const { supabase, user } = await requireStudent()
  const { data, error } = await supabase.rpc('my_zero_progress')
  if (error) redirect('/zero')
  const p = zeroProgressFrom(data)
  if (!p.enabled || !isOpen(p, n)) redirect('/zero')

  const lang = getLang()
  const all = await zeroText(lang)
  const def = LESSONS[n]
  // only the words this lesson needs go to the phone
  const chars = new Set<string>(def.pool)
  const words = new Set<string>()
  const rules: LessonText['rules'] = {}
  const pairs: LessonText['pairs'] = {}
  for (const c of def.cards) {
    if (c.t === 'kana') chars.add(c.ch)
    if (c.t === 'group' || c.t === 'pair') c.chars.forEach((x) => chars.add(x))
    if (c.t === 'rule' || c.t === 'words') rules[c.id] = all.rules[c.id]
    if (c.t === 'words') c.words.forEach(([w]) => words.add(w))
    if (c.t === 'pair') pairs[c.id] = all.pairs[c.id]
    // part 2 cards
    if (c.t === 'items' || c.t === 'kgrid' || c.t === 'sents') rules[c.head] = all.rules[c.head]
    if (c.t === 'kanji') words.add(c.id)
    if (c.t === 'kgrid') c.ids.forEach((x) => words.add(x))
  }
  for (const [a, , b] of def.wordPairs ?? []) words.add(a).add(b)
  const stories: Record<string, string> = {}
  for (const c of def.cards) {
    const ids = c.t === 'kanji' ? [c.id] : c.t === 'kgrid' ? c.ids : []
    for (const id of ids) if (all.stories[id]) stories[id] = all.stories[id]
  }
  // part 2 (words, kanji, sentences): wrong answers can be any learned
  // word, so every part 2 meaning goes along (a few kB)
  const sents: Record<string, string> = {}
  if (n >= 22) {
    for (const id of Object.keys(ITEMS)) words.add(id)
    for (const id of Object.keys(SENTS)) if (all.sents[id]) sents[id] = all.sents[id]
  }
  chars.forEach((ch) => {
    if (all.stories[ch]) stories[ch] = all.stories[ch]
    const w = KANA_BY_CH[ch]?.word
    if (w) words.add(w)
  })
  const wordText: Record<string, string> = {}
  words.forEach((w) => {
    if (all.words[w]) wordText[w] = all.words[w]
  })

  return (
    <ZeroLesson
      n={n}
      lang={lang}
      userId={user.id}
      text={{ title: all.titles[n], intro: all.intros[n] ?? '', stories, words: wordText, rules, pairs, sents }}
      nextOpen={n + 1 <= playableUpTo(p)}
      passedBefore={isPassed(p, n)}
    />
  )
}
