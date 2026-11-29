'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { COUNTRIES, countryName } from '@/lib/countries'
import { Flag } from './flag'

export interface CountryPickerLabels {
  choose: string
  search: string
  none: string
}

/**
 * Searchable country list with flags and full names (in the visitor's
 * language, English names also match). Sends `name` with the form.
 */
export function CountryPicker({
  lang,
  name,
  value,
  onChange,
  labels,
  invalid,
}: {
  lang: string
  name?: string
  value: string | null
  onChange: (code: string) => void
  labels: CountryPickerLabels
  invalid?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const id = useId()

  const all = useMemo(
    () =>
      COUNTRIES.map((c) => ({ ...c, local: countryName(c.code, lang) })).sort((a, b) =>
        a.local.localeCompare(b.local, lang),
      ),
    [lang],
  )
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return all
    return all.filter(
      (c) => c.local.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q,
    )
  }, [all, query])

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const pick = (code: string) => {
    onChange(code)
    setOpen(false)
    setQuery('')
  }

  return (
    <div ref={boxRef} className="relative">
      {name && <input type="hidden" name={name} value={value ?? ''} />}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        data-testid="country-button"
        className={`input flex items-center gap-2 text-left ${invalid ? 'border-incorrect' : ''}`}
      >
        {value ? (
          <>
            <span className="flex w-[1.375rem] shrink-0">
              <Flag code={value} />
            </span>
            <span className="min-w-0 flex-1 truncate">{countryName(value, lang)}</span>
          </>
        ) : (
          <span className="flex-1 text-ink/40">{labels.choose}</span>
        )}
        <span className="text-ink/40" aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-sand">
          <div className="border-b border-sand/60 p-2">
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={labels.search}
              aria-label={labels.search}
              aria-controls={`${id}-list`}
              aria-activedescendant={matches[active] ? `${id}-${matches[active].code}` : undefined}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setActive((a) => Math.min(a + 1, matches.length - 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setActive((a) => Math.max(a - 1, 0))
                } else if (e.key === 'Enter') {
                  e.preventDefault()
                  if (matches[active]) pick(matches[active].code)
                } else if (e.key === 'Escape') {
                  setOpen(false)
                }
              }}
              className="input py-1.5 text-sm"
            />
          </div>
          <ul ref={listRef} id={`${id}-list`} role="listbox" className="max-h-64 overflow-y-auto py-1">
            {matches.length === 0 && <li className="px-3 py-2 text-sm text-ink/50">{labels.none}</li>}
            {matches.map((c, i) => (
              <li
                key={c.code}
                id={`${id}-${c.code}`}
                data-index={i}
                role="option"
                aria-selected={value === c.code}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(c.code)}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm ${
                  i === active ? 'bg-indigo/10' : ''
                } ${value === c.code ? 'font-semibold text-indigo' : 'text-ink'}`}
              >
                <span className="flex w-[1.375rem] shrink-0">
                  <Flag code={c.code} lazy />
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {c.local}
                  {c.local !== c.name && <span className="ml-1.5 text-xs text-ink/40">{c.name}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
