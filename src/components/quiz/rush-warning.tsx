'use client'

import { useEffect } from 'react'

/** "Please read carefully before answering" — shown after an answer, before the next question (so it never uses quiz time). */
export function RushWarning({
  labels,
  onClose,
}: {
  labels: { title: string; body: string; ok: string }
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-ink/40 px-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rush-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm motion-safe:animate-pop rounded-3xl bg-white p-6 text-center shadow-xl"
        onClick={(e) => e.stopPropagation()}
        data-testid="rush-warning"
      >
        <p className="text-5xl" aria-hidden>
          🧐
        </p>
        <h2 id="rush-title" className="mt-3 text-balance font-heading text-xl text-ink sm:text-2xl">
          {labels.title}
        </h2>
        <p className="mt-2 text-ink/70">{labels.body}</p>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="mt-6 block w-full rounded-xl bg-indigo px-5 py-3 font-semibold text-white shadow-sm transition active:scale-[0.97]"
        >
          {labels.ok}
        </button>
      </div>
    </div>
  )
}
