'use client'
/// <reference types="react-dom/canary" />

import { useEffect, useRef, useState } from 'react'
import { useFormState } from 'react-dom'
import { SubmitButton } from '@/components/ui/submit-button'
import { findPeopleAction, saveMeetingRoomAction, type MeetingFormState } from '@/app/admin/meetings/actions'
import type { MeetingPerson } from '@/lib/meetings'
import type { RoleOption } from '@/lib/popups'

/**
 * Create / edit a meeting room (Admin → Meeting rooms): title, description,
 * whole roles (live) and/or people found with the search bar.
 */
export function MeetingRoomForm({
  initial,
  roles,
}: {
  initial?: { id: string; title: string; description: string | null; roles: string[]; named: MeetingPerson[] } | null
  roles: RoleOption[]
}) {
  const [state, action] = useFormState<MeetingFormState | null, FormData>(saveMeetingRoomAction, null)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [picked, setPicked] = useState<string[]>(initial?.roles ?? [])
  const [people, setPeople] = useState<MeetingPerson[]>(initial?.named ?? [])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MeetingPerson[]>([])
  const [searching, setSearching] = useState(false)
  const seq = useRef(0)

  // search as you type (2+ letters), a moment after typing stops
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      return
    }
    const n = ++seq.current
    setSearching(true)
    const id = setTimeout(() => {
      findPeopleAction(q)
        .then((r) => {
          if (n === seq.current) setResults(r)
        })
        .catch(() => {})
        .finally(() => {
          if (n === seq.current) setSearching(false)
        })
    }, 300)
    return () => clearTimeout(id)
  }, [query])

  const toggleRole = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))
  const add = (p: MeetingPerson) => setPeople((list) => (list.some((x) => x.username === p.username) ? list : [...list, p]))
  const removePerson = (u: string) => setPeople((list) => list.filter((x) => x.username !== u))
  const roleName = (k: string) => roles.find((r) => r.key === k)?.name ?? k
  const nothing = picked.length === 0 && people.length === 0

  const box = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-5'
  const label = 'block text-sm font-semibold text-ink'
  const hint = 'mt-0.5 text-xs text-ink/50'

  return (
    <form action={action} className="space-y-4" data-testid="meeting-form">
      {state?.error && (
        <p className="rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect" data-testid="meeting-form-error">
          {state.error}
        </p>
      )}
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <section className={box}>
        <label className={label} htmlFor="meeting-title">
          Room name
        </label>
        <input
          id="meeting-title"
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={80}
          required
          placeholder="e.g. December teachers' meeting"
          className="input mt-1.5 w-full"
        />
        <label className={`${label} mt-4`} htmlFor="meeting-description">
          Description <span className="font-normal text-ink/50">(optional)</span>
        </label>
        <textarea
          id="meeting-description"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={500}
          rows={2}
          placeholder="What is this room for?"
          className="input mt-1.5 w-full"
        />
      </section>

      <section className={box}>
        <p className={label}>Who can join</p>
        <p className={hint}>
          Tick whole roles and/or add people by name. A role means everyone who has it — also people who get that role later.
          Admins can always open every room.
        </p>
        <div className="mt-3 flex flex-wrap gap-2" data-testid="meeting-roles">
          {roles.map((r) => {
            const on = picked.includes(r.key)
            return (
              <label
                key={r.key}
                className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 transition ${
                  on ? 'bg-indigo/10 font-semibold text-indigo ring-indigo/50' : 'bg-white text-ink/70 ring-sand hover:bg-sand/30'
                }`}
              >
                <input type="checkbox" name="roles" value={r.key} checked={on} onChange={() => toggleRole(r.key)} className="h-4 w-4 accent-indigo" />
                All {r.name.toLowerCase()}s
              </label>
            )
          })}
        </div>

        <label className={`${label} mt-5`} htmlFor="meeting-search">
          Add people by name
        </label>
        <input
          id="meeting-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault() // don't submit the form while searching
          }}
          placeholder="Search username or name (2+ letters)"
          autoComplete="off"
          className="input mt-1.5 w-full"
          data-testid="meeting-search"
        />
        {query.trim().length >= 2 && (
          <ul className="mt-2 max-h-64 overflow-y-auto rounded-xl ring-1 ring-sand" data-testid="meeting-search-results">
            {searching && results.length === 0 && <li className="px-3 py-2 text-sm text-ink/50">Searching…</li>}
            {!searching && results.length === 0 && <li className="px-3 py-2 text-sm text-ink/50">No one found.</li>}
            {results.map((p) => {
              const added = people.some((x) => x.username === p.username)
              return (
                <li key={p.username} className="flex items-center justify-between gap-2 border-b border-sand/60 px-3 py-2 last:border-b-0">
                  <span className="min-w-0 text-sm">
                    <span className="font-semibold text-ink">{p.username}</span>
                    {p.name && <span className="text-ink/50"> · {p.name}</span>}
                    <span className="ml-1.5 rounded-full bg-sand/50 px-1.5 py-px text-[11px] text-ink/60">{roleName(p.role)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => add(p)}
                    disabled={added}
                    className="shrink-0 rounded-lg px-2.5 py-1 text-sm font-semibold text-indigo ring-1 ring-indigo/40 hover:bg-indigo/5 disabled:text-ink/40 disabled:ring-sand"
                    data-testid="meeting-add-person"
                  >
                    {added ? 'Added ✓' : '+ Add'}
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {people.length > 0 && (
          <div className="mt-3">
            <p className="text-xs font-semibold text-ink/60">Added by name ({people.length})</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5" data-testid="meeting-people">
              {people.map((p) => (
                <li key={p.username} className="flex items-center gap-1 rounded-full bg-indigo/10 py-1 pl-3 pr-1 text-sm text-indigo">
                  <input type="hidden" name="usernames" value={p.username} />
                  {p.username}
                  <button
                    type="button"
                    onClick={() => removePerson(p.username)}
                    className="flex h-5 w-5 items-center justify-center rounded-full text-xs hover:bg-indigo/20"
                    aria-label={`Remove ${p.username}`}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {nothing && <p className="mt-3 text-xs text-vermillion">Choose at least one role or add at least one person.</p>}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton
          disabled={!title.trim() || nothing}
          className="rounded-xl bg-indigo px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo/90 disabled:opacity-50"
          data-testid="meeting-save"
        >
          {initial ? 'Save changes' : 'Open meeting room'}
        </SubmitButton>
        <p className="text-xs text-ink/50">
          {initial ? 'People you remove lose access at once.' : 'The people in it see “Meetings” in their MENU straight away.'}
        </p>
      </div>
    </form>
  )
}
