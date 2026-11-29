'use client'

import { useState } from 'react'
import { removeNotebookEntry } from '@/app/notebook/actions'
import type { NotebookEntry } from '@/lib/types'
import { SubmitButton } from '@/components/ui/submit-button'

export function NotebookCard({
  entry,
  explanation,
  labels,
}: {
  entry: NotebookEntry
  explanation: string | null
  labels: { show: string; hide: string; remove: string; reason: string; instruction: string }
}) {
  const [open, setOpen] = useState(false)
  return (
    <li className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-ink/50">
            {entry.level ? `JLPT ${entry.level}` : ''} · {labels.reason}
          </p>
          <p lang="ja" className="mt-1 font-heading text-2xl text-ink">
            {entry.prompt}
          </p>
          <p className="text-xs text-ink/50">{labels.instruction}</p>
        </div>
        <form action={removeNotebookEntry}>
          <input type="hidden" name="id" value={entry.id} />
          <SubmitButton type="submit" className="text-xs text-ink/40 hover:text-incorrect">
            {labels.remove}
          </SubmitButton>
        </form>
      </div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="mt-3 text-sm text-indigo hover:underline"
        aria-expanded={open}
      >
        {open ? labels.hide : labels.show}
      </button>
      {open && (
        <div className="mt-2">
          <p className="text-lg text-correct">{entry.correct_answer}</p>
          {explanation && <p className="mt-1 text-sm text-ink/60">{explanation}</p>}
        </div>
      )}
    </li>
  )
}
