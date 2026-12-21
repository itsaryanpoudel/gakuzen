'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { Celebrations, Confetti } from '@/components/celebrations'
import { zeroCompleteAction, type ZeroResult } from '@/app/actions/zero'
import { KANA_BY_CH, hiraOf, speakText } from '@/lib/zero/kana'
import { LESSONS, makeQuiz, shuffle, starsFor, type Card, type Question } from '@/lib/zero/course'
import { ITEMS, SENTS, isKanjiText, itemSay } from '@/lib/zero/items'
import { GakuzenSensei, type SenseiPose } from './gakuzen-sensei'
import { useJaVoice } from './use-voice'

/** The words one lesson needs (picked on the server from text-<lang>.ts). */
export interface LessonText {
  title: string
  intro: string
  stories: Record<string, string>
  words: Record<string, string>
  rules: Record<string, { title: string; body: string }>
  pairs: Record<string, string>
  /** part 2: what each example sentence means */
  sents: Record<string, string>
}

/** The meaning shown for a part 2 word or sentence. */
export function meaningOf(text: LessonText, id: string): string {
  return ITEMS[id]?.lit ?? text.words[id] ?? text.sents[id] ?? id
}

/** match questions: [left, right] pairs (kana → romaji, word → itself shown as its meaning) */
function matchPairs(q?: Question): [string, string][] | null {
  if (q?.kind === 'match') return q.pairs
  if (q?.kind === 'wmatch') return q.pairs.map((id) => [id, id])
  return null
}

const plainRo = (ro: string) => ro.replace(/[[\]]/g, '')

type Phase = 'intro' | 'cards' | 'ready' | 'quiz' | 'result'

const isKata = (ch: string) => /[\u30a0-\u30ff]/.test(ch)

/** The sensei with a speech bubble. */
function Speech({ pose, children, size = 120 }: { pose: SenseiPose; children: React.ReactNode; size?: number }) {
  return (
    <div className="flex items-end gap-2">
      <GakuzenSensei pose={pose} size={size} className="shrink-0" />
      <div className="relative mb-6 flex-1 animate-rise rounded-2xl bg-white px-4 py-3 text-[15px] leading-relaxed text-ink shadow-sm ring-1 ring-sand" data-testid="zero-bubble">
        <span className="absolute -left-2 bottom-4 h-4 w-4 rotate-45 bg-white ring-1 ring-sand [clip-path:polygon(0_0,0_100%,100%_100%)]" aria-hidden />
        {children}
      </div>
    </div>
  )
}

function SoundButton({ onClick, label, big = false }: { onClick: () => void; label: string; big?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`inline-flex items-center justify-center rounded-full bg-indigo/10 text-indigo transition hover:bg-indigo/20 active:scale-90 ${big ? 'h-20 w-20 text-4xl' : 'h-10 w-10 text-xl'}`}
      data-testid="zero-sound"
    >
      🔊
    </button>
  )
}

/** A word with the character being learned in orange. */
function Highlight({ word, ch }: { word: string; ch: string }) {
  const parts = ch && word.includes(ch) ? word.split(ch) : [word]
  return (
    <span lang="ja">
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && <span className="text-vermillion">{ch}</span>}
        </span>
      ))}
    </span>
  )
}

