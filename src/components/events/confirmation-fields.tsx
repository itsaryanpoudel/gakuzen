'use client'

import { useState } from 'react'

/** "Students must press OK" checkbox, with the optional deadline shown when ticked. */
export function ConfirmationFields({
  initialRequired,
  initialDeadline,
  labels,
}: {
  initialRequired: boolean
  initialDeadline: string
  labels: { require: string; deadline: string }
}) {
  const [on, setOn] = useState(initialRequired)
  return (
    <div className="rounded-xl bg-vermillion/5 p-3 ring-1 ring-vermillion/20">
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
        <input
          type="checkbox"
          name="requires_confirmation"
          checked={on}
          onChange={(e) => setOn(e.target.checked)}
          className="h-4 w-4 accent-vermillion"
        />
        {labels.require}
      </label>
      {on && (
        <label className="mt-3 block max-w-xs">
          <span className="mb-1 block text-xs text-ink/60">{labels.deadline}</span>
          <input type="datetime-local" name="confirm_by" defaultValue={initialDeadline} className="input text-sm" />
        </label>
      )}
    </div>
  )
}
