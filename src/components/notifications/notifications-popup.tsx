'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { openNotificationsAction } from '@/app/actions/notifications'
import { NOTIFICATIONS_SEEN_EVENT, type NotificationRow } from '@/lib/notifications'
import { Spinner } from '@/components/ui/spinner'

export interface NotificationsPopupLabels {
  title: string
  close: string
  seeAll: string
  empty: string
  new: string
  error: string
}

/**
 * 🔔 popup: opens over the page when the bell is tapped (the page stays
 * behind). Shows the newest notifications ("New" = since the last look),
 * then everything counts as seen and the bell's number goes away.
 * Closes with ×, a tap outside, Escape, or after choosing one.
 * "See all" opens the full Notifications page.
 */
export function NotificationsPopup({ labels, onClose }: { labels: NotificationsPopupLabels; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const [items, setItems] = useState<NotificationRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let gone = false
    openNotificationsAction()
      .then((r) => {
        if (gone) return
        if ('error' in r) return setError(r.error)
        setItems(r.items)
        if (r.seen) window.dispatchEvent(new Event(NOTIFICATIONS_SEEN_EVENT))
      })
      .catch(() => !gone && setError(labels.error))
    return () => {
      gone = true
    }
  }, [labels.error])

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  // Rendered at the end of <body> (the header's blur effect would otherwise
  // keep this layer inside the header). Phones: across the top like MENU;
  // bigger screens: under the header on the right, below the bell.
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={labels.title} data-testid="notif-popup">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-ink/40 backdrop-blur-sm motion-safe:animate-fade-in"
        data-testid="notif-popup-outside"
      />
      <div className="absolute inset-x-3 top-3 flex max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl motion-safe:animate-menu-in sm:left-auto sm:right-4 sm:top-[calc(var(--header-h,4.5rem)+0.5rem)] sm:max-h-[calc(100dvh-var(--header-h,4.5rem)-1.5rem)] sm:w-[26rem]">
        <div className="flex items-center justify-between gap-3 border-b border-sand/60 px-4 py-3">
          <h2 className="font-heading text-lg text-ink">🔔 {labels.title}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            title={labels.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand/40 text-xl leading-none text-ink transition hover:bg-sand/70 active:scale-95"
            data-testid="notif-popup-close"
          >
            <span aria-hidden>×</span>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
          {error ? (
            <p className="rounded-2xl bg-incorrect/5 px-4 py-4 text-sm text-incorrect ring-1 ring-incorrect/20" data-testid="notif-popup-error">
              {error}
            </p>
          ) : items === null ? (
            <div className="flex justify-center py-10 text-indigo" data-testid="notif-popup-loading">
              <Spinner className="h-6 w-6" />
            </div>
          ) : items.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-ink/60" data-testid="notif-empty">
              {labels.empty}
            </p>
          ) : (
            <ul className="space-y-2" data-testid="notif-list">
              {items.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={onClose}
                    className={`flex items-start gap-3 rounded-2xl p-3 ring-1 transition active:scale-[0.99] ${
                      n.new ? 'bg-indigo/5 ring-indigo/30 hover:bg-indigo/10' : 'bg-white ring-sand hover:bg-sand/20'
                    }`}
                    data-testid="notif-item"
                    data-kind={n.kind}
                    data-new={n.new ? '1' : '0'}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sand/40 text-lg" aria-hidden>
                      {n.emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm leading-snug ${n.new ? 'font-semibold text-ink' : 'text-ink/80'}`}>{n.text}</span>
                      <span className="mt-0.5 block text-xs text-ink/50">{n.ago}</span>
                    </span>
                    {n.new && (
                      <span className="shrink-0 rounded-full bg-incorrect px-2 py-0.5 text-[10px] font-bold uppercase text-white" data-testid="notif-new">
                        {labels.new}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-sand/60 p-2">
          <Link
            href="/notifications"
            onClick={onClose}
            className="block rounded-xl py-2.5 text-center text-sm font-semibold text-indigo transition hover:bg-indigo/5"
            data-testid="notif-popup-all"
          >
            {labels.seeAll} →
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  )
}
