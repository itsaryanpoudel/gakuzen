'use client'

import { useState } from 'react'
import { previewGrowthLevelsAction, saveGrowthLevelsAction, type GrowthLevelInput } from '@/app/admin/actions'

export function GrowthEditor({ initial, confirmed }: { initial: GrowthLevelInput[]; confirmed: boolean }) {
  const [levels, setLevels] = useState(initial)
  const [preview, setPreview] = useState<Map<number, number> | null>(null)
  const [message, setMessage] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)
  const [markConfirmed, setMarkConfirmed] = useState(false)

  const update = (i: number, patch: Partial<GrowthLevelInput>) => {
    setLevels((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))
    setPreview(null)
  }
  const renumber = (ls: GrowthLevelInput[]) => ls.map((l, i) => ({ ...l, level: i + 1 }))

  async function runPreview() {
    setBusy(true)
    setMessage({})
    const res = await previewGrowthLevelsAction(levels)
    setBusy(false)
    if (res.error) return setMessage({ error: res.error })
    setPreview(new Map(res.data!.map((r) => [r.level, r.students])))
  }

  async function save() {
    setBusy(true)
    setMessage({})
    const res = await saveGrowthLevelsAction(levels, markConfirmed)
    setBusy(false)
    if (res.error) return setMessage({ error: res.error })
    setMessage({ ok: 'Growth levels saved. Every student’s level is recalculated automatically.' })
  }

  return (
    <div>
      {message.error && <p className="mb-4 rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">{message.error}</p>}
      {message.ok && <p className="mb-4 rounded-lg border border-correct/40 bg-correct/5 px-4 py-3 text-sm text-correct">{message.ok}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-sand text-left text-xs text-ink/50">
              <th className="py-2 pr-3">Level</th>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Lifetime credits needed</th>
              <th className="py-2 pr-3 text-right">Students (preview)</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {levels.map((l, i) => (
              <tr key={i} className="border-b border-sand/50">
                <td className="py-1.5 pr-3 text-ink/60">{l.level}</td>
                <td className="py-1.5 pr-3">
                  <input value={l.name} onChange={(e) => update(i, { name: e.target.value })} className="input" maxLength={60} />
                </td>
                <td className="py-1.5 pr-3">
                  <input
                    type="number"
                    min={0}
                    value={l.min_lifetime_credits}
                    disabled={i === 0}
                    onChange={(e) => update(i, { min_lifetime_credits: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                    className="input w-32 disabled:opacity-60"
                  />
                </td>
                <td className="py-1.5 pr-3 text-right">{preview ? preview.get(l.level) ?? 0 : '—'}</td>
                <td className="py-1.5 text-right">
                  {levels.length > 1 && i > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setLevels((ls) => renumber(ls.filter((_, j) => j !== i)))
                        setPreview(null)
                      }}
                      className="text-xs text-ink/40 hover:text-incorrect"
                    >
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        onClick={() => {
          setLevels((ls) => {
            const last = ls[ls.length - 1]
            return renumber([...ls, { level: 0, name: `Level ${ls.length + 1}`, min_lifetime_credits: (last?.min_lifetime_credits ?? 0) + 100 }])
          })
          setPreview(null)
        }}
        className="mt-3 text-sm text-indigo hover:underline"
      >
        + Add a level
      </button>

      {!confirmed && (
        <label className="mt-6 flex items-center gap-2 text-sm text-ink/70">
          <input type="checkbox" checked={markConfirmed} onChange={(e) => setMarkConfirmed(e.target.checked)} className="accent-indigo" />
          These are the confirmed names and thresholds
        </label>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={runPreview} disabled={busy} className="rounded-lg border border-indigo px-5 py-2.5 text-sm text-indigo disabled:opacity-50">
          Preview
        </button>
        <button type="button" onClick={save} disabled={busy || !preview} className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper disabled:opacity-50" title={!preview ? 'Preview first' : undefined}>
          Save levels
        </button>
      </div>
      <p className="mt-2 text-xs text-ink/50">Preview first to see how many students would be at each level. Saving never removes credits or quiz history.</p>
    </div>
  )
}
