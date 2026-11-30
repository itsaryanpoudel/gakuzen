'use client'
/// <reference types="react-dom/canary" />

import { useState } from 'react'
import { useFormState } from 'react-dom'
import { SubmitButton } from '@/components/ui/submit-button'
import { PopupCard, type PopupLabels } from '@/components/popup-announcements'
import { savePopupAction, type PopupFormState } from '@/app/admin/popups/actions'
import { isoToJstInput } from '@/lib/events'
import type { PopupRow, RoleOption } from '@/lib/popups'

const LINK_OK = /^(https?:\/\/\S+|\/\S*|www\.\S+)$/i

/** Create / edit a popup announcement (Admin → Popup Announcements). */
export function PopupForm({
  initial,
  roles,
  previewLabels,
}: {
  initial?: PopupRow | null
  roles: RoleOption[]
  previewLabels: PopupLabels
}) {
  const [state, action] = useFormState<PopupFormState | null, FormData>(savePopupAction, null)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [message, setMessage] = useState(initial?.message ?? '')
  const [link, setLink] = useState(initial?.link_url ?? '')
  const [linkLabel, setLinkLabel] = useState(initial?.link_label ?? '')
  const [audience, setAudience] = useState<'all' | 'roles'>(initial?.audience_roles ? 'roles' : 'all')
  const [picked, setPicked] = useState<string[]>(initial?.audience_roles ?? [])
  const [display, setDisplay] = useState<'until_closed' | 'scheduled'>(initial?.display_type ?? 'until_closed')
  const [startsAt, setStartsAt] = useState(isoToJstInput(initial?.starts_at))
  const [endsAt, setEndsAt] = useState(isoToJstInput(initial?.ends_at))
  const [frequency, setFrequency] = useState<'once' | 'every_login'>(initial?.frequency ?? 'once')
  const [preview, setPreview] = useState(false)

  const linkValid = !link.trim() || LINK_OK.test(link.trim())
  const toggleRole = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))
  const box = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-5'
  const label = 'block text-sm font-semibold text-ink'
  const hint = 'mt-0.5 text-xs text-ink/50'

  return (
    <form action={action} className="space-y-4" data-testid="popup-form">
      {state?.error && (
        <p className="rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect" data-testid="popup-form-error">
          {state.error}
        </p>
      )}
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <section className={box}>
        <label className={label} htmlFor="popup-title">
          Title <span className="font-normal text-ink/50">(optional)</span>
        </label>
        <input id="popup-title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="input mt-1.5 w-full" />
        <label className={`${label} mt-4`} htmlFor="popup-message">
          Message
        </label>
        <textarea
          id="popup-message"
          name="message"
          required
          rows={5}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="input mt-1.5 w-full"
        />
        <p className={hint}>{message.length} / 2,000 · line breaks are kept</p>
      </section>

      <section className={box}>
        <p className={label}>
          Link button <span className="font-normal text-ink/50">(optional)</span>
        </p>
        <p className={hint}>Leave the link empty for a popup without a button. A page on this site starts with / (e.g. /jlpt) and opens in the same tab; other websites open in a new tab.</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-[2fr_1fr]">
          <div>
            <label className="text-xs text-ink/60" htmlFor="popup-link">
              Link
            </label>
            <input
              id="popup-link"
              name="link_url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://… or /jlpt"
              maxLength={500}
              className={`input mt-1 w-full ${linkValid ? '' : 'ring-2 ring-incorrect'}`}
            />
            {!linkValid && <p className="mt-1 text-xs text-incorrect">Start with https:// (or / for a page on this site).</p>}
          </div>
          <div>
            <label className="text-xs text-ink/60" htmlFor="popup-link-label">
              Button text
            </label>
            <input
              id="popup-link-label"
              name="link_label"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder={previewLabels.readMore}
              maxLength={40}
              disabled={!link.trim()}
              className="input mt-1 w-full disabled:opacity-50"
            />
          </div>
        </div>
      </section>

      <section className={box}>
        <p className={label}>Who sees it</p>
        <div className="mt-2 space-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="audience" value="all" checked={audience === 'all'} onChange={() => setAudience('all')} />
            All users
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="audience" value="roles" checked={audience === 'roles'} onChange={() => setAudience('roles')} data-testid="audience-roles" />
            Only these roles:
          </label>
          <div className={`flex flex-wrap gap-2 pl-6 ${audience === 'roles' ? '' : 'pointer-events-none opacity-40'}`}>
            {roles.map((r) => (
              <label
                key={r.key}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 ring-1 transition ${
                  picked.includes(r.key) ? 'bg-indigo/10 ring-indigo text-indigo' : 'ring-sand text-ink/70'
                }`}
              >
                <input
                  type="checkbox"
                  name="roles"
                  value={r.key}
                  checked={picked.includes(r.key)}
                  onChange={() => toggleRole(r.key)}
                  disabled={audience !== 'roles'}
                  className="h-3.5 w-3.5"
                  data-testid={`role-${r.key}`}
                />
                {r.name}
              </label>
            ))}
          </div>
          {audience === 'roles' && picked.length === 0 && <p className="pl-6 text-xs text-incorrect">Choose at least one role.</p>}
        </div>
      </section>

      <section className={box}>
        <p className={label}>When it shows</p>
        <div className="mt-2 space-y-3 text-sm">
          <label className="flex items-start gap-2">
            <input type="radio" name="display_type" value="until_closed" checked={display === 'until_closed'} onChange={() => setDisplay('until_closed')} className="mt-1" />
            <span>
              <span className="font-medium text-ink">Show once until closed</span>
              <span className="block text-xs text-ink/50">From publishing, each user sees it after logging in until they close it — then never again.</span>
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" name="display_type" value="scheduled" checked={display === 'scheduled'} onChange={() => setDisplay('scheduled')} className="mt-1" data-testid="display-scheduled" />
            <span>
              <span className="font-medium text-ink">Time-based</span>
              <span className="block text-xs text-ink/50">Shows only between a start and an end time.</span>
            </span>
          </label>
          {display === 'scheduled' && (
            <div className="space-y-3 rounded-xl bg-paper p-3 sm:ml-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-ink/60">
                  Start (Japan time)
                  <input type="datetime-local" name="starts_at" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="input mt-1 w-full text-sm" data-testid="popup-starts" />
                </label>
                <label className="text-xs text-ink/60">
                  End (Japan time)
                  <input type="datetime-local" name="ends_at" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="input mt-1 w-full text-sm" data-testid="popup-ends" />
                </label>
              </div>
              <div className="space-y-1.5">
                <label className="flex items-center gap-2">
                  <input type="radio" name="frequency" value="once" checked={frequency === 'once'} onChange={() => setFrequency('once')} />
                  Once per user (until they close it)
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name="frequency" value="every_login" checked={frequency === 'every_login'} onChange={() => setFrequency('every_login')} data-testid="frequency-every" />
                  Again on every login, until it ends
                </label>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setPreview(true)}
          disabled={!message.trim()}
          className="rounded-xl px-4 py-2.5 text-sm font-semibold text-indigo ring-1 ring-indigo transition hover:bg-indigo/5 disabled:opacity-40"
          data-testid="popup-preview"
        >
          👁 Preview
        </button>
        <SubmitButton name="status" value="draft" className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-ink ring-1 ring-sand hover:bg-sand/30" data-testid="popup-save-draft">
          Save as draft
        </SubmitButton>
        <SubmitButton
          name="status"
          value="published"
          disabled={!linkValid || (audience === 'roles' && picked.length === 0)}
          className="rounded-xl bg-indigo px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo/90 disabled:opacity-40"
          data-testid="popup-publish"
        >
          {initial?.status === 'published' ? 'Save and keep published' : 'Publish'}
        </SubmitButton>
      </div>

      {preview && (
        <PopupCard
          item={{ title: title.trim() || null, message: message.trim(), link_url: linkValid && link.trim() ? link.trim() : null, link_label: linkLabel.trim() || null }}
          labels={previewLabels}
          onClose={() => setPreview(false)}
          onLink={() => setPreview(false)}
        />
      )}
    </form>
  )
}
