'use client'

import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { startQuizAction } from '@/app/quiz/actions'
import { SubmitButton } from '@/components/ui/submit-button'
import { makeT, type DictKey, type Lang } from '@/lib/i18n'
import { QUIZ_SCOPES, type QuizScope } from '@/lib/types'
import type { ExamDate } from '@/lib/jlpt-exams'
import { JlptCountdown } from './jlpt-countdown'

// A bright colour per level so the choice is friendly and easy to scan
// (N5 green … N1 purple, white text).
const LEVEL_BG: Record<string, string> = {
  N5: 'from-[#20C997] to-[#0CA678]',
  N4: 'from-[#4DABF7] to-[#1C7ED6]',
  N3: 'from-[#F59F00] to-[#E8590C]',
  N2: 'from-[#FF6B6B] to-[#E03131]',
  N1: 'from-[#9775FA] to-[#6741D9]',
  ALL: 'from-indigo via-grape to-coral',
}
const CATEGORIES = ['kanji', 'vocabulary', 'grammar', 'mixed'] as const
const CATEGORY_ICON: Record<string, string> = { kanji: '漢', vocabulary: '語', grammar: '文', mixed: '混' }
// The glow colour (r g b) of each card while it is waiting to be picked.
const CATEGORY_HALO: Record<string, string> = { kanji: '247 107 91', vocabulary: '59 158 255', grammar: '22 166 115', mixed: '112 72 232' }
const CATEGORY_TONE: Record<string, { text: string; idle: string; on: string }> = {
  kanji: { text: 'text-coral', idle: 'bg-coral/10 ring-1 ring-coral/30', on: 'bg-white ring-4 ring-coral' },
  vocabulary: { text: 'text-indigo', idle: 'bg-sky/10 ring-1 ring-sky/30', on: 'bg-white ring-4 ring-sky' },
  grammar: { text: 'text-mint', idle: 'bg-mint/10 ring-1 ring-mint/30', on: 'bg-white ring-4 ring-mint' },
  mixed: { text: 'text-grape', idle: 'bg-grape/10 ring-1 ring-grape/30', on: 'bg-white ring-4 ring-grape' },
}

function scrollToEl(el: HTMLElement | null) {
  if (!el) return
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
}

/**
 * Step-by-step quiz start: pick a level → the page moves to the category
 * choice → pick a category → the "Start quiz" button appears.
 */
