import { LOCALES, type DictKey, type Lang } from './i18n'

/** Display name for a quiz scope (N1..N5 or ALL). */
export function scopeLabel(scope: string, t: (k: DictKey) => string): string {
  return scope === 'ALL' ? t('jlpt.allLevels') : `JLPT ${scope}`
}

/** The one-line instruction under a question, by question type. */
export function instructionKey(questionType: string): DictKey {
  if (questionType === 'reading') return 'quiz.instruction.reading'
  if (questionType === 'writing') return 'quiz.instruction.writing'
  if (questionType === 'blank') return 'quiz.instruction.blank'
  return 'quiz.instruction.meaning'
}

export function categoryLabel(category: string, t: (k: DictKey) => string): string {
  if (category === 'kanji') return t('jlpt.kanji')
  if (category === 'vocabulary') return t('jlpt.vocabulary')
  if (category === 'grammar') return t('jlpt.grammar')
  return t('jlpt.mixed')
}

/** "3 minutes ago"-style relative time, in English or Nepali. */
export function timeAgo(iso: string, lang: Lang = 'en', now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  if (seconds < 60) return rtf.format(-seconds, 'second')
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return rtf.format(-minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (hours < 24) return rtf.format(-hours, 'hour')
  const days = Math.round(hours / 24)
  if (days < 30) return rtf.format(-days, 'day')
  return new Date(iso).toLocaleDateString(LOCALES[lang], {
    year: 'numeric', month: 'short', day: 'numeric',
  })
}

export function formatDate(iso: string, lang: Lang = 'en'): string {
  return new Date(iso).toLocaleDateString(LOCALES[lang], {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Asia/Tokyo',
  })
}

export function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n)
}

/**
 * "Level 3", or "Level 30 — Master" when the level has its own name.
 * `levelWord` is the translated word for "Level" (t('rules.level')).
 */
export function growthLabel(level: number, name: string, levelWord = 'Level'): string {
  return name === `Level ${level}` ? `${levelWord} ${level}` : `${levelWord} ${level} — ${name}`
}
