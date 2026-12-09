'use client'

import { useEffect, useRef, useState } from 'react'
import { findPeopleAction } from '@/app/admin/meetings/actions'
import { giveFishingPassAction } from '@/app/admin/fishing/actions'
import type { MeetingPerson } from '@/lib/meetings'

/** Texts from the server page (in the visitor's language). */
export type FishingPassLabels = {
  title: string; intro: string; person: string; change: string; searchPh: string; nobody: string
  howLong: string; day1: string; days7: string; days30: string; pickDate: string; untilEnd: string; jst: string; give: string
  student: string; teacher: string; admin: string
}

/** Admin → Kanji Fishing → Give a pass (0025): find a person, choose how long. */
export function FishingPassForm({ labels: L }: { minLevel: number; labels: FishingPassLabels }) {
  const LENGTHS = [
    { v: '1', label: L.day1 },
    { v: '7', label: L.days7 },
    { v: '30', label: L.days30 },
    { v: 'date', label: L.pickDate },
  ]
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MeetingPerson[]>([])
  const [searching, setSearching] = useState(false)
  const [person, setPerson] = useState<MeetingPerson | null>(null)
  const [length, setLength] = useState('7')
  const [date, setDate] = useState('')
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

  // tomorrow (Japan time) is the earliest end date
  const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)
  const ready = !!person && (length !== 'date' || date >= today)

  return (
    <form action={giveFishingPassAction} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-pass-form">
      <p className="font-semibold text-ink">{L.title}</p>
      <p className="mt-1 text-sm text-ink/60">
        {L.intro}
      </p>

      <label className="mt-3 block text-sm font-semibold text-ink" htmlFor="fish-pass-search">
        {L.person}
      </label>
      {person ? (
        <p className="mt-1 flex items-center gap-2" data-testid="fish-pass-person">
          <span className="rounded-full bg-indigo/10 px-3 py-1 text-sm font-semibold text-indigo">
            {person.name || person.username} <span className="font-normal">@{person.username}</span>
          </span>
          <button type="button" onClick={() => setPerson(null)} className="text-sm text-ink/50 hover:text-ink" aria-label={L.change}>
            ✕
          </button>
        </p>
      ) : (
        <>
          <input
            id="fish-pass-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={L.searchPh}
            autoComplete="off"
            className="mt-1 w-full rounded-xl border border-sand px-3 py-2 text-sm focus:border-indigo focus:outline-none"
            data-testid="fish-pass-search"
          />
          {query.trim().length >= 2 && (
            <ul className="mt-1 max-h-56 overflow-auto rounded-xl ring-1 ring-sand">
              {results.map((r) => (
                <li key={r.username}>
                  <button
                    type="button"
                    onClick={() => {
                      setPerson(r)
                      setQuery('')
                      setResults([])
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-indigo/5"
                    data-testid="fish-pass-result"
                  >
                    <span>
                      {r.name || r.username} <span className="text-ink/50">@{r.username}</span>
                    </span>
                    <span className="text-xs text-ink/50">{r.role === 'student' || r.role === 'teacher' || r.role === 'admin' ? L[r.role] : r.role}</span>
                  </button>
                </li>
              ))}
              {!searching && results.length === 0 && <li className="px-3 py-2 text-sm text-ink/50">{L.nobody}</li>}
            </ul>
          )}
        </>
      )}

      <p className="mt-3 text-sm font-semibold text-ink">{L.howLong}</p>
      <div className="mt-1 flex flex-wrap gap-2" role="radiogroup" aria-label={L.howLong}>
        {LENGTHS.map((l) => (
          <button
            key={l.v}
            type="button"
            role="radio"
            aria-checked={length === l.v}
            onClick={() => setLength(l.v)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${length === l.v ? 'bg-indigo text-white ring-indigo' : 'text-ink ring-sand hover:bg-sand/40'}`}
            data-testid={`fish-pass-len-${l.v}`}
          >
            {l.label}
          </button>
        ))}
      </div>
      {length === 'date' && (
        <label className="mt-2 block text-sm text-ink/70">
          {L.untilEnd}{' '}
          <input
            type="date"
            value={date}
            min={today}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-sand px-2 py-1 text-sm"
            data-testid="fish-pass-date"
          />{' '}
          {L.jst}
        </label>
      )}

      <input type="hidden" name="username" value={person?.username ?? ''} />
      <input type="hidden" name="length" value={length} />
      <input type="hidden" name="date" value={date} />
      <button
        type="submit"
        disabled={!ready}
        className="mt-4 rounded-lg bg-indigo px-4 py-2 text-sm font-semibold text-white hover:bg-indigo/90 disabled:opacity-40"
        data-testid="fish-pass-give"
      >
        {L.give}
      </button>
    </form>
  )
}