export function JlptPicker({
  lang,
  settings,
  exams,
  stats = {},
  locked = [],
}: {
  lang: Lang
  settings: { scope: QuizScope; question_count: number; seconds_per_question: number; grammar_seconds?: number }[]
  exams: ExamDate[]
  /** The student's best score (%) and number of finished quizzes per level. */
  stats?: Partial<Record<QuizScope, { best: number; count: number }>>
  /** Levels an admin blocked for me (🔒, can't be picked). */
  locked?: QuizScope[]
}) {
  const t = useMemo(() => makeT(lang), [lang])
  const [scope, setScope] = useState<QuizScope | null>(null)
  const [category, setCategory] = useState<(typeof CATEGORIES)[number] | null>(null)
  const categoryRef = useRef<HTMLFieldSetElement>(null)
  const startRef = useRef<HTMLDivElement>(null)
  const byScope = new Map(settings.map((s) => [s.scope, s]))

  const scopeName = (s: QuizScope) => (s === 'ALL' ? t('jlpt.allLevels') : s)
  const categoryName = (c: string) =>
    t(c === 'kanji' ? 'jlpt.kanji' : c === 'vocabulary' ? 'jlpt.vocabulary' : c === 'grammar' ? 'jlpt.grammar' : 'jlpt.mixed')
  // Time per question for a test type at the picked level. Sentence questions (all grammar, some
  // vocabulary) have their own, longer time, so vocabulary shows a range.
  const secondsFor = (c: string): string | null => {
    const st = scope ? byScope.get(scope) : undefined
    if (!st || c === 'mixed') return null
    const sentence = st.grammar_seconds ?? st.seconds_per_question
    if (c === 'grammar') return t('jlpt.secondsShort', { n: sentence })
    if (c === 'vocabulary' && sentence !== st.seconds_per_question)
      return t('jlpt.secondsRange', { a: Math.min(st.seconds_per_question, sentence), b: Math.max(st.seconds_per_question, sentence) })
    return t('jlpt.secondsShort', { n: st.seconds_per_question })
  }

  return (
    <>
    <JlptCountdown exams={exams} lang={lang} level={scope} sticky className="mt-1" />
    <form action={startQuizAction} className="mt-4 space-y-5">
      <fieldset>
        <legend className="text-sm font-semibold text-ink/70">1. {t('jlpt.chooseLevel')}</legend>
        <div className="mt-2 grid grid-cols-3 gap-2.5">
          {QUIZ_SCOPES.map((s, i) => {
            const st = byScope.get(s)
            const mine = stats[s]
            const picked = scope === s
            const isLocked = locked.includes(s)
            return (
              <label key={s} className={`relative h-full ${isLocked ? 'cursor-not-allowed' : 'cursor-pointer'}`} data-testid={`level-${s}`} data-locked={isLocked ? '1' : '0'}>
                {isLocked && (
                  <span className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-ink/55 text-3xl" title={t('lock.title')} aria-label={t('lock.title')}>
                    🔒
                  </span>
                )}
                <input
                  type="radio"
                  name="scope"
                  value={s}
                  disabled={isLocked}
                  checked={picked}
                  onChange={() => {
                    setScope(s)
                    window.setTimeout(() => scrollToEl(category ? startRef.current : categoryRef.current), 60)
                  }}
                  className="peer sr-only"
                />
                <span
                  className={`relative flex h-full flex-col items-center overflow-hidden rounded-2xl bg-gradient-to-br ${LEVEL_BG[s]} px-2 pb-2 pt-2.5 text-center text-white shadow-md transition-transform duration-150 active:scale-[0.94] peer-focus-visible:ring-4 peer-focus-visible:ring-ink/40 motion-safe:animate-rise ${
                    picked
                      ? 'scale-[1.03] ring-4 ring-ink/80 ring-offset-2 ring-offset-paper motion-safe:animate-bounce-in'
                      : scope
                        ? 'opacity-75 saturate-[0.8]'
                        : ''
                  }`}
                  style={picked ? undefined : { animationDelay: `${i * 45}ms` }}
                >
                  {/* soft shine in the corner */}
                  <span className="pointer-events-none absolute -right-4 -top-4 h-12 w-12 rounded-full bg-white/20" aria-hidden />
                  {picked && (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] font-bold text-ink" aria-hidden>
                      ✓
                    </span>
                  )}
                  <span className={`block whitespace-nowrap font-heading leading-none drop-shadow-sm ${s === 'ALL' ? 'text-lg leading-6' : 'text-2xl'}`}>
                    {scopeName(s)}
                  </span>
                  <span className="mt-0.5 block max-w-full truncate text-[10px] font-medium leading-tight text-white/90">{t(`jlpt.lv.${s}` as DictKey)}</span>
                  <span
                    className="mt-1.5 inline-block max-w-full truncate rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-semibold leading-tight"
                    title={mine ? t('jlpt.quizzesDone', { n: mine.count }) : undefined}
                    data-testid={`best-${s}`}
                  >
                    {mine ? `🏆 ${t('jlpt.best', { pct: mine.best })}` : t('jlpt.new')}
                  </span>
                  {st && (
                    <span className="mt-1 block text-[10px] leading-tight text-white/80">
                      {t('jlpt.settingsShort', { count: st.question_count, seconds: st.seconds_per_question })}
                    </span>
                  )}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <fieldset
        ref={categoryRef}
        className={`scroll-mt-24 transition-opacity ${scope ? 'opacity-100' : 'opacity-50'}`}
      >
        <legend className="text-sm font-semibold text-ink/70">2. {t('jlpt.chooseCategory')}</legend>
        {/* After a level is picked, the four cards hop and glow one after
            another until one is chosen (the next thing to press). Screen
            readers hear the same hint. */}
        <p role="status" className="sr-only" data-testid="choose-type-status">
          {scope && !category ? t('jlpt.nowChooseType') : ''}
        </p>
        <div className="mt-2 grid grid-cols-4 gap-2" data-testid="type-cards" data-waiting={scope && !category ? '1' : '0'}>
          {CATEGORIES.map((c, i) => (
            <label
              key={c}
              className={`block cursor-pointer rounded-2xl ${scope && !category ? 'motion-safe:animate-nudge' : ''}`}
              style={scope && !category ? ({ '--halo': CATEGORY_HALO[c], animationDelay: `${i * 150}ms` } as CSSProperties) : undefined}
              data-testid={`type-${c}`}
            >
              <input
                type="radio"
                name="category"
                value={c}
                checked={category === c}
                onChange={() => {
                  setCategory(c)
                  window.setTimeout(() => scrollToEl(startRef.current), 60)
                }}
                className="peer sr-only"
              />
              <span
                className={`relative block h-full rounded-2xl px-1 py-2.5 text-center transition-transform duration-150 active:scale-[0.94] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-indigo ${CATEGORY_TONE[c].text} ${
                  category === c ? `scale-[1.03] shadow-md motion-safe:animate-bounce-in ${CATEGORY_TONE[c].on}` : `shadow-sm ${CATEGORY_TONE[c].idle}`
                }`}
              >
                <span
                  lang="ja"
                  className={`block font-heading text-2xl leading-tight ${category === c ? 'motion-safe:animate-wiggle' : ''}`}
                  aria-hidden
                >
                  {CATEGORY_ICON[c]}
                </span>
                <span className="mt-0.5 block text-xs font-semibold leading-tight text-ink">{categoryName(c)}</span>
                {secondsFor(c) !== null && (
                  <span className="mt-0.5 block text-[10px] leading-tight text-ink/50" data-testid={`type-seconds-${c}`}>
                    ⏱ {secondsFor(c)}
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div ref={startRef} className="scroll-mt-24">
        {scope && category ? (
          <SubmitButton className="w-full motion-safe:animate-pop rounded-2xl bg-indigo px-6 py-4 text-lg font-bold text-white shadow-md transition hover:bg-indigo/90 active:scale-[0.97]">
            {t('jlpt.startWith', { level: scopeName(scope), category: categoryName(category) })} 🚀
          </SubmitButton>
        ) : (
          <p className="rounded-2xl border-2 border-dashed border-sand px-4 py-4 text-center text-sm text-ink/50">
            {t('jlpt.pickBoth')}
          </p>
        )}
      </div>
    </form>
    </>
  )
}
