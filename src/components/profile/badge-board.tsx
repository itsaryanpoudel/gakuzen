'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/** One badge, with every text already translated (built by BadgeGrid on the server). */
export interface BadgeView {
  id: string
  emoji: string
  /** Tailwind gradient for an earned badge. */
  tone: string
  earned: boolean
  level?: string
  title: string
  /** "What it means" (popup). */
  meaning: string
  /** "How to get it" (popup). */
  how: string
  /** Short progress under a locked tile, e.g. "12/50". */
  short: string
  /** Longer progress in the popup, e.g. "12 of 50 · 38 to go". */
  progress: string
  /** 0–100, for the progress bars. */
  percent: number
}

export interface BadgeLabels {
  heading: string
  count: string
  hint: string
  about: string
  how: string
  earned: string
  locked: string
  earnedLine: string
  close: string
}

function Medal({ b, size }: { b: BadgeView; size: 'sm' | 'lg' }) {
  const box = size === 'lg' ? 'h-14 w-14 text-3xl' : 'h-10 w-10 text-xl'
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-full ${box} ${
        b.earned ? `bg-gradient-to-br ${b.tone} shadow-md` : 'bg-sand/60 grayscale'
      }`}
      aria-hidden
    >
      <span className={b.earned ? '' : 'opacity-40'}>{b.emoji}</span>
      {b.level && (
        <span className="absolute -bottom-1 rounded-full bg-white px-1 text-[9px] font-bold leading-[14px] text-ink shadow-sm">{b.level}</span>
      )}
      {b.earned && size === 'sm' && (
        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-correct text-[9px] font-bold text-white ring-2 ring-white">
          ✓
        </span>
      )}
    </span>
  )
}

/**
 * The badge collection on My Page. Every badge — collected or still grey —
 * is a button that opens a small popup: what it means, how to get it, and
 * how far along the student is.
 */
export function BadgeBoard({ badges, labels }: { badges: BadgeView[]; labels: BadgeLabels }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  const close = useCallback(() => {
    setOpenId(null)
    opener.current?.focus()
  }, [])
  const open = badges.find((b) => b.id === openId)

  return (
    <section id="badges" className="scroll-mt-[calc(var(--header-h,4.5rem)+0.75rem)] rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-sand sm:p-5" data-testid="badges">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-heading text-lg text-ink">🏅 {labels.heading}</h2>
        <span className="text-xs font-semibold text-ink/60" data-testid="badges-count">
          {labels.count}
        </span>
      </div>
      <p className="mt-0.5 text-[11px] text-ink/50">{labels.hint}</p>
      <ul className="mt-2.5 grid grid-cols-5 gap-1.5 sm:grid-cols-6 sm:gap-2 lg:grid-cols-10">
        {badges.map((b, i) => (
          <li key={b.id} className={b.earned ? 'motion-safe:animate-tile-in' : undefined} style={b.earned ? { animationDelay: `${i * 25}ms` } : undefined}>
            <button
              type="button"
              onClick={(e) => {
                opener.current = e.currentTarget
                setOpenId(b.id)
              }}
              className={`flex h-full w-full flex-col items-center rounded-xl px-1 pb-1.5 pt-2 text-center transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo ${
                b.earned ? 'bg-paper hover:bg-sky/10' : 'bg-sand/20 hover:bg-sand/40'
              }`}
              aria-haspopup="dialog"
              data-testid={`badge-${b.id}`}
              data-earned={b.earned || undefined}
            >
              <Medal b={b} size="sm" />
              <span className={`mt-1.5 line-clamp-2 text-[10.5px] font-semibold leading-tight ${b.earned ? 'text-ink' : 'text-ink/55'}`}>
                {b.title}
              </span>
              {!b.earned && (
                <>
                  <span className="mt-1 h-1 w-full max-w-[3.5rem] overflow-hidden rounded-full bg-sand/70" aria-hidden>
                    <span className="block h-full rounded-full bg-indigo/60" style={{ width: `${b.percent}%` }} />
                  </span>
                  <span className="mt-0.5 text-[9.5px] tabular-nums leading-tight text-ink/50">{b.short}</span>
                </>
              )}
              <span className="sr-only">{b.earned ? labels.earned : labels.locked}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && <BadgePopup b={open} labels={labels} onClose={close} />}
    </section>
  )
}

function BadgePopup({ b, labels, onClose }: { b: BadgeView; labels: BadgeLabels; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5">
      {/* Tapping anywhere outside the card closes it */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        className="absolute inset-0 cursor-default bg-ink/40 motion-safe:animate-fade-in"
        onClick={onClose}
        data-testid="badge-popup-backdrop"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="badge-popup-title"
        className="relative w-full max-w-xs rounded-2xl bg-white p-4 shadow-xl motion-safe:animate-rise"
        data-testid="badge-popup"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={labels.close}
          className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full text-lg text-ink/50 transition hover:bg-sand/40 hover:text-ink"
          data-testid="badge-popup-x"
        >
          ✕
        </button>
        <div className="flex items-center gap-3 pr-8">
          <Medal b={b} size="lg" />
          <div className="min-w-0">
            <h3 id="badge-popup-title" className="font-heading text-lg leading-tight text-ink">
              {b.title}
            </h3>
            <span
              className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                b.earned ? 'bg-correct/10 text-correct' : 'bg-sand/50 text-ink/60'
              }`}
              data-testid="badge-popup-status"
            >
              {b.earned ? `✓ ${labels.earned}` : `🔒 ${labels.locked}`}
            </span>
          </div>
        </div>

        <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-ink/45">{labels.about}</p>
        <p className="mt-0.5 text-sm leading-snug text-ink/85" data-testid="badge-popup-meaning">
          {b.meaning}
        </p>
        <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-ink/45">{labels.how}</p>
        <p className="mt-0.5 text-sm leading-snug text-ink/85" data-testid="badge-popup-how">
          {b.how}
        </p>

        {b.earned ? (
          <p className="mt-3 rounded-xl bg-correct/10 px-3 py-2 text-sm font-semibold text-correct">{labels.earnedLine}</p>
        ) : (
          <div className="mt-3">
            <div className="h-2 overflow-hidden rounded-full bg-sand/60">
              <div className="h-full rounded-full bg-indigo" style={{ width: `${b.percent}%` }} />
            </div>
            <p className="mt-1 text-xs tabular-nums text-ink/70" data-testid="badge-popup-progress">
              {b.progress}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-indigo py-2.5 text-sm font-semibold text-white transition hover:bg-indigo/90 active:scale-[0.98]"
          data-testid="badge-popup-close"
        >
          {labels.close}
        </button>
      </div>
    </div>
  )
}
