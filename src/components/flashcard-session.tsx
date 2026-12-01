'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { answerFlashcardAction } from '@/app/actions/flashcards'
import { DECK_LOOK, type FlashDeck, type Flashcard } from '@/lib/flashcards'

interface Labels {
  deck: string
  tapToFlip: string
  again: string
  known: string
  progress: string
  doneTitle: string
  doneBody: string
  more: string
  back: string
  /** Short label for the orange Back button at the top. */
  backShort: string
  state: Record<Flashcard['state'], string>
}

const STATE_STYLE: Record<Flashcard['state'], string> = {
  missed: 'bg-incorrect/10 text-incorrect',
  review: 'bg-sun/25 text-ink/80',
  new: 'bg-mint/15 text-mint',
  difficult: 'bg-grape/10 text-grape',
}

/**
 * One flashcard session: tap to flip, then "I know it" or "Review again".
 * "Review again" also brings the card back once more at the end of this
 * session. Keyboard: Space / Enter flips, ← review again, → I know it.
 */
export function FlashcardSession({ cards, level, deck, labels }: { cards: Flashcard[]; level: string; deck: FlashDeck; labels: Labels }) {
  const router = useRouter()
  const [queue, setQueue] = useState(cards)
  const [flipped, setFlipped] = useState(false)
  const [done, setDone] = useState(0)
  const [known, setKnown] = useState(0)
  const [again, setAgain] = useState(0)
  const repeated = useRef(new Set<string>())
  const saving = useRef<Promise<unknown>[]>([])
  const total = done + queue.length
  const card = queue[0]
  const look = DECK_LOOK[deck]

  const answer = useCallback(
    (isKnown: boolean) => {
      if (!card || !flipped) return
      saving.current.push(answerFlashcardAction(card.key, isKnown).catch(() => {}))
      setDone((n) => n + 1)
      if (isKnown) setKnown((n) => n + 1)
      else setAgain((n) => n + 1)
      setQueue((q) => {
        const rest = q.slice(1)
        if (!isKnown && !repeated.current.has(card.key)) {
          repeated.current.add(card.key)
          return [...rest, { ...card, state: 'review' as const }]
        }
        return rest
      })
      setFlipped(false)
    },
    [card, flipped],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!card) return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        setFlipped(true)
      } else if (e.key === 'ArrowLeft') answer(false)
      else if (e.key === 'ArrowRight') answer(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, answer])

  if (!card) {
    return (
      <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-sand motion-safe:animate-pop" data-testid="fc-done">
        <h1 className="font-heading text-2xl text-ink">{labels.doneTitle}</h1>
        <p className="mt-2 text-sm text-ink/70" data-testid="fc-done-counts">
          {labels.doneBody.replace('{known}', String(known)).replace('{again}', String(again))}
        </p>
        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={async () => {
              await Promise.all(saving.current) // the last answers are saved before the next cards are picked
              router.refresh()
            }}
            className="block w-full rounded-xl bg-indigo px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-indigo/90 active:scale-[0.98]"
            data-testid="fc-more"
          >
            {labels.more}
          </button>
          <Link href={`/flashcards?level=${level}`} className="block py-2 text-sm text-indigo hover:underline">
            ← {labels.back}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-sm">
        {/* Bright orange Back button (same orange as MENU) */}
        <Link
          href={`/flashcards?level=${level}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-menu px-3 py-1.5 text-sm font-bold text-white shadow-md shadow-menu/30 transition hover:bg-menu-dark active:scale-95"
          aria-label={labels.back}
          data-testid="fc-back-button"
        >
          <span aria-hidden>←</span>
          {labels.backShort}
        </Link>
        <span className="font-semibold text-ink">
          {level} · <span className={look.text}>{labels.deck}</span>
        </span>
        <span className="tabular-nums text-ink/60" data-testid="fc-progress">
          {labels.progress.replace('{n}', String(done + 1)).replace('{total}', String(total))}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand/50" aria-hidden>
        <div className={`h-full rounded-full ${look.bar} transition-all`} style={{ width: `${(100 * done) / Math.max(1, total)}%` }} />
      </div>

      <button
        type="button"
        onClick={() => setFlipped(true)}
        className="mt-4 flex min-h-[18rem] w-full flex-col items-center justify-center rounded-3xl bg-white p-6 text-center shadow-md ring-1 ring-sand transition active:scale-[0.99]"
        aria-label={flipped ? card.word : labels.tapToFlip}
        data-testid="fc-card"
        data-flipped={flipped || undefined}
      >
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATE_STYLE[card.state]}`} data-testid="fc-state">
          {labels.state[card.state]}
        </span>
        <span lang="ja" className="mt-4 break-all font-heading text-5xl leading-tight text-ink" data-testid="fc-word">
          {card.word}
        </span>
        {flipped ? (
          <span className="mt-4 block w-full motion-safe:animate-fade-in" data-testid="fc-back">
            {card.reading && (
              <span lang="ja" className="block text-2xl text-ink/80" data-testid="fc-reading">
                {card.reading}
              </span>
            )}
            <span className="mt-2 block text-xl font-semibold text-ink" data-testid="fc-meaning">
              {card.meaning}
            </span>
            {card.example_jp && (
              <span className="mt-4 block rounded-2xl bg-paper px-4 py-3 text-left" data-testid="fc-example">
                <span lang="ja" className="block text-base text-ink">
                  {card.example_jp}
                </span>
                {card.example_en && <span className="mt-1 block text-sm italic text-ink/60">“{card.example_en}”</span>}
              </span>
            )}
          </span>
        ) : (
          <span className="mt-6 text-sm text-ink/45">{labels.tapToFlip}</span>
        )}
      </button>

      <div className={`mt-4 grid grid-cols-2 gap-3 transition ${flipped ? '' : 'pointer-events-none opacity-30'}`}>
        <button
          type="button"
          onClick={() => answer(false)}
          disabled={!flipped}
          className="rounded-2xl bg-white px-4 py-3.5 font-semibold text-ink shadow-sm ring-1 ring-sand transition hover:bg-sand/30 active:scale-[0.97]"
          data-testid="fc-again"
        >
          ↻ {labels.again}
        </button>
        <button
          type="button"
          onClick={() => answer(true)}
          disabled={!flipped}
          className="rounded-2xl bg-correct px-4 py-3.5 font-semibold text-white shadow-sm transition hover:bg-correct/90 active:scale-[0.97]"
          data-testid="fc-known"
        >
          ✓ {labels.known}
        </button>
      </div>
    </div>
  )
}
