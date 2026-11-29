'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { getCurrentQuestion, saveToNotebook, submitAnswer } from '@/app/quiz/actions'
import { Spinner } from '@/components/ui/spinner'
import { format, getDictionary, type DictKey, type Lang } from '@/lib/i18n'
import { categoryLabel, scopeLabel, signed } from '@/lib/labels'
import type { PublicQuestion, QuizResult, QuizSessionInfo } from '@/lib/types'

type Phase = 'loading' | 'question' | 'submitting' | 'result' | 'error'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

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
  const [now, setNow] = useState(() => Date.now())
  const deadline = useRef<number>(0)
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
  }, [loadCurrent])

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
      setPhase('result')
    },
    [question, sessionId, t]
  )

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
  const totalMs = session.seconds_per_question * 1000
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
    <section className="mx-auto max-w-2xl px-5 py-8 sm:py-12">
      {/* Header: level, category, question number, progress */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink/60">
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
      <div
        className="mt-3 h-1.5 w-full rounded-full bg-sand/50"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answeredCount}
      >
        <div className="h-1.5 rounded-full bg-indigo transition-all" style={{ width: `${progressPercent}%` }} />
      </div>

      {/* Timer */}
      <div className="mt-6 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand/40">
          <div
            className={`h-2 rounded-full ${remainingMs <= 5000 ? 'bg-vermillion' : 'bg-indigo/70'}`}
            style={{ width: `${timerPercent}%` }}
          />
        </div>
        <span
          className={`w-10 text-right font-mono text-sm tabular-nums ${remainingMs <= 5000 ? 'text-vermillion' : 'text-ink/70'}`}
          aria-live="off"
        >
          {t('quiz.seconds', { n: Math.ceil(remainingMs / 1000) })}
        </span>
      </div>

      {/* Question */}
      <div className="mt-8 rounded-sm border border-sand/60 bg-white/40 px-5 py-8 text-center">
        <p lang="ja" className="font-heading text-4xl text-ink sm:text-5xl">
          {question.question_type === 'reading' ? `「${question.prompt}」` : question.prompt}
        </p>
        <p className="mt-4 text-sm text-ink/60">
          {question.question_type === 'reading' ? t('quiz.instruction.reading') : t('quiz.instruction.meaning')}
        </p>
      </div>

      {/* Options */}
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {question.options.map((option, index) => {
          const isCorrect = result && index === result.correct_index
          const isWrongPick =
            result && result.outcome === 'wrong' && index === result.selected_index
          const isPending = phase === 'submitting' && pendingChoice === index
          let style = 'border-sand bg-paper hover:border-indigo hover:bg-indigo/5'
          if (isCorrect) style = 'border-correct bg-correct/10 text-correct'
          else if (isWrongPick) style = 'border-incorrect bg-incorrect/10 text-incorrect'
          else if (isPending) style = 'border-indigo bg-indigo/10'
          else if (locked) style = 'border-sand/60 bg-paper opacity-60'
          return (
            <li key={index}>
              <button
                type="button"
                disabled={locked}
                onClick={() => submit('answer', index)}
                className={`flex min-h-[3.5rem] w-full items-center gap-3 rounded-sm border px-4 py-3 text-left transition-colors disabled:cursor-default ${style}`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium ${
                    isCorrect ? 'border-correct bg-correct text-paper' : isWrongPick ? 'border-incorrect bg-incorrect text-paper' : 'border-current'
                  }`}
                  aria-hidden={isCorrect || isWrongPick ? true : undefined}
                >
                  {isCorrect ? '✓' : isWrongPick ? '✗' : LETTERS[index]}
                </span>
                {(isCorrect || isWrongPick) && (
                  <span className="sr-only">{isCorrect ? t('quiz.correct') : t('quiz.wrong')}</span>
                )}
                <span lang={question.question_type === 'reading' ? 'ja' : undefined} className="text-lg">
                  {option}
                </span>
                {isPending && <Spinner className="ml-auto h-4 w-4 text-indigo" />}
              </button>
            </li>
          )
        })}
      </ul>

      {/* Feedback + controls */}
      {phase === 'result' && result ? (
        <div className="mt-6 rounded-sm border border-sand/60 p-5" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p
              className={`font-medium ${result.outcome === 'correct' ? 'text-correct' : 'text-incorrect'}`}
            >
              {message}
            </p>
            {session.mode === 'standard' && result.credit_change !== 0 && (
              <span className="text-sm text-ink/60">
                {t('quiz.credits', { n: signed(result.credit_change) })}
              </span>
            )}
          </div>
          {result.outcome !== 'correct' && (
            <p className="mt-2 text-sm text-ink/80">
              {t('quiz.correctAnswerIs', { answer: question.options[result.correct_index] })}
            </p>
          )}
          {explanation && <p className="mt-2 text-sm text-ink/70">{explanation}</p>}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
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
              className="inline-flex items-center gap-2 rounded-sm bg-indigo px-6 py-3 text-sm font-medium text-paper hover:bg-indigo/90 disabled:cursor-wait disabled:opacity-80"
              autoFocus
            >
              {advancing && <Spinner className="h-3.5 w-3.5" />}
              {result.finished ? t('quiz.finish') : t('quiz.next')}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex items-center justify-between">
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
            className="rounded-sm border border-sand px-5 py-2.5 text-sm text-ink/70 hover:border-ink/40 disabled:opacity-50"
          >
            {skipping && <Spinner className="mr-2 inline h-3.5 w-3.5 align-[-2px]" />}
            {t('quiz.skip')}
          </button>
        </div>
      )}
    </section>
  )
}
