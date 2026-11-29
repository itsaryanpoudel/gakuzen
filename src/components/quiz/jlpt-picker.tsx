'use client'

import { useMemo, useRef, useState } from 'react'
import { startQuizAction } from '@/app/quiz/actions'
import { SubmitButton } from '@/components/ui/submit-button'
import { makeT, type Lang } from '@/lib/i18n'
import { QUIZ_SCOPES, type QuizScope } from '@/lib/types'
import type { ExamDate } from '@/lib/jlpt-exams'
import { JlptCountdown } from './jlpt-countdown'

// A colour per level so the choice is friendly and easy to scan.
const TINT: Record<string, string> = { N5: 'bg-mint', N4: 'bg-sky', N3: 'bg-sun', N2: 'bg-coral', N1: 'bg-grape', ALL: 'bg-indigo' }
const CATEGORIES = ['kanji', 'vocabulary', 'mixed'] as const
const CATEGORY_ICON: Record<string, string> = { kanji: '漢', vocabulary: '語', mixed: '漢語' }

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
}: {
  lang: Lang
  settings: { scope: QuizScope; question_count: number; seconds_per_question: number }[]
  exams: ExamDate[]
}) {
  const t = useMemo(() => makeT(lang), [lang])
  const [scope, setScope] = useState<QuizScope | null>(null)
  const [category, setCategory] = useState<(typeof CATEGORIES)[number] | null>(null)
  const categoryRef = useRef<HTMLFieldSetElement>(null)
  const startRef = useRef<HTMLDivElement>(null)
  const byScope = new Map(settings.map((s) => [s.scope, s]))

  const scopeName = (s: QuizScope) => (s === 'ALL' ? t('jlpt.allLevels') : s)
  const categoryName = (c: string) => t(c === 'kanji' ? 'jlpt.kanji' : c === 'vocabulary' ? 'jlpt.vocabulary' : 'jlpt.mixed')

  return (
    <>
    <JlptCountdown exams={exams} lang={lang} level={scope} sticky className="mt-1" />
    <form action={startQuizAction} className="mt-4 space-y-5">
      <fieldset>
        <legend className="text-sm font-semibold text-ink/70">1. {t('jlpt.chooseLevel')}</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {QUIZ_SCOPES.map((s) => {
            const st = byScope.get(s)
            return (
              <label key={s} className="cursor-pointer">
                <input
                  type="radio"
                  name="scope"
                  value={s}
                  checked={scope === s}
                  onChange={() => {
                    setScope(s)
                    window.setTimeout(() => scrollToEl(category ? startRef.current : categoryRef.current), 60)
                  }}
                  className="peer sr-only"
                />
                <span className="block rounded-xl bg-white px-2 py-2.5 text-center shadow-sm ring-1 ring-sand transition active:scale-[0.96] peer-checked:bg-indigo/5 peer-checked:ring-2 peer-checked:ring-indigo peer-focus-visible:ring-2 peer-focus-visible:ring-indigo">
                  <span className={`mx-auto mb-1 block h-1 w-6 rounded-full ${TINT[s]}`} aria-hidden />
                  <span className="block font-heading text-lg leading-tight text-ink">{scopeName(s)}</span>
                  {st && (
                    <span className="mt-0.5 block text-[10px] leading-tight text-ink/50">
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
        <div className="mt-2 grid grid-cols-3 gap-2">
          {CATEGORIES.map((c) => (
            <label key={c} className="cursor-pointer">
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
              <span className="block rounded-xl bg-white px-2 py-2.5 text-center shadow-sm ring-1 ring-sand transition active:scale-[0.96] peer-checked:bg-indigo/5 peer-checked:ring-2 peer-checked:ring-indigo peer-focus-visible:ring-2 peer-focus-visible:ring-indigo">
                <span lang="ja" className="block font-heading text-lg leading-tight text-indigo" aria-hidden>
                  {CATEGORY_ICON[c]}
                </span>
                <span className="mt-0.5 block text-xs font-medium leading-tight text-ink">{categoryName(c)}</span>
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
