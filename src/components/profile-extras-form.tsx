'use client'

import { useState } from 'react'
import { SubmitButton } from '@/components/ui/submit-button'
import { AVATAR_BG, AVATAR_COLORS, AVATAR_EMOJIS, type AvatarColor } from '@/lib/profile-extras'

/** Settings → My Page: avatar (emoji + colour), JLPT goal and a short bio. */
export function ProfileExtrasForm({
  action,
  initial,
  examOptions,
  labels,
}: {
  action: (fd: FormData) => Promise<void>
  initial: { avatar_emoji: string | null; avatar_color: AvatarColor | null; goal_level: string | null; goal_date: string | null; bio: string | null }
  examOptions: { date: string; label: string }[]
  labels: {
    avatar: string
    color: string
    none: string
    goalLevel: string
    noGoal: string
    goalExam: string
    bio: string
    bioPlaceholder: string
    save: string
  }
}) {
  const [emoji, setEmoji] = useState<string | null>(initial.avatar_emoji)
  const [color, setColor] = useState<AvatarColor>(initial.avatar_color ?? 'indigo')
  const [goal, setGoal] = useState(initial.goal_level ?? '')
  const [bio, setBio] = useState(initial.bio ?? '')
  const examDates = examOptions.some((o) => o.date === initial.goal_date) || !initial.goal_date
    ? examOptions
    : [{ date: initial.goal_date, label: initial.goal_date }, ...examOptions]

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="avatar_emoji" value={emoji ?? ''} />
      <input type="hidden" name="avatar_color" value={emoji ? color : ''} />
      <div>
        <p className="mb-2 text-sm text-ink/70">{labels.avatar}</p>
        <div className="flex items-center gap-4">
          <span
            className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-4xl shadow-md ${AVATAR_BG[color]}`}
            aria-hidden
            data-testid="avatar-preview"
          >
            {emoji ?? '?'}
          </span>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={labels.color}>
            {AVATAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={`h-7 w-7 rounded-full bg-gradient-to-br ${AVATAR_BG[c]} transition active:scale-90 ${
                  color === c ? 'ring-2 ring-ink ring-offset-2' : ''
                }`}
              />
            ))}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-8 gap-1.5" role="radiogroup" aria-label={labels.avatar}>
          {AVATAR_EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              role="radio"
              aria-checked={emoji === e}
              aria-label={e}
              onClick={() => setEmoji(e)}
              className={`flex aspect-square items-center justify-center rounded-xl text-2xl transition active:scale-90 ${
                emoji === e ? 'bg-indigo/10 ring-2 ring-indigo' : 'bg-paper hover:bg-sand/40'
              }`}
              data-testid={`emoji-${e}`}
            >
              {e}
            </button>
          ))}
        </div>
        {emoji && (
          <button type="button" onClick={() => setEmoji(null)} className="mt-2 text-xs text-ink/50 underline">
            {labels.none}
          </button>
        )}
      </div>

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
