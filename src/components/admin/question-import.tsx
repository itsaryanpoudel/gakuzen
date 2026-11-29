'use client'

import { useState } from 'react'
import { applyImportAction, previewImportAction, type ImportPreview } from '@/app/admin/actions'
import { BUILTIN_SOURCE } from '@/lib/questions/sources'

export function QuestionImport({ savedUrl, builtinCount }: { savedUrl: string; builtinCount: number }) {
  const [url, setUrl] = useState(savedUrl === BUILTIN_SOURCE ? '' : savedUrl)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  async function runPreview(source: string) {
    setBusy(true)
    setError('')
    setDone('')
    setPreview(null)
    const res = await previewImportAction(source)
    setBusy(false)
    if (res.error) return setError(res.error)
    setPreview(res.data!)
  }

  async function apply() {
    if (!preview) return
    setBusy(true)
    setError('')
    const res = await applyImportAction(preview.sourceUrl, preview.fingerprint)
    setBusy(false)
    if (res.error) return setError(res.error)
    setPreview(null)
    setDone(
      `Update applied: ${res.data!.new} new, ${res.data!.updated} edited, ${res.data!.deactivated} removed from quizzes. Quiz history and Study Notebooks were not changed.`
    )
  }

  const d = preview?.diff
  const changes = d ? d.added.length + d.edited.length + d.removed.length : 0

  const fromBuiltin = preview?.sourceUrl === BUILTIN_SOURCE
  return (
    <div>
      <div className="rounded-2xl bg-indigo/5 p-4 ring-1 ring-indigo/20">
        <p className="text-sm font-medium text-ink">Gakuzen&apos;s built-in question list ({builtinCount} questions)</p>
        <p className="mt-1 text-xs text-ink/60">
          The questions that come with Gakuzen (the developer adds new ones here). No Google Sheet needed.
        </p>
        <button
          type="button"
          onClick={() => runPreview(BUILTIN_SOURCE)}
          disabled={busy}
          className="mt-3 rounded-xl bg-indigo px-5 py-2.5 text-sm font-medium text-paper shadow-sm transition active:scale-[0.97] disabled:opacity-50"
          data-testid="builtin-update"
        >
          {busy && !preview ? 'Reading…' : 'Update from built-in list — check for changes'}
        </button>
      </div>

      <details className="mt-4 rounded-2xl p-4 ring-1 ring-sand" open={!!url && savedUrl !== BUILTIN_SOURCE}>
        <summary className="cursor-pointer text-sm font-medium text-ink/80">Or use your own Google Sheet / CSV link</summary>
        <label className="mt-3 block">
          <span className="mb-1 block text-sm text-ink/70">Question source link (Google Sheet or CSV)</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" className="input" />
        </label>
        <p className="mt-1 text-xs text-ink/50">
          The sheet must contain every question you want to keep: questions missing from it stop appearing in quizzes.
        </p>
        <button type="button" onClick={() => runPreview(url)} disabled={busy || !url.trim()} className="mt-3 rounded-xl bg-ink/80 shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper disabled:opacity-50">
          {busy && !preview ? 'Reading…' : 'Update from this link — check for changes'}
        </button>
      </details>

      {error && <p className="mt-4 rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">{error}</p>}
      {done && <p className="mt-4 rounded-lg border border-correct/40 bg-correct/5 px-4 py-3 text-sm text-correct">{done}</p>}

      {preview && d && (
        <div className="mt-6 space-y-6" data-testid="import-preview">
          <p className="text-sm text-ink/60">Source: {fromBuiltin ? 'Gakuzen\u2019s built-in question list' : preview.sourceUrl}</p>
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
            {[
              ['Rows read', preview.total + preview.errors.length],
              ['New', d.added.length],
              ['Edited', d.edited.length],
              ['Unchanged', d.unchanged],
              ['Removed', d.removed.length],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-3">
                <p className="text-xs text-ink/50">{k}</p>
                <p className="font-heading text-xl text-ink">{v}</p>
              </div>
            ))}
          </div>

          {preview.errors.length > 0 && (
            <div className="rounded-lg border border-incorrect/40 p-4">
              <p className="text-sm font-medium text-incorrect">
                {preview.errors.length} row(s) have problems. Fix them in the sheet, then check again. Nothing can be applied
                until all errors are fixed.
              </p>
              <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto text-sm">
                {preview.errors.map((e) => (
                  <li key={e.row}>
                    Row {e.row}
                    {e.id && ` (${e.id})`}: {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {d.added.length > 0 && (
            <details className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4" open={d.added.length <= 20}>
              <summary className="cursor-pointer text-sm font-medium text-ink">New questions ({d.added.length})</summary>
              <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto text-sm">
                {d.added.map((q) => (
                  <li key={q.id}>
                    <span className="text-ink/50">{q.id}</span> <span lang="ja">{q.prompt}</span> → {q.correct_answer}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {d.edited.length > 0 && (
            <details className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4" open>
              <summary className="cursor-pointer text-sm font-medium text-ink">Edited questions ({d.edited.length})</summary>
              <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto text-sm">
                {d.edited.map(({ before, after }) => (
                  <li key={after.id}>
                    <span className="text-ink/50">{after.id}</span>{' '}
                    <span className="text-ink/50 line-through" lang="ja">
                      {before.prompt} → {before.correct_answer}
                    </span>{' '}
                    <span lang="ja">
                      {after.prompt} → {after.correct_answer}
                    </span>
                    {!before.is_active && <span className="ml-2 text-xs text-correct">(re-activated)</span>}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {d.removed.length > 0 && (
            <details className="rounded-lg border border-vermillion/40 p-4" open>
              <summary className="cursor-pointer text-sm font-medium text-ink">
                Questions missing from the sheet ({d.removed.length}) — they will stop appearing in new quizzes
              </summary>
              <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto text-sm">
                {d.removed.map((q) => (
                  <li key={q.id}>
                    <span className="text-ink/50">{q.id}</span> <span lang="ja">{q.prompt}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {d.removed.length >= 20 && (
            <p className="rounded-lg border-2 border-incorrect/60 bg-incorrect/5 px-4 py-3 text-sm font-medium text-incorrect">
              ⚠️ This would switch off {d.removed.length} questions. If you only wanted to add questions, this source is
              probably out of date — check it before applying.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={apply}
              disabled={busy || preview.errors.length > 0 || changes === 0}
              className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper disabled:opacity-50"
            >
              {busy ? 'Applying…' : 'Confirm and apply update'}
            </button>
            {changes === 0 && preview.errors.length === 0 && <span className="text-sm text-ink/60">Everything is already up to date.</span>}
          </div>
        </div>
      )}
    </div>
  )
}
