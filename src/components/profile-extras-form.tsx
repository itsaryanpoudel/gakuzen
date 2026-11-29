'use client'

import { useState } from 'react'
import { SubmitButton } from '@/components/ui/submit-button'

/** Settings → My Page: JLPT goal and a short bio. */
export function ProfileExtrasForm({
  action,
  initial,
  examOptions,
  labels,
}: {
  action: (fd: FormData) => Promise<void>
  initial: { goal_level: string | null; goal_date: string | null; bio: string | null }
  examOptions: { date: string; label: string }[]
  labels: {
    goalLevel: string
    noGoal: string
    goalExam: string
    bio: string
    bioPlaceholder: string
    save: string
  }
}) {
  const [goal, setGoal] = useState(initial.goal_level ?? '')
  const [bio, setBio] = useState(initial.bio ?? '')
  const examDates = examOptions.some((o) => o.date === initial.goal_date) || !initial.goal_date
    ? examOptions
    : [{ date: initial.goal_date, label: initial.goal_date }, ...examOptions]

  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm text-ink/70">{labels.goalLevel}</span>
          <select name="goal_level" value={goal} onChange={(e) => setGoal(e.target.value)} className="input">
            <option value="">{labels.noGoal}</option>
            {['N5', 'N4', 'N3', 'N2', 'N1'].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm text-ink/70">{labels.goalExam}</span>
          <select name="goal_date" defaultValue={initial.goal_date ?? examDates[0]?.date ?? ''} disabled={!goal} className="input disabled:opacity-50">
            {examDates.map((o) => (
              <option key={o.date} value={o.date}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm text-ink/70">{labels.bio}</span>
        <textarea
          name="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value.slice(0, 160))}
          maxLength={160}
          rows={2}
          placeholder={labels.bioPlaceholder}
          className="input"
        />
        <span className="mt-1 block text-right text-xs text-ink/40">{bio.length}/160</span>
      </label>

      <SubmitButton className="rounded-xl bg-indigo px-5 py-2.5 text-sm font-medium text-paper shadow-sm transition hover:bg-indigo/90 active:scale-[0.97]">
        {labels.save}
      </SubmitButton>
    </form>
  )
}
