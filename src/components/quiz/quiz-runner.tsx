'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { getCurrentQuestion, getQuizOutcomes, saveToNotebook, submitAnswer } from '@/app/quiz/actions'
import { RUSH_FAST_MS, RUSH_IN_A_ROW, isRushing, type RecentAnswer } from '@/lib/quiz-rush'
import { RushWarning } from './rush-warning'
import { Spinner } from '@/components/ui/spinner'
import { format, getDictionary, type DictKey, type Lang } from '@/lib/i18n'
import { categoryLabel, instructionKey, scopeLabel, signed } from '@/lib/labels'
import type { PublicQuestion, QuizResult, QuizSessionInfo } from '@/lib/types'
import { BlankSentence } from './blank-sentence'
import { RubyExplanation, RubyText } from '@/components/ruby-text'

type Phase = 'loading' | 'question' | 'submitting' | 'result' | 'error'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
// A different colour for each answer letter (playful, still readable).
const BUBBLES = ['bg-grape', 'bg-sky', 'bg-sun', 'bg-coral', 'bg-mint', 'bg-grape']

/**
 * Runs one quiz. All checking happens on the server: this component only
 * shows the current question, the timer, and the result the server sends
 * back. The correct answer is never sent before the student answers.
 */
export function QuizRunner({ sessionId, lang }: { sessionId: string; lang: Lang }) {
  const router = useRouter()
  const dict = useMemo(() => getDictionary(lang), [lang])
  const t = useCallback(
    (key: DictKey, values?: Record<string, string | number>) => format(dict[key], values),
    [dict]
  )

  const [phase, setPhase] = useState<Phase>('loading')
  const [session, setSession] = useState<QuizSessionInfo | null>(null)
  const [question, setQuestion] = useState<PublicQuestion | null>(null)
  const [result, setResult] = useState<QuizResult | null>(null)
  const [pendingChoice, setPendingChoice] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  // True while "Next Question" / "See Results" is loading (shows a spinner).
  const [advancing, setAdvancing] = useState(false)
  const [skipping, setSkipping] = useState(false)
  // Correct answers in a row during this visit (display only — no credits).
  const [streak, setStreak] = useState(0)
  // Outcome per question number (for the progress dots).
  const [outcomes, setOutcomes] = useState<Record<number, string>>({})
  // Bumped after each correct answer to replay the flying "+credits".
  const [cheer, setCheer] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const deadline = useRef<number>(0)
  // "Please read carefully": the last few answers (fast? wrong?) — see lib/quiz-rush.ts
  const recentAnswers = useRef<RecentAnswer[]>([])
  const [rushWarning, setRushWarning] = useState(false)
  const nextButton = useRef<HTMLButtonElement>(null)
  const frozenRemaining = useRef<number | null>(null)
  const busy = useRef(false)

  const goToResults = useCallback(() => {
    router.replace(`/history/${sessionId}?done=1`)
    router.refresh()
  }, [router, sessionId])

  const loadCurrent = useCallback(async (showLoading = true) => {
    if (showLoading) setPhase('loading')
    const res = await getCurrentQuestion(sessionId)
    if (res.error || !res.data) {
      setError(res.error ?? t('quiz.error'))
      setPhase('error')
      return
    }
    const data = res.data
    setSession(data.session)
    if (data.finished) {
      goToResults()
      return
    }
    setQuestion(data.question ?? null)
    setSaved(false)
    setPendingChoice(null)
    frozenRemaining.current = null
    if (data.result) {
      // Time ran out while the page was closed or reloading.
      frozenRemaining.current = 0
      setResult(data.result)
      setOutcomes((o) => ({ ...o, [data.result!.position]: data.result!.outcome }))
      setStreak(0)
      setPhase('result')
    } else {
      setResult(null)
      deadline.current = Date.now() + (data.remaining_ms ?? 0)
      setNow(Date.now())
      setPhase('question')
    }
  }, [sessionId, goToResults, t])

  useEffect(() => {
    loadCurrent()
    // Earlier answers (e.g. after a reload) for the progress dots.
    getQuizOutcomes(sessionId).then((o) => setOutcomes((cur) => ({ ...o, ...cur })))
  }, [loadCurrent, sessionId])

  const submit = useCallback(
    async (action: 'answer' | 'skip' | 'timeout', choice?: number) => {
      if (!question || busy.current) return
      busy.current = true
      // Lock the answer and stop the timer immediately.
      frozenRemaining.current = Math.max(0, deadline.current - Date.now())
      if (action === 'answer') setPendingChoice(choice ?? null)
      setPhase('submitting')
      const res = await submitAnswer(sessionId, question.position, action, choice)
      busy.current = false
      if (res.error || !res.data) {
        setError(res.error ?? t('quiz.error'))
        setPhase('error')
        return
      }
      setResult(res.data)
      setOutcomes((o) => ({ ...o, [res.data!.position]: res.data!.outcome }))
      if (!res.data.duplicate) setStreak((n) => (res.data!.outcome === 'correct' ? n + 1 : 0))
      if (res.data.outcome === 'correct') setCheer((c) => c + 1)
      if (!res.data.duplicate) {
        if (action === 'answer') {
          // Time taken = the question's time minus what was left when the answer was tapped.
          const usedMs = (question.seconds ?? session?.seconds_per_question ?? 0) * 1000 - (frozenRemaining.current ?? 0)
          recentAnswers.current = [...recentAnswers.current, { fast: usedMs < RUSH_FAST_MS, wrong: res.data.outcome === 'wrong' }].slice(
            -RUSH_IN_A_ROW
          )
          if (isRushing(recentAnswers.current)) {
            recentAnswers.current = [] // it can come again after another few rushed answers
            setRushWarning(true)
          }
        } else {
          recentAnswers.current = [] // a skip or time-out breaks the run
        }
      }
      setPhase('result')
    },
    [question, session, sessionId, t]
  )

  // A new question (after "Next Question"): scroll back up so it is in view —
  // on a computer the page often stays down at the explanation.
  const shownPosition = useRef<number | null>(null)
  useEffect(() => {
    const pos = question?.position ?? null
    if (pos !== null && shownPosition.current !== null && pos !== shownPosition.current && window.scrollY > 0) {
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' })
    }
    shownPosition.current = pos
  }, [question?.position])

  const closeRushWarning = useCallback(() => {
    setRushWarning(false)
    nextButton.current?.focus()
  }, [])

  // Countdown. When it reaches zero the question is submitted as a time-out.
  useEffect(() => {
    if (phase !== 'question') return
    const id = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= deadline.current) {
        window.clearInterval(id)
        submit('timeout')
      }
    }, 100)
    return () => window.clearInterval(id)
  }, [phase, submit])

  if (phase === 'error') {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <p className="text-incorrect">{error}</p>
        <div className="mt-6 flex gap-6 text-sm">
          <button type="button" onClick={() => loadCurrent()} className="text-indigo hover:underline">
            {t('quiz.tryAgain')}
          </button>
          <Link href="/jlpt" className="text-ink/60 hover:text-ink">
            {t('quiz.leave')}
          </Link>
        </div>
      </div>
    )
  }

  if (!session || !question) {
    return <p className="mx-auto max-w-xl px-5 py-16 text-ink/60">{t('quiz.loading')}</p>
  }

  const total = session.question_count
  // Each question has its own time (grammar gets longer); older quizzes use the quiz's time.
  const totalMs = (question.seconds ?? session.seconds_per_question) * 1000
  const remainingMs =
    frozenRemaining.current !== null ? frozenRemaining.current : Math.max(0, deadline.current - now)
  const timerPercent = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100))
  const answeredCount = question.position - 1 + (phase === 'result' ? 1 : 0)
  const progressPercent = (answeredCount / total) * 100
  const locked = phase !== 'question'
  const explanation =
    result && (lang === 'ne' ? result.explanation_ne || result.explanation_en : result.explanation_en)

  const message =
    result?.outcome === 'correct'
      ? t('quiz.correct')
      : result?.outcome === 'wrong'
        ? t('quiz.wrong')
        : result?.outcome === 'skipped'
          ? t('quiz.skipped')
          : result?.outcome === 'timeout'
            ? t('quiz.timeout')
            : ''

  return (
    // overflow-x-clip: the slide-in animation must never make the page scroll sideways on phones
    <section className="mx-auto max-w-2xl overflow-x-clip px-4 py-3 sm:px-5 sm:py-10">
      {/* Header: level, category, question number, progress */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs text-ink/60 sm:text-sm">
        <span>
          <span className="font-medium text-ink">
            {question.level ? `JLPT ${question.level}` : scopeLabel(session.scope, t)}
          </span>
          {' · '}
          {categoryLabel(question.category, t)}
          {session.mode === 'notebook' && <> · {t('quiz.notebookMode')}</>}
        </span>
        <span>{t('quiz.question', { n: question.position, total })}</span>
      </div>
      {/* Progress dots (one per question: ✓ green, ✗ red, skipped/time-out yellow) + round timer */}
      <div className="mt-2 flex items-center gap-3">
        <div className="min-w-0 flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answeredCount}>
          {total <= 30 ? (
            <ol className="flex gap-1" data-testid="progress-dots">
              {Array.from({ length: total }, (_, i) => {
                const pos = i + 1
                const o = outcomes[pos]
                const cls =
                  o === 'correct'
                    ? 'bg-correct'
                    : o === 'wrong'
                      ? 'bg-incorrect'
                      : o
                        ? 'bg-sun'
                        : pos === question.position
                          ? 'bg-indigo motion-safe:animate-pulse'
                          : 'bg-ink/10'
                return <li key={pos} className={`h-2 flex-1 rounded-full transition-colors duration-300 ${cls}`} data-outcome={o ?? undefined} />
              })}
            </ol>
          ) : (
            <div className="h-1.5 w-full rounded-full bg-indigo/10">
              <div className="h-1.5 rounded-full bg-indigo transition-all duration-500" style={{ width: `${Math.max(progressPercent, 3)}%` }} />
            </div>
          )}
        </div>
        <div className="relative h-11 w-11 shrink-0" role="timer" aria-label={t('quiz.timeLeft', { n: Math.ceil(remainingMs / 1000) })} data-testid="round-timer">
          <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="22" cy="22" r="18" fill="none" strokeWidth="5" className="stroke-ink/5" />
            <circle
              cx="22"
              cy="22"
              r="18"
              fill="none"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 18}
              strokeDashoffset={2 * Math.PI * 18 * (1 - timerPercent / 100)}
              className={`transition-[stroke] duration-300 ${remainingMs <= 5000 ? 'stroke-incorrect' : remainingMs <= totalMs / 2 ? 'stroke-sun' : 'stroke-mint'}`}
            />
          </svg>
          <span
            className={`absolute inset-0 flex items-center justify-center font-mono text-sm font-bold tabular-nums ${
              remainingMs <= 5000 ? 'text-incorrect motion-safe:animate-pulse' : 'text-ink/70'
            }`}
            aria-hidden
          >
            {Math.ceil(remainingMs / 1000)}
          </span>
        </div>
      </div>

      {/* Question */}
      <div
        key={question.position}
        className="relative mt-3 rounded-2xl bg-gradient-to-br from-grape/10 via-white to-sky/10 px-4 py-4 text-center shadow-sm ring-1 ring-sand motion-safe:animate-slide-in sm:py-7"
      >
        {phase === 'result' && result?.outcome === 'correct' && session.mode === 'standard' && result.credit_change > 0 && (
          <span
            key={cheer}
            className="pointer-events-none absolute right-3 top-2 z-10 rounded-full bg-sun px-2.5 py-0.5 text-sm font-bold text-ink shadow-md motion-safe:animate-float-up"
            aria-hidden
            data-testid="flying-credits"
          >
            +{result.credit_change} 🪙
          </span>
        )}
        {question.question_type === 'blank' ? (
          <p lang="ja" className="text-left font-heading text-2xl leading-relaxed text-ink sm:text-3xl sm:leading-relaxed" data-testid="grammar-sentence">
            <BlankSentence
              text={question.prompt}
              fill={phase === 'result' && result ? question.options[result.correct_index] : null}
              segs={question.ruby?.prompt}
              fillSegs={phase === 'result' && result ? question.ruby?.options[result.correct_index] : null}
            />
          </p>
        ) : (
          <p lang="ja" className="font-heading text-4xl text-ink sm:text-5xl">
            {question.question_type === 'reading' || question.question_type === 'writing' ? (
              `「${question.prompt}」`
            ) : (
              <RubyText text={question.prompt} segs={question.ruby?.prompt} />
            )}
          </p>
        )}
        <p className="mt-1 text-xs text-ink/60 sm:mt-3 sm:text-sm">
          {t(instructionKey(question.question_type))}
        </p>
      </div>

      {/* Options */}
      <ul key={`opts-${question.position}`} className="mt-3 grid grid-cols-2 gap-2 motion-safe:animate-slide-in sm:gap-3" style={{ animationDelay: '60ms' }}>
        {question.options.map((option, index) => {
          const isCorrect = result && index === result.correct_index
          const isWrongPick =
            result && result.outcome === 'wrong' && index === result.selected_index
          const isPending = phase === 'submitting' && pendingChoice === index
          let style = 'border-transparent bg-white shadow-sm ring-1 ring-sand hover:ring-indigo active:scale-[0.97]'
          if (isCorrect) style = 'border-transparent bg-correct text-white shadow-md motion-safe:animate-pop'
          else if (isWrongPick) style = 'border-transparent bg-incorrect text-white motion-safe:animate-shake'
          else if (isPending) style = 'border-indigo bg-indigo/10'
          else if (locked) style = 'border-transparent bg-white opacity-50'
          return (
            <li key={index}>
              <button
                type="button"
                disabled={locked}
                onClick={() => submit('answer', index)}
                className={`flex h-full min-h-[3.25rem] w-full items-center gap-2 rounded-xl border-2 px-2.5 py-2 text-left transition-all disabled:cursor-default sm:gap-3 sm:px-4 sm:py-3 ${style}`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                    isCorrect || isWrongPick ? 'bg-white/25' : BUBBLES[index]
                  }`}
                  aria-hidden={isCorrect || isWrongPick ? true : undefined}
                >
                  {isCorrect ? '✓' : isWrongPick ? '✗' : LETTERS[index]}
                </span>
                {(isCorrect || isWrongPick) && (
                  <span className="sr-only">{isCorrect ? t('quiz.correct') : t('quiz.wrong')}</span>
                )}
                <span
                  lang={question.question_type === 'meaning' ? undefined : 'ja'}
                  className={
                    question.question_type === 'reading' || question.question_type === 'writing'
                      ? 'text-lg leading-tight'
                      : question.question_type === 'blank'
                        ? 'text-base leading-tight sm:text-lg'
                        : 'text-sm leading-snug sm:text-base'
                  }
                >
                  <RubyText text={option} segs={question.ruby?.options[index]} />
                </span>
                {isPending && <Spinner className="ml-auto h-4 w-4 text-indigo" />}
              </button>
            </li>
          )
        })}
      </ul>

      {/* Feedback + controls */}
      {phase === 'result' && result ? (
        <div className={`mt-3 motion-safe:animate-rise rounded-2xl p-4 sm:p-5 ${result.outcome === 'correct' ? 'bg-correct/10 ring-1 ring-correct/20' : 'bg-white shadow-sm ring-1 ring-sand'}`} aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p
              className={`text-lg font-bold ${result.outcome === 'correct' ? 'text-correct' : 'text-incorrect'}`}
            >
              {result.outcome === 'correct' ? '🎉 ' : ''}
              {message}
            </p>
            {result.outcome === 'correct' && streak >= 2 && (
              <span className="motion-safe:animate-pop rounded-full bg-sun px-3 py-1 text-sm font-bold text-ink">
                {t('quiz.streak', { n: streak })}
              </span>
            )}
            {session.mode === 'standard' && result.credit_change !== 0 && (
              <span className="text-sm text-ink/60">
                {t('quiz.credits', { n: signed(result.credit_change) })}
              </span>
            )}
          </div>
          {result.outcome !== 'correct' && (
            <p className="mt-1 text-sm text-ink/80">
              {(() => {
                // "Correct answer: {answer}" with the answer's furigana (N5 vocabulary)
                const [before, after = ''] = t('quiz.correctAnswerIs', { answer: '\u0000' }).split('\u0000')
                return (
                  <>
                    {before}
                    <RubyText text={question.options[result.correct_index]} segs={question.ruby?.options[result.correct_index]} />
                    {after}
                  </>
                )
              })()}
            </p>
          )}
          {explanation && (
            <p className="mt-1 whitespace-pre-line text-sm text-ink/70" data-testid="explanation">
              {question.ruby ? <RubyExplanation text={explanation} first={result.explanation_ruby} /> : explanation}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            {session.mode === 'standard' ? (
              result.outcome !== 'correct' ? (
                <span className="text-xs text-ink/50">{t('quiz.autoSaved')}</span>
              ) : saved ? (
                <span className="text-xs text-correct">{t('quiz.saved')}</span>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await saveToNotebook(sessionId, question.position)
                    if (!res.error) setSaved(true)
                  }}
                  className="text-sm text-indigo hover:underline"
                >
                  {t('quiz.saveNotebook')}
                </button>
              )
            ) : (
              <span />
            )}
            <button
              type="button"
              disabled={advancing}
              onClick={async () => {
                setAdvancing(true)
                if (result.finished) {
                  goToResults()
                  return
                }
                await loadCurrent(false)
                setAdvancing(false)
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo px-6 py-3 text-base font-semibold text-white shadow-md transition hover:bg-indigo/90 active:scale-[0.96] disabled:cursor-wait disabled:opacity-80"
              autoFocus
              ref={nextButton}
            >
              {advancing && <Spinner className="h-3.5 w-3.5" />}
              {result.finished ? t('quiz.finish') : t('quiz.next')}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between">
          <Link href="/jlpt" className="text-sm text-ink/50 hover:text-ink">
            {t('quiz.leave')}
          </Link>
          <button
            type="button"
            disabled={locked}
            onClick={() => {
              setSkipping(true)
              submit('skip').finally(() => setSkipping(false))
            }}
            className="rounded-full bg-white px-6 py-2.5 text-sm font-medium text-ink/70 shadow-sm ring-1 ring-sand transition active:scale-[0.95] disabled:opacity-50"
          >
            {skipping && <Spinner className="mr-2 inline h-3.5 w-3.5 align-[-2px]" />}
            {t('quiz.skip')}
          </button>
        </div>
      )}

      {rushWarning && phase === 'result' && (
        <RushWarning
          labels={{ title: t('quiz.rush.title'), body: t('quiz.rush.body'), ok: t('quiz.rush.ok') }}
          onClose={closeRushWarning}
        />
      )}
    </section>
  )
}