export function ZeroLesson({
  n,
  lang,
  userId,
  text,
  nextOpen,
  passedBefore,
}: {
  n: number
  lang: Lang
  userId: string
  text: LessonText
  /** the next lesson exists in the app and is open to the admin's setting */
  nextOpen: boolean
  passedBefore: boolean
}) {
  const t = useMemo(() => makeT(lang), [lang])
  const def = LESSONS[n]
  const voice = useJaVoice()
  const say = useCallback((s: string) => voice.speak(speakText(s)), [voice])
  /** part 2 words and sentences */
  const sayItem = useCallback((id: string) => voice.speak(itemSay(id)), [voice])
  const mean = useCallback((id: string) => meaningOf(text, id), [text])

  const [phase, setPhase] = useState<Phase>('intro')
  const [card, setCard] = useState(0)
  const [qs, setQs] = useState<Question[]>([])
  const [qi, setQi] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  // match questions
  const [left, setLeft] = useState<string | null>(null)
  const [matched, setMatched] = useState<string[]>([])
  const [slip, setSlip] = useState(false)
  const [shakeKey, setShakeKey] = useState('')
  const [matchOrder, setMatchOrder] = useState<{ l: string[]; r: string[] }>({ l: [], r: [] })
  // result
  const [result, setResult] = useState<ZeroResult | null>(null)
  const [saving, setSaving] = useState(false)
  const [fire, setFire] = useState(0)

  const q = qs[qi]
  const pairs = matchPairs(q)
  const answered = q ? (pairs ? matched.length === pairs.length : picked !== null) : false
  const wasRight = q ? (pairs ? !slip : 'answer' in q && picked === q.answer) : false

  const startQuiz = () => {
    const list = makeQuiz(def, { voice: voice.ready, meaning: mean })
    setQs(list)
    setQi(0)
    setCorrect(0)
    setPicked(null)
    setResult(null)
    setupMatch(list[0])
    setPhase('quiz')
  }

  function setupMatch(next?: Question) {
    setLeft(null)
    setMatched([])
    setSlip(false)
    const np = matchPairs(next)
    if (np) setMatchOrder({ l: shuffle(np.map((p) => p[0])), r: shuffle(np.map((p) => p[1])) })
  }

  // a new listening question plays its sound by itself
  useEffect(() => {
    if (phase !== 'quiz' || !q) return
    if (q.kind === 'listen') say(q.ch)
    if (q.kind === 'word' && voice.ready) say(q.say)
    if (q.kind === 'hear') sayItem(q.id)
  }, [phase, qi]) // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (opt: string) => {
    if (!q || !('answer' in q) || picked !== null) return
    setPicked(opt)
    if (opt === q.answer) setCorrect((c) => c + 1)
    if (q.kind === 'see') say(q.ch)
    else if (q.kind === 'say') say(q.answer)
    else if (q.kind === 'mean' || q.kind === 'read' || q.kind === 'smean' || q.kind === 'fill') sayItem(q.id)
    else if (q.kind === 'pick') sayItem(q.answer)
  }

  const tapLeft = (ch: string) => {
    if (matched.includes(ch)) return
    setLeft(ch)
    if (q?.kind === 'wmatch') sayItem(ch)
    else say(ch)
  }
  const tapRight = (ro: string) => {
    if (!pairs || !left) return
    const pair = pairs.find((p) => p[0] === left)
    if (pair && pair[1] === ro) {
      const done = [...matched, left]
      setMatched(done)
      setLeft(null)
      if (done.length === pairs.length && !slip) setCorrect((c) => c + 1)
    } else {
      setSlip(true)
      setShakeKey(`${left}-${ro}-${Date.now()}`)
    }
  }

  const finish = async (score: number) => {
    setPhase('result')
    setSaving(true)
    const r = await zeroCompleteAction(n, score, qs.length)
    setSaving(false)
    setResult(r)
    if (r.ok && r.passed) setFire(Date.now())
  }

  const nextQuestion = () => {
    if (qi + 1 >= qs.length) {
      void finish(correct)
      return
    }
    setQi(qi + 1)
    setPicked(null)
    setupMatch(qs[qi + 1])
  }

  // ------------------------------------------------------------------
  const steps = def.cards.length + qs.length
  const done = phase === 'intro' ? 0 : phase === 'cards' ? card : phase === 'ready' ? def.cards.length : phase === 'quiz' ? def.cards.length + qi : steps
  const pct = steps ? Math.round((100 * done) / Math.max(steps, def.cards.length + def.size)) : 0

  const top = (
    <div className="flex items-center gap-3">
      <Link href="/zero" className="rounded-full px-2 py-1 text-xl text-ink/50 hover:bg-sand/40 hover:text-ink" aria-label={t('zero.backMap')} data-testid="zero-close">
        ✕
      </Link>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-sand/60">
        <div className="h-full rounded-full bg-gradient-to-r from-[#38D9A9] to-[#0CA678] transition-all duration-500" style={{ width: `${phase === 'result' ? 100 : pct}%` }} />
      </div>
      <span className="text-xs font-semibold text-ink/50">{t('zero.lesson', { n })}</span>
    </div>
  )

  return (
    <div className="mx-auto max-w-md px-4 pb-10 pt-4" data-testid="zero-lesson" data-phase={phase}>
      <Confetti fire={fire} />
      {top}

      {phase === 'intro' && (
        <div className="mt-6 animate-fade-in">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-indigo/70">{t('zero.lesson', { n })}</p>
          <h1 className="mt-1 text-center font-heading text-2xl text-ink" data-testid="zero-title">
            {text.title}
          </h1>
          <div className="mt-6">
            <Speech pose="wave" size={140}>
              {text.intro}
            </Speech>
          </div>
          {voice.ready ? (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-indigo/5 px-3 py-2.5 text-sm text-ink/80 ring-1 ring-indigo/15" data-testid="zero-sound-tip">
              <span aria-hidden className="text-lg leading-none">🔊</span>
              <span>{t('zero.soundTip')}</span>
            </p>
          ) : (
            <p className="mt-3 rounded-xl bg-sun/10 px-3 py-2 text-xs text-ink/70">{t('zero.noVoice')}</p>
          )}
          <button
            type="button"
            onClick={() => {
              setCard(0)
              setPhase('cards')
            }}
            className="mt-6 w-full rounded-2xl bg-indigo py-4 font-heading text-lg text-white shadow-sm transition active:scale-[0.97]"
            data-testid="zero-begin"
          >
            {t('zero.begin')} →
          </button>
        </div>
      )}

      {phase === 'cards' && (
        <div className="mt-5">
          <p className="text-center text-xs text-ink/45">{t('zero.cardOf', { n: card + 1, total: def.cards.length })}</p>
          <div key={card} className="mt-2 animate-slide-in">
            <CardView card={def.cards[card]} text={text} say={say} sayItem={sayItem} voice={voice.ready} t={t} />
          </div>
          <div className="mt-5 flex gap-3">
            {card > 0 && (
              <button type="button" onClick={() => setCard(card - 1)} className="rounded-2xl bg-white px-5 py-3.5 text-sm font-semibold text-ink/70 ring-1 ring-sand active:scale-[0.97]" data-testid="zero-prev">
                ← {t('zero.back')}
              </button>
            )}
            <button
              type="button"
              onClick={() => (card + 1 < def.cards.length ? setCard(card + 1) : setPhase('ready'))}
              className="flex-1 rounded-2xl bg-indigo py-3.5 font-heading text-lg text-white shadow-sm transition active:scale-[0.97]"
              data-testid="zero-next"
            >
              {t('zero.next')} →
            </button>
          </div>
        </div>
      )}

      {phase === 'ready' && (
        <div className="mt-8 animate-fade-in">
          <Speech pose="cheer" size={140}>
            {t('zero.quizTime', { n: def.size })}
          </Speech>
          {voice.ready && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-indigo/5 px-3 py-2.5 text-sm text-ink/80 ring-1 ring-indigo/15" data-testid="zero-sound-tip-quiz">
              <span aria-hidden className="text-lg leading-none">🔊</span>
              <span>{t('zero.soundTip')}</span>
            </p>
          )}
          <button type="button" onClick={startQuiz} className="mt-6 w-full rounded-2xl bg-vermillion py-4 font-heading text-lg text-white shadow-sm transition active:scale-[0.97]" data-testid="zero-start-quiz">
            {t('zero.startQuiz')} ✏️
          </button>
          <button type="button" onClick={() => { setCard(0); setPhase('cards') }} className="mt-3 w-full py-2 text-sm text-indigo hover:underline">
            ← {t('zero.reviewCards')}
          </button>
        </div>
      )}

      {phase === 'quiz' && q && (
        <div className="mt-5" data-testid="zero-q" data-kind={q.kind}>
          <p className="text-center text-xs text-ink/45">{t('zero.qOf', { n: qi + 1, total: qs.length })}</p>
          <div key={qi} className="mt-2 animate-slide-in">
            <QuestionView
              q={q}
              t={t}
              voice={voice.ready}
              say={say}
              sayItem={sayItem}
              mean={mean}
              picked={picked}
              choose={choose}
              match={{ order: matchOrder, left, matched, tapLeft, tapRight, shakeKey }}
            />
          </div>
          {answered && (
            <div
              className={`mt-5 animate-rise rounded-2xl px-4 py-3 ${wasRight ? 'bg-correct/10 text-correct' : 'bg-incorrect/10 text-incorrect'}`}
              data-testid="zero-feedback"
              data-right={wasRight ? '1' : '0'}
            >
              <p className="font-heading text-lg">
                {wasRight ? `✓ ${t('zero.right')}` : pairs ? `✗ ${t('zero.matchSlip')}` : `✗ ${t('zero.wrong', { a: answerText(q, mean) })}`}
              </p>
              {q.kind === 'word' && text.words[q.answer] && (
                <p className="mt-0.5 text-sm text-ink/70">
                  <span lang="ja">{q.answer}</span> = {text.words[q.answer]}
                </p>
              )}
              <AnswerNote q={q} mean={mean} />
              <button type="button" onClick={nextQuestion} className={`mt-3 w-full rounded-xl py-3 font-semibold text-white active:scale-[0.97] ${wasRight ? 'bg-correct' : 'bg-incorrect'}`} data-testid="zero-continue">
                {t('zero.continue')} →
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'result' && (
        <ResultView
          n={n}
          t={t}
          saving={saving}
          result={result}
          correct={correct}
          total={qs.length}
          nextOpen={nextOpen}
          passedBefore={passedBefore}
          retrySave={() => void finish(correct)}
          again={() => setPhase('ready')}
          lang={lang}
          userId={userId}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------
type TFn = ReturnType<typeof makeT>

function CardView({ card, text, say, sayItem, voice, t }: { card: Card; text: LessonText; say: (s: string) => void; sayItem: (id: string) => void; voice: boolean; t: TFn }) {
  if (card.t === 'items' || card.t === 'kanji' || card.t === 'kgrid' || card.t === 'sents') {
    return <Part2Card card={card} text={text} sayItem={sayItem} voice={voice} t={t} />
  }
  if (card.t === 'kana') {
    const k = KANA_BY_CH[card.ch]
    const twin = isKata(card.ch) ? hiraOf(card.ch) : ''
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand" data-testid="zero-card" data-ch={card.ch}>
        <div className="flex items-center justify-center gap-4">
          <button type="button" onClick={() => say(card.ch)} lang="ja" className="font-heading text-[7rem] leading-none text-ink active:scale-95" data-testid="zero-big">
            {card.ch}
          </button>
          <div className="text-center">
            <p className="font-heading text-3xl text-indigo">{k.ro}</p>
            {voice && <div className="mt-2"><SoundButton onClick={() => say(card.ch)} label={t('zero.listen')} /></div>}
          </div>
        </div>
        {twin && twin !== card.ch && (
          <p className="mt-2 text-center text-sm text-ink/55">
            {t('zero.sameAs')} <span lang="ja" className="font-heading text-xl text-ink">{twin}</span>
          </p>
        )}
        <div className="mt-4 rounded-2xl bg-sun/10 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink/45">💡 {t('zero.story')}</p>
          <p className="mt-1 flex items-start gap-2 text-[15px] text-ink">
            {k.pic && <span className="text-2xl" aria-hidden>{k.pic}</span>}
            <span>{text.stories[card.ch]}</span>
          </p>
        </div>
        {k.word && (
          <button type="button" onClick={() => say(k.word)} className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-paper p-3 text-left active:scale-[0.98]">
            <span className="text-3xl" aria-hidden>{k.wordPic}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-heading text-2xl text-ink"><Highlight word={k.word} ch={card.ch} /></span>
              <span className="block text-xs text-ink/55">{k.wordRo} · {text.words[k.word]}</span>
            </span>
            {voice && <span className="text-indigo" aria-hidden>🔊</span>}
          </button>
        )}
      </div>
    )
  }
  if (card.t === 'rule') {
    const r = text.rules[card.id]
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand" data-testid="zero-card" data-rule={card.id}>
        <div className="flex items-center gap-3">
          <GakuzenSensei pose="teach" size={86} />
          <h2 className="font-heading text-xl text-ink">{r?.title}</h2>
        </div>
        {card.show && (
          <button type="button" onClick={() => say(card.say ?? card.show!.split(' ').filter((x) => !/[→+]/.test(x)).pop() ?? '')} lang="ja" className="mt-4 block w-full rounded-2xl bg-indigo/5 py-4 text-center font-heading text-4xl text-indigo">
            {card.show}
          </button>
        )}
        <p className="mt-4 text-[15px] leading-relaxed text-ink/80">{r?.body}</p>
      </div>
    )
  }
  if (card.t === 'group') {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand" data-testid="zero-card" data-group={card.chars.join('')}>
        <div className={`grid gap-2 ${card.chars.length > 5 ? 'grid-cols-4' : card.chars.length === 4 ? 'grid-cols-4' : card.chars.length === 3 ? 'grid-cols-3' : 'grid-cols-5'}`}>
          {card.chars.map((ch) => (
            <button key={ch} type="button" onClick={() => say(ch)} className="rounded-2xl bg-paper py-3 text-center active:scale-95">
              <span lang="ja" className="block font-heading text-4xl leading-tight text-ink">{ch}</span>
              <span className="block text-sm font-semibold text-indigo">{KANA_BY_CH[ch].ro}</span>
            </button>
          ))}
        </div>
        <ul className="mt-4 space-y-1.5">
          {card.chars.slice(0, 4).map((ch) => {
            const k = KANA_BY_CH[ch]
            return k.word ? (
              <li key={ch}>
                <button type="button" onClick={() => say(k.word)} className="flex w-full items-center gap-2 rounded-xl px-2 py-1 text-left hover:bg-paper">
                  <span className="text-xl" aria-hidden>{k.wordPic}</span>
                  <span className="font-heading text-lg text-ink"><Highlight word={k.word} ch={ch} /></span>
                  <span className="text-xs text-ink/55">{k.wordRo} · {text.words[k.word]}</span>
                </button>
              </li>
            ) : null
          })}
        </ul>
        <p className="mt-2 text-center text-xs text-ink/40">{t('zero.tapToHear')}</p>
      </div>
    )
  }
  if (card.t === 'pair') {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand" data-testid="zero-card" data-pair={card.id}>
        <div className="flex justify-center gap-3">
          {card.chars.map((ch) => (
            <button key={ch} type="button" onClick={() => say(ch)} className="w-24 rounded-2xl bg-paper py-3 text-center active:scale-95">
              <span lang="ja" className="block font-heading text-6xl leading-tight text-ink">{ch}</span>
              <span className="block font-semibold text-indigo">{KANA_BY_CH[ch].ro}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-2xl bg-sun/10 p-3">
          <span className="text-xl" aria-hidden>🔍</span>
          <p className="text-[15px] leading-relaxed text-ink">{text.pairs[card.id]}</p>
        </div>
      </div>
    )
  }
  // words
  const r = text.rules[card.id]
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand" data-testid="zero-card" data-words={card.id}>
      <h2 className="font-heading text-lg text-ink">{r?.title}</h2>
      <ul className="mt-3 space-y-2">
        {card.words.map(([w, ro, pic]) => (
          <li key={w}>
            <button type="button" onClick={() => say(w)} className="flex w-full items-center gap-3 rounded-2xl bg-paper p-3 text-left active:scale-[0.98]">
              <span className="text-3xl" aria-hidden>{pic}</span>
              <span className="min-w-0 flex-1">
                <span lang="ja" className="block font-heading text-2xl text-ink">{w}</span>
                <span className="block text-xs text-ink/55">{ro} · {text.words[w]}</span>
              </span>
              {voice && <span className="text-indigo" aria-hidden>🔊</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------------
function QuestionView({
  q,
  t,
  voice,
  say,
  sayItem,
  mean,
  picked,
  choose,
  match,
}: {
  q: Question
  t: TFn
  voice: boolean
  say: (s: string) => void
  sayItem: (id: string) => void
  mean: (id: string) => string
  picked: string | null
  choose: (o: string) => void
  match: {
    order: { l: string[]; r: string[] }
    left: string | null
    matched: string[]
    tapLeft: (ch: string) => void
    tapRight: (ro: string) => void
    shakeKey: string
  }
}) {
  if (q.kind === 'match' || q.kind === 'wmatch') {
    const pairs = matchPairs(q) ?? []
    const words = q.kind === 'wmatch'
    const doneRo = pairs.filter((p) => match.matched.includes(p[0])).map((p) => p[1])
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand">
        <p className="text-center font-heading text-lg text-ink">{words ? t('zero.q.wmatch') : t('zero.q.match')}</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="space-y-2">
            {match.order.l.map((ch) => {
              const ok = match.matched.includes(ch)
              return (
                <button
                  key={ch}
                  type="button"
                  disabled={ok}
                  onClick={() => match.tapLeft(ch)}
                  lang="ja"
                  className={`w-full rounded-2xl font-heading transition active:scale-95 ${words ? (ch.length > 8 ? 'min-h-[3.5rem] px-1 py-2 text-sm leading-tight' : ch.length > 5 ? 'min-h-[3.5rem] px-1 py-2 text-lg leading-tight' : 'min-h-[3.5rem] py-2 text-2xl') : 'py-3 text-3xl'} ${ok ? 'bg-correct/15 text-correct' : match.left === ch ? 'bg-indigo text-white' : 'bg-paper text-ink ring-1 ring-sand'}`}
                  data-testid="zero-match-l"
                  data-ch={ch}
                  data-ro={pairs.find((p) => p[0] === ch)?.[1]}
                >
                  {ch}
                </button>
              )
            })}
          </div>
          <div className="space-y-2">
            {match.order.r.map((ro) => {
              const ok = doneRo.includes(ro)
              return (
                <button
                  key={ro + match.shakeKey}
                  type="button"
                  disabled={ok}
                  onClick={() => match.tapRight(ro)}
                  className={`w-full rounded-2xl transition active:scale-95 ${words ? 'min-h-[3.5rem] px-2 py-2 text-sm font-semibold leading-snug' : 'py-3 font-heading text-2xl'} ${ok ? 'bg-correct/15 text-correct' : 'bg-paper text-ink ring-1 ring-sand'} ${match.shakeKey.includes(`-${ro}-`) ? 'animate-shake !ring-2 !ring-incorrect' : ''}`}
                  data-testid="zero-match-r"
                  data-ro={ro}
                >
                  {words ? mean(ro) : ro}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  if (q.kind === 'mean' || q.kind === 'pick' || q.kind === 'hear' || q.kind === 'read' || q.kind === 'fill' || q.kind === 'smean') {
    return <Part2Question q={q} t={t} voice={voice} sayItem={sayItem} mean={mean} picked={picked} choose={choose} />
  }

  const prompt =
    q.kind === 'see' ? t('zero.q.see') : q.kind === 'say' ? t('zero.q.say', { ro: q.ro }) : q.kind === 'listen' ? t('zero.q.listen') : voice ? t('zero.q.word') : t('zero.q.say', { ro: q.ro })
  const kanaOptions = q.kind !== 'see'
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand">
      <p className="text-center font-heading text-lg text-ink">{prompt}</p>
      <div className="mt-4 flex min-h-[7rem] items-center justify-center">
        {q.kind === 'see' && (
          <span lang="ja" className="font-heading text-[6.5rem] leading-none text-ink" data-testid="zero-q-ch">
            {q.ch}
          </span>
        )}
        {q.kind === 'say' && <span className="font-heading text-6xl text-indigo">{q.ro}</span>}
        {q.kind === 'listen' && <SoundButton big onClick={() => say(q.ch)} label={t('zero.listen')} />}
        {q.kind === 'word' && (voice ? <SoundButton big onClick={() => say(q.say)} label={t('zero.listen')} /> : <span className="font-heading text-5xl text-indigo">{q.ro}</span>)}
      </div>
      <div className={`mt-4 grid gap-3 ${q.options.length === 2 ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {q.options.map((o) => {
          const right = o === q.answer
          const state = picked === null ? 'idle' : right ? 'right' : picked === o ? 'wrong' : 'dim'
          return (
            <button
              key={o}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(o)}
              lang={kanaOptions ? 'ja' : undefined}
              className={`rounded-2xl py-4 font-heading transition active:scale-95 ${kanaOptions ? (q.kind === 'word' ? 'text-3xl' : 'text-4xl') : 'text-2xl'} ${
                state === 'right'
                  ? 'animate-pop bg-correct text-white'
                  : state === 'wrong'
                    ? 'animate-shake bg-incorrect text-white'
                    : state === 'dim'
                      ? 'bg-paper text-ink/30'
                      : 'bg-paper text-ink ring-1 ring-sand hover:ring-indigo'
              }`}
              data-testid="zero-opt"
              data-ok={right ? '1' : '0'}
            >
              {o}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------
function ResultView({
  n,
  t,
  saving,
  result,
  correct,
  total,
  nextOpen,
  passedBefore,
  retrySave,
  again,
  lang,
  userId,
}: {
  n: number
  t: TFn
  saving: boolean
  result: ZeroResult | null
  correct: number
  total: number
  nextOpen: boolean
  passedBefore: boolean
  retrySave: () => void
  again: () => void
  lang: Lang
  userId: string
}) {
  const stars = result?.ok ? (result.stars ?? 0) : starsFor(correct, total)
  const passed = result?.ok ? Boolean(result.passed) : stars > 0
  const msg = !passed ? t('zero.result.fail') : stars === 3 ? t('zero.result.pass3') : stars === 2 ? t('zero.result.pass2') : t('zero.result.pass1')
  return (
    <div className="mt-6 animate-fade-in text-center" data-testid="zero-result" data-passed={passed ? '1' : '0'} data-stars={stars}>
      {result?.ok && passed && <Celebrations lang={lang} userId={userId} checkBadges />}
      <div className="flex justify-center">
        <GakuzenSensei pose={passed ? 'cheer' : 'think'} size={150} />
      </div>
      <div className="mt-2 flex justify-center gap-2 text-5xl" aria-label={`${stars}/3`}>
        {[1, 2, 3].map((s) => (
          <span key={s} className={s <= stars ? 'animate-star-in' : 'opacity-20 grayscale'} style={{ animationDelay: `${s * 180}ms` }}>
            ⭐
          </span>
        ))}
      </div>
      <h2 className="mt-3 font-heading text-2xl text-ink" data-testid="zero-result-msg">{msg}</h2>
      <p className="mt-1 text-sm text-ink/60">{t('zero.result.score', { correct, total })}</p>

      {saving && <p className="mt-4 text-sm text-ink/50">{t('zero.saving')}</p>}
      {result && !result.ok && (
        <div className="mt-4 rounded-xl bg-incorrect/10 px-4 py-3 text-sm text-incorrect" data-testid="zero-save-error">
          <p>{result.error || t('zero.saveError')}</p>
          <button type="button" onClick={retrySave} className="mt-2 rounded-lg bg-incorrect px-4 py-2 font-semibold text-white">
            {t('zero.retrySave')}
          </button>
        </div>
      )}
      {result?.ok && (result.credits ?? 0) > 0 && (
        <p className="mx-auto mt-4 inline-block animate-pop rounded-full bg-sun/20 px-4 py-1.5 font-heading text-lg text-ink" data-testid="zero-credits">
          🪙 {t('zero.result.credits', { n: result.credits ?? 0 })}
        </p>
      )}
      {result?.ok && passed && !result.first && <p className="mt-3 text-xs text-ink/50">{t('zero.result.replayNote')}</p>}

      <div className="mt-6 space-y-3">
        {passed && n === 50 && result?.ok && (
          <Link href="/zero/certificate" className="block w-full animate-nudge rounded-2xl bg-gradient-to-b from-[#FFD43B] to-[#F59F00] py-4 font-heading text-lg text-white shadow-sm [--halo:245_159_0] active:scale-[0.97]" data-testid="zero-cert-link">
            🎓 {t('zero.cert.see')}
          </Link>
        )}
        {passed && nextOpen && (
          <Link href={`/zero/lesson/${n + 1}`} className="block w-full rounded-2xl bg-indigo py-4 font-heading text-lg text-white shadow-sm active:scale-[0.97]" data-testid="zero-next-lesson">
            {t('zero.nextLesson')} →
          </Link>
        )}
        <button
          type="button"
          onClick={again}
          className={`block w-full rounded-2xl py-3.5 font-heading text-lg active:scale-[0.97] ${passed ? 'bg-white text-ink ring-1 ring-sand' : 'bg-vermillion text-white shadow-sm'}`}
          data-testid="zero-retry"
        >
          ↻ {passed && stars < 3 ? t('zero.moreStars') : t('zero.tryAgain')}
        </button>
        <Link href="/zero" className="block py-2 text-sm text-indigo hover:underline" data-testid="zero-map-link">
          🗺️ {t('zero.backMap')}
        </Link>
      </div>
      {!passed && !passedBefore && <p className="mt-2 text-xs text-ink/45">{t('zero.result.locked')}</p>}
    </div>
  )
}

// ---------------------------------------------------------------------
// Part 2 (lessons 22–50): words, numbers, kanji, sentences
// ---------------------------------------------------------------------
type P2Question = Extract<Question, { kind: 'mean' | 'pick' | 'hear' | 'read' | 'fill' | 'smean' }>

/** How the right answer is written in "Not quite. The answer is …". */
function answerText(q: Question, mean: (id: string) => string): string {
  if (q.kind === 'mean' || q.kind === 'smean') return mean(q.answer)
  if (q.kind === 'read') return ITEMS[q.answer]?.kana ?? q.answer
  return 'answer' in q ? q.answer : ''
}

/** Under the right/wrong line: the word with its reading and meaning, or the whole sentence. */
function AnswerNote({ q, mean }: { q: Question; mean: (id: string) => string }) {
  if (q.kind === 'fill' || q.kind === 'smean') {
    const st = SENTS[q.id]
    return (
      <p className="mt-1 text-sm text-ink/75">
        <span lang="ja" className="font-heading text-base text-ink">{st.id}</span>
        <br />
        <span className="text-ink/50">{plainRo(st.ro)}</span> · {mean(st.id)}
      </p>
    )
  }
  if (q.kind === 'mean' || q.kind === 'pick' || q.kind === 'hear' || q.kind === 'read') {
    const it = ITEMS[q.id]
    if (!it) return null
    return (
      <p className="mt-0.5 text-sm text-ink/75" data-testid="zero-note">
        <span lang="ja" className="font-heading text-base text-ink">{it.id}</span>
        {it.kana && it.kana !== it.id && <span lang="ja"> ({it.kana})</span>} · {it.ro} = {mean(it.id)}
      </p>
    )
  }
  return null
}

/** A word in a list: picture (or the number), the word, romaji · meaning. */
function ItemRow({ id, text, sayItem, voice }: { id: string; text: LessonText; sayItem: (id: string) => void; voice: boolean }) {
  const it = ITEMS[id]
  if (!it) return null
  return (
    <li>
      <button type="button" onClick={() => sayItem(id)} className="flex w-full items-center gap-3 rounded-2xl bg-paper p-3 text-left active:scale-[0.98]" data-testid="zero-item" data-id={id}>
        {it.lit ? (
          <span className="min-w-[3.25rem] rounded-xl bg-indigo/10 px-1.5 py-1 text-center font-heading text-lg text-indigo">{it.lit}</span>
        ) : (
          <span className="w-[3.25rem] text-center text-3xl" aria-hidden>{it.pic}</span>
        )}
        <span className="min-w-0 flex-1">
          <span lang="ja" className={`block font-heading leading-tight text-ink ${it.id.length > 7 ? 'text-xl' : 'text-2xl'}`}>
            {it.id}
            {it.kana && it.kana !== it.id && <span className="ml-2 text-base text-ink/55">{it.kana}</span>}
          </span>
          <span className="block text-xs text-ink/55">
            {it.ro}
            {!it.lit && text.words[id] ? ` · ${text.words[id]}` : ''}
          </span>
        </span>
        {voice && <span className="text-indigo" aria-hidden>🔊</span>}
      </button>
    </li>
  )
}

function Part2Card({ card, text, sayItem, voice, t }: { card: Extract<Card, { t: 'items' | 'kanji' | 'kgrid' | 'sents' }>; text: LessonText; sayItem: (id: string) => void; voice: boolean; t: TFn }) {
  if (card.t === 'kanji') {
    const it = ITEMS[card.id]
    const glyph = it.big ?? it.id
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand" data-testid="zero-card" data-kanji={card.id}>
        <div className="flex items-center justify-center gap-5">
          <button type="button" onClick={() => sayItem(card.id)} lang="ja" className="font-heading text-[7rem] leading-none text-ink active:scale-95" data-testid="zero-big">
            {glyph}
          </button>
          <div className="min-w-0 text-left">
            <p lang="ja" className="font-heading text-2xl text-indigo">{it.alt ?? it.kana}</p>
            <p className="text-sm text-ink/55">{it.ro}</p>
            <p className="mt-1 font-heading text-xl text-ink">{it.lit ?? text.words[card.id]}</p>
            {voice && <div className="mt-2"><SoundButton onClick={() => sayItem(card.id)} label={t('zero.listen')} /></div>}
          </div>
        </div>
        {glyph !== it.id && (
          <p className="mt-2 text-center text-sm text-ink/60">
            <span lang="ja" className="font-heading text-xl text-ink">{it.id}</span> ({it.kana})
          </p>
        )}
        {text.stories[card.id] && (
          <div className="mt-4 rounded-2xl bg-sun/10 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink/45">💡 {t('zero.story')}</p>
            <p className="mt-1 text-[15px] text-ink">{text.stories[card.id]}</p>
          </div>
        )}
        {card.ex && card.ex.length > 0 && <ul className="mt-3 space-y-2">{card.ex.map((id) => <ItemRow key={id} id={id} text={text} sayItem={sayItem} voice={voice} />)}</ul>}
      </div>
    )
  }
  const r = text.rules[card.head]
  if (card.t === 'kgrid') {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand" data-testid="zero-card" data-kgrid={card.ids.join('')}>
        {r && <h2 className="font-heading text-lg text-ink">{r.title}</h2>}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {card.ids.map((id) => (
            <button key={id} type="button" onClick={() => sayItem(id)} className="rounded-2xl bg-paper py-3 text-center active:scale-95">
              <span lang="ja" className="block font-heading text-5xl leading-tight text-ink">{ITEMS[id].id}</span>
              <span lang="ja" className="block text-sm font-semibold text-indigo">{ITEMS[id].kana}</span>
              <span className="block text-xs text-ink/55">{ITEMS[id].lit ?? text.words[id]}</span>
            </button>
          ))}
        </div>
        <ul className="mt-3 space-y-1.5 text-[15px] text-ink">
          {card.ids.map((id) =>
            text.stories[id] ? (
              <li key={id} className="flex gap-2 rounded-xl bg-sun/10 px-3 py-2">
                <span lang="ja" className="font-heading text-lg">{id}</span>
                <span>{text.stories[id]}</span>
              </li>
            ) : null,
          )}
        </ul>
      </div>
    )
  }
  if (card.t === 'sents') {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand" data-testid="zero-card" data-sents={card.head}>
        {r && <h2 className="font-heading text-lg text-ink">{r.title}</h2>}
        <ul className="mt-3 space-y-2">
          {card.ids.map((id) => (
            <li key={id}>
              <button type="button" onClick={() => sayItem(id)} className="w-full rounded-2xl bg-paper p-3 text-left active:scale-[0.98]">
                <span lang="ja" className="block font-heading text-xl leading-snug text-ink [word-break:keep-all]">{id}</span>
                <span className="block text-xs text-ink/50">{plainRo(SENTS[id].ro)}</span>
                <span className="block text-sm text-ink/75">{text.sents[id]}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-center text-xs text-ink/40">{t('zero.spaces')}</p>
      </div>
    )
  }
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand" data-testid="zero-card" data-items={card.head}>
      {r && <h2 className="font-heading text-lg text-ink">{r.title}</h2>}
      <ul className="mt-3 space-y-2">
        {card.ids.map((id) => <ItemRow key={id} id={id} text={text} sayItem={sayItem} voice={voice} />)}
      </ul>
      {r?.body && <p className="mt-3 rounded-2xl bg-sun/10 p-3 text-[15px] leading-relaxed text-ink/80">💡 {r.body}</p>}
      <p className="mt-2 text-center text-xs text-ink/40">{t('zero.tapToHear')}</p>
    </div>
  )
}

function Part2Question({
  q,
  t,
  voice,
  sayItem,
  mean,
  picked,
  choose,
}: {
  q: P2Question
  t: TFn
  voice: boolean
  sayItem: (id: string) => void
  mean: (id: string) => string
  picked: string | null
  choose: (o: string) => void
}) {
  const it = ITEMS[q.id]
  const st = SENTS[q.id]
  // what each answer button shows
  const label = (o: string) => (q.kind === 'mean' || q.kind === 'smean' ? mean(o) : q.kind === 'read' ? (ITEMS[o]?.kana ?? o) : o)
  const meaningAnswers = q.kind === 'mean' || q.kind === 'smean'
  const maxLen = Math.max(...q.options.map((o) => label(o).length))
  // meanings: one font for all four; Japanese: one size for all four, never broken mid-word
  const long = meaningAnswers ? maxLen > 14 : maxLen > 7
  const optSize = meaningAnswers
    ? long
      ? 'text-base font-semibold'
      : 'font-heading text-xl'
    : `font-heading [word-break:keep-all] ${long ? (maxLen > 12 ? 'text-xl' : 'text-2xl') : maxLen > 5 ? 'text-xl' : maxLen > 3 ? 'text-2xl' : 'text-3xl'}`
  const prompt =
    q.kind === 'mean'
      ? t('zero.q.mean')
      : q.kind === 'pick'
        ? t('zero.q.pick')
        : q.kind === 'hear'
          ? t('zero.q.word')
          : q.kind === 'read'
            ? t('zero.q.read')
            : q.kind === 'fill'
              ? t('zero.q.fill')
              : t('zero.q.smean')
  const bigText = (s: string) => (isKanjiText(s) && s.length <= 3 ? 'text-[6rem] leading-none' : s.length > 9 ? 'text-3xl' : 'text-5xl')
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand">
      <p className="text-center font-heading text-lg text-ink">{prompt}</p>
      <div className="mt-4 flex min-h-[7rem] flex-col items-center justify-center gap-2 text-center">
        {(q.kind === 'mean' || q.kind === 'read') && it && (
          <button type="button" onClick={() => sayItem(q.id)} lang="ja" className={`font-heading text-ink active:scale-95 ${bigText(it.id)}`} data-testid="zero-q-ch">
            {it.id}
          </button>
        )}
        {q.kind === 'pick' && <span className="font-heading text-3xl text-indigo" data-testid="zero-q-mean">{mean(q.id)}</span>}
        {q.kind === 'hear' && (voice ? <SoundButton big onClick={() => sayItem(q.id)} label={t('zero.listen')} /> : <span className="font-heading text-3xl text-indigo">{it?.ro}</span>)}
        {q.kind === 'smean' && st && (
          <button type="button" onClick={() => sayItem(q.id)} lang="ja" className="font-heading text-2xl leading-snug text-ink [word-break:keep-all] active:scale-[0.98]" data-testid="zero-q-sent">
            {st.id} {voice && <span className="text-base text-indigo">🔊</span>}
          </button>
        )}
        {q.kind === 'fill' && st && (
          <>
            <p lang="ja" className="font-heading text-2xl leading-snug text-ink [word-break:keep-all]" data-testid="zero-q-sent">
              {st.before}
              <span className={`mx-1 inline-block min-w-[3rem] rounded-lg border-b-4 px-2 ${picked ? (picked === q.answer ? 'border-correct text-correct' : 'border-incorrect text-incorrect') : 'border-indigo/50 text-transparent'}`}>
                {picked ?? '＿'}
              </span>
              {st.after}
            </p>
            <p className="text-sm text-ink/60" data-testid="zero-q-mean">{mean(st.id)}</p>
          </>
        )}
      </div>
      <div className={`mt-4 grid gap-3 ${long ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {q.options.map((o) => {
          const right = o === q.answer
          const state = picked === null ? 'idle' : right ? 'right' : picked === o ? 'wrong' : 'dim'
          const text = label(o)
          return (
            <button
              key={o}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(o)}
              lang={meaningAnswers ? undefined : 'ja'}
              className={`rounded-2xl px-2 py-3.5 transition active:scale-95 ${optSize} ${
                state === 'right'
                  ? 'animate-pop bg-correct text-white'
                  : state === 'wrong'
                    ? 'animate-shake bg-incorrect text-white'
                    : state === 'dim'
                      ? 'bg-paper text-ink/30'
                      : 'bg-paper text-ink ring-1 ring-sand hover:ring-indigo'
              }`}
              data-testid="zero-opt"
              data-ok={right ? '1' : '0'}
            >
              {text}
            </button>
          )
        })}
      </div>
    </div>
  )
}
