'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { makeT, type DictKey, type Lang } from '@/lib/i18n'
import { Celebrations, Confetti } from '@/components/celebrations'
import { useJaVoice } from '@/components/zero/use-voice'
import { dailyQuizCompleteAction, type DailyResult } from '@/app/actions/daily'
import { THEME_EMOJI, exampleIn, makeDailyQuiz, meaningIn, sayOf, type DailyItem, type DailyTheme, type QuizQuestion } from '@/lib/daily/themes'

type Phase = 'ready' | 'quiz' | 'result'

export function DailyQuiz({
  lang,
  theme,
  items,
  passPct,
  credits,
  passedBefore,
  userId,
}: {
  lang: Lang
  theme: DailyTheme
  items: DailyItem[]
  passPct: number
  credits: number
  passedBefore: boolean
  userId: string
}) {
  const t = makeT(lang)
  const voice = useJaVoice()
  const byId = useMemo(() => Object.fromEntries(items.map((i) => [i.id, i])), [items])
  const [phase, setPhase] = useState<Phase>('ready')
  const [qs, setQs] = useState<QuizQuestion[]>([])
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [correct, setCorrect] = useState(0)
  const [result, setResult] = useState<DailyResult | null>(null)
  const [fire, setFire] = useState(0)
  const [pending, start] = useTransition()
  const name = t(`daily.theme.${theme}` as DictKey)
  const q = qs[at]

  const begin = () => {
    setQs(makeDailyQuiz(items, { voice: voice.ready }))
    setAt(0)
    setPicked(null)
    setCorrect(0)
    setResult(null)
    setPhase('quiz')
  }

  // listening questions play by themselves
  useEffect(() => {
    if (phase === 'quiz' && q?.kind === 'listen') {
      const id = window.setTimeout(() => voice.speak(sayOf(q.item)), 250)
      return () => window.clearTimeout(id)
    }
  }, [phase, q, voice])

  const choose = (id: string) => {
    if (picked || !q) return
    setPicked(id)
    if (id === q.item.id) setCorrect((c) => c + 1)
    else voice.speak(sayOf(q.item))
  }

  const next = () => {
    if (at + 1 < qs.length) {
      setAt(at + 1)
      setPicked(null)
      return
    }
    const total = qs.length
    const right = correct
    start(async () => {
      const r = await dailyQuizCompleteAction(theme, right, total)
      setResult(r)
      setPhase('result')
      if (r.ok && r.passed) setFire((f) => f + 1)
    })
  }

  if (items.length < 4) {
    return (
      <section className="mx-auto max-w-md px-4 py-10 text-center">
        <p className="text-sm text-ink/60">{t('daily.quizTooFew')}</p>
        <Link href={`/daily/${theme}`} className="mt-4 inline-block font-semibold text-indigo underline">
          ← {name}
        </Link>
      </section>
    )
  }

  const optionText = (id: string) => {
    const it = byId[id]
    if (!it || !q) return ''
    return q.kind === 'meaning' ? meaningIn(it, lang) : it.ja
  }

  return (
    <section className="mx-auto max-w-md px-4 pb-16 pt-4" data-testid="daily-quiz">
      <Confetti fire={fire} />
      {result?.ok && result.passed && <Celebrations lang={lang} userId={userId} checkBadges />}
      <Link href={`/daily/${theme}`} className="text-sm text-ink/60 hover:text-ink">
        ← {name}
      </Link>

      {phase === 'ready' && (
        <div className="mt-6 animate-rise rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-sand" data-testid="daily-quiz-ready">
          <p className="text-5xl" aria-hidden>
            {THEME_EMOJI[theme]}
          </p>
          <h1 className="mt-3 font-heading text-2xl text-ink">{t('daily.quizTitle', { name })}</h1>
          <p className="mt-2 text-sm text-ink/60">{t('daily.quizRules', { n: Math.min(10, items.length), pass: passPct })}</p>
          {!passedBefore && credits > 0 && <p className="mt-1 text-sm font-semibold text-correct">{t('daily.quizCredits', { n: credits })}</p>}
          <p className="mt-3 text-xs text-ink/50">{voice.ready ? `🔊 ${t('zero.soundTip')}` : t('daily.quizNoVoice')}</p>
          <button
            type="button"
            onClick={begin}
            className="mt-5 w-full rounded-2xl bg-vermillion py-4 font-heading text-lg text-white shadow-sm active:scale-[0.97]"
            data-testid="daily-quiz-start"
          >
            {t('daily.quizGo')}
          </button>
        </div>
      )}

      {phase === 'quiz' && q && (
        <div className="mt-4" data-testid="daily-question" data-kind={q.kind}>
          <div className="flex items-center justify-between text-xs font-semibold text-ink/50">
            <span>
              {at + 1} / {qs.length}
            </span>
            <span>✓ {correct}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand/60">
            <div className="h-full rounded-full bg-indigo transition-all" style={{ width: `${((at + (picked ? 1 : 0)) / qs.length) * 100}%` }} />
          </div>

          <div key={at} className="mt-5 animate-rise rounded-2xl bg-white p-5 text-center shadow-sm ring-1 ring-sand">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink/45">{t(`daily.q.${q.kind}` as DictKey)}</p>
            {q.kind === 'meaning' && (
              <p lang="ja" className="mt-3 font-heading text-4xl text-ink" data-testid="daily-q-prompt">
                {q.item.ja}
              </p>
            )}
            {q.kind === 'reverse' && (
              <p className="mt-3 font-heading text-2xl text-ink" data-testid="daily-q-prompt">
                {meaningIn(q.item, lang)}
              </p>
            )}
            {q.kind === 'listen' && (
              <button
                type="button"
                onClick={() => voice.speak(sayOf(q.item))}
                className="mt-3 inline-flex h-20 w-20 items-center justify-center rounded-full bg-indigo/10 text-4xl text-indigo active:scale-90"
                aria-label={t('daily.listen')}
                data-testid="daily-q-play"
              >
                🔊
              </button>
            )}
            {q.kind === 'blank' && (
              <p lang="ja" className="mt-3 text-xl leading-relaxed text-ink" data-testid="daily-q-prompt">
                {q.before}
                <span className="mx-1 inline-block min-w-[3em] border-b-2 border-indigo text-indigo">{picked ? q.item.ja : '　'}</span>
                {q.after}
              </p>
            )}
            {q.kind === 'blank' && exampleIn(q.item, lang) && (
              <p className="mt-2 text-sm text-ink/55" data-testid="daily-q-hint">
                {exampleIn(q.item, lang)}
              </p>
            )}
            {(q.kind === 'meaning' || q.kind === 'blank') && q.item.kana && q.item.kana !== q.item.ja && picked && (
              <p lang="ja" className="mt-1 text-sm text-ink/50">
                {q.item.kana}
              </p>
            )}
          </div>

          <ul className="mt-4 grid grid-cols-2 gap-2.5">
            {q.options.map((id) => {
              const isRight = id === q.item.id
              const look = !picked
                ? 'bg-white ring-sand hover:ring-indigo/40'
                : isRight
                  ? 'bg-correct text-white ring-correct'
                  : id === picked
                    ? 'bg-incorrect text-white ring-incorrect'
                    : 'bg-white text-ink/40 ring-sand'
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => choose(id)}
                    disabled={!!picked}
                    lang={q.kind === 'meaning' ? undefined : 'ja'}
                    className={`flex min-h-[64px] w-full items-center justify-center rounded-2xl px-2 py-3 text-center font-semibold shadow-sm ring-1 transition active:scale-[0.97] ${q.kind === 'meaning' ? 'text-sm' : 'text-xl'} ${look}`}
                    data-testid="daily-option"
                    data-right={isRight ? '1' : '0'}
                  >
                    {optionText(id)}
                  </button>
                </li>
              )
            })}
          </ul>

          {picked && (
            <div className="mt-4 animate-rise">
              <p className={`text-center font-heading text-lg ${picked === q.item.id ? 'text-correct' : 'text-incorrect'}`} data-testid="daily-feedback">
                {picked === q.item.id ? t('daily.right') : t('daily.wrong', { ja: q.item.ja, meaning: meaningIn(q.item, lang) })}
              </p>
              <button
                type="button"
                onClick={next}
                disabled={pending}
                className="mt-3 w-full rounded-2xl bg-indigo py-3.5 font-heading text-lg text-white shadow-sm active:scale-[0.97] disabled:opacity-60"
                data-testid="daily-next"
              >
                {at + 1 < qs.length ? t('daily.next') : t('daily.finish')}
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'result' && result && (
        <div className="mt-6 animate-rise rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-sand" data-testid="daily-result" data-passed={result.passed ? '1' : '0'}>
          {!result.ok ? (
            <p className="text-sm text-incorrect">{result.error}</p>
          ) : (
            <>
              <p className="text-5xl" aria-hidden>
                {result.passed ? '🎉' : '💪'}
              </p>
              <p className="mt-2 font-heading text-4xl tabular-nums text-ink" data-testid="daily-score">
                {result.score}%
              </p>
              <p className="mt-2 font-heading text-lg text-ink">{result.passed ? t('daily.passed') : t('daily.notYet', { pass: result.pass_pct ?? passPct })}</p>
              {!!result.credits && (
                <p className="mt-2 text-sm font-semibold text-correct" data-testid="daily-credits">
                  {t('daily.creditsGot', { n: result.credits })}
                </p>
              )}
              <p className="mt-1 text-xs text-ink/50">{t('daily.themeNow', { n: result.pct ?? 0 })}</p>
            </>
          )}
          <button
            type="button"
            onClick={begin}
            className="mt-5 w-full rounded-2xl bg-vermillion py-3.5 font-heading text-lg text-white shadow-sm active:scale-[0.97]"
            data-testid="daily-quiz-again"
          >
            {t('daily.quizAgain')}
          </button>
          <Link href="/daily" className="mt-3 block text-sm font-semibold text-indigo underline" data-testid="daily-back-home">
            {t('daily.backHome')}
          </Link>
        </div>
      )}
    </section>
  )
}
