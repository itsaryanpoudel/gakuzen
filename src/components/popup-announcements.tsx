'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { markPopupAction } from '@/app/actions/popups'
import { isInternalLink, type PopupItem } from '@/lib/popups'

export interface PopupLabels {
  label: string
  close: string
  readMore: string
  /** "{n} of {total}" */
  counter: string
}

/** One announcement card (also used for the admin's preview). */
export function PopupCard({
  item,
  labels,
  onClose,
  onLink,
  position,
}: {
  item: Pick<PopupItem, 'title' | 'message' | 'link_url' | 'link_label'>
  labels: PopupLabels
  onClose: () => void
  onLink?: () => void
  position?: { n: number; total: number }
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const link = item.link_url
  const linkText = item.link_label || labels.readMore
  const linkClass =
    'block w-full rounded-xl bg-indigo px-5 py-3 text-center font-semibold text-white shadow-sm transition hover:bg-indigo/90 active:scale-[0.98]'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5">
      {/* Tapping outside closes it (it never navigates) */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        className="absolute inset-0 cursor-default bg-ink/45 motion-safe:animate-fade-in"
        onClick={onClose}
        data-testid="popup-backdrop"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={item.title ? 'popup-title' : undefined}
        aria-label={item.title ? undefined : labels.label}
        className="relative w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl motion-safe:animate-pop"
        data-testid="popup"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-menu/10 px-2.5 py-1 text-xs font-semibold text-menu-dark">
            📢 {labels.label}
            {position && position.total > 1 && (
              <span className="font-normal text-ink/50" data-testid="popup-counter">
                · {labels.counter.replace('{n}', String(position.n)).replace('{total}', String(position.total))}
              </span>
            )}
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            className="-mr-1 flex h-9 w-9 items-center justify-center rounded-full text-lg text-ink/50 transition hover:bg-sand/40 hover:text-ink"
            data-testid="popup-x"
          >
            ✕
          </button>
        </div>
        {item.title && (
          <h2 id="popup-title" className="mt-2 font-heading text-xl leading-snug text-ink" data-testid="popup-title">
            {item.title}
          </h2>
        )}
        <p className="mt-2 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink/80" data-testid="popup-message">
          {item.message}
        </p>
        <div className="mt-5 space-y-2">
          {link ? (
            <>
              {isInternalLink(link) ? (
                <Link href={link} onClick={onLink} className={linkClass} data-testid="popup-link">
                  {linkText} →
                </Link>
              ) : (
                <a href={link} target="_blank" rel="noopener noreferrer" onClick={onLink} className={linkClass} data-testid="popup-link">
                  {linkText} ↗
                </a>
              )}
              <button type="button" onClick={onClose} className="block w-full py-1.5 text-center text-sm text-ink/60 hover:text-ink" data-testid="popup-close">
                {labels.close}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="block w-full rounded-xl bg-indigo px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-indigo/90 active:scale-[0.98]"
              data-testid="popup-close"
            >
              {labels.close}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Popup announcements after login, one at a time (oldest first).
 * - Closing (✕, Close, tapping outside, Escape) is saved in the database, so
 *   a closed popup doesn't come back after logging out — or, for "every
 *   login" popups, until the next login.
 * - Waits while the daily bonus / level-up pop-up is open, and never
 *   interrupts a running quiz.
 * - During View As (preview) nothing is saved.
 */
export function PopupAnnouncements({
  items,
  labels,
  preview,
}: {
  items: PopupItem[]
  labels: PopupLabels
  /** View As: the previewed role. Nothing is saved; closed popups are remembered only in this browser tab. */
  preview: string | null
}) {
  const pathname = usePathname()
  const done = useRef(new Set<string>())
  const shown = useRef(new Set<string>())
  const [queue, setQueue] = useState<PopupItem[]>([])
  const previewKey = preview ? `gz-preview-closed-${preview}` : null
  // The list from the server (also after a refresh) — keep out what's already closed.
  useEffect(() => {
    if (previewKey) {
      try {
        for (const id of JSON.parse(sessionStorage.getItem(previewKey) ?? '[]') as string[]) done.current.add(id)
      } catch {
        /* private mode — the preview just shows them again */
      }
    }
    setQueue(items.filter((i) => !done.current.has(i.id)))
  }, [items, previewKey])

  // Wait for celebrations (daily bonus, level up) to finish first.
  const [free, setFree] = useState(false)
  useEffect(() => {
    const check = () => setFree(!document.documentElement.hasAttribute('data-celebrating'))
    const first = setTimeout(check, 700)
    const timer = setInterval(check, 400)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [])

  const inQuiz = pathname.startsWith('/quiz/')
  const current = free && !inQuiz ? queue[0] : undefined

  useEffect(() => {
    if (!current || shown.current.has(current.id)) return
    shown.current.add(current.id)
    if (!preview) markPopupAction(current.id, 'shown').catch(() => {})
  }, [current, preview])

  if (!current) return null
  const finish = (event: 'closed' | 'clicked') => {
    done.current.add(current.id)
    if (previewKey) {
      try {
        sessionStorage.setItem(previewKey, JSON.stringify(Array.from(done.current)))
      } catch {
        /* ignore */
      }
    }
    if (!preview) markPopupAction(current.id, event).catch(() => {})
    setQueue((q) => q.filter((i) => i.id !== current.id))
  }
  return (
    <PopupCard
      key={current.id}
      item={current}
      labels={labels}
      onClose={() => finish('closed')}
      onLink={() => finish('clicked')}
      position={{ n: done.current.size + 1, total: done.current.size + queue.length }}
    />
  )
}
