'use client'

import { useMemo, useState } from 'react'

export interface PickClass {
  id: string
  name: string
  members?: number
}
export interface PickStudent {
  id: string
  username: string
  name: string
  classes?: string
}
export interface AudienceLabels {
  sendTo: string
  everyone?: string
  classes: string
  students: string
  pickClasses: string
  pickStudents: string
  search: string
  selected: string // contains {n}
  noClasses: string
  noStudents: string
  members?: string // contains {n}
}

/**
 * "Who is this for?" — everyone (admins only), whole classes or selected
 * students. Sends `audience`, `class_id` (checkboxes) and `student_id`
 * (hidden inputs) with the surrounding form.
 */
export function AudiencePicker({
  allowEveryone,
  classes,
  students,
  initial,
  labels,
}: {
  allowEveryone: boolean
  classes: PickClass[]
  students: PickStudent[]
  initial: { audience: string; classIds: string[]; studentIds: string[] }
  labels: AudienceLabels
}) {
  const start = !allowEveryone && initial.audience === 'everyone' ? 'classes' : initial.audience
  const [audience, setAudience] = useState(start)
  const [classIds, setClassIds] = useState<string[]>(initial.classIds)
  const [studentIds, setStudentIds] = useState<string[]>(initial.studentIds)
  const [query, setQuery] = useState('')

  const byId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students])
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q
      ? students.filter((s) => `${s.username} ${s.name} ${s.classes ?? ''}`.toLowerCase().includes(q))
      : students
    return list.slice(0, 60)
  }, [students, query])

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  const options = [
    ...(allowEveryone ? [{ v: 'everyone', l: labels.everyone ?? 'Everyone' }] : []),
    { v: 'classes', l: labels.classes },
    { v: 'students', l: labels.students },
  ]

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-ink/80">{labels.sendTo}</legend>
      <input type="hidden" name="audience" value={audience} />
      <div className="inline-flex flex-wrap gap-1 rounded-xl bg-sand/30 p-1" role="radiogroup">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={audience === o.v}
            onClick={() => setAudience(o.v)}
            className={`rounded-lg px-3 py-1.5 text-sm transition active:scale-[0.97] ${
              audience === o.v ? 'bg-white font-medium text-indigo shadow-sm' : 'text-ink/60 hover:text-ink'
            }`}
          >
            {o.l}
          </button>
        ))}
      </div>

      {audience === 'classes' && (
        <div className="mt-3">
          <p className="mb-1.5 text-xs text-ink/60">{labels.pickClasses}</p>
          {classes.length === 0 ? (
            <p className="text-sm text-ink/50">{labels.noClasses}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {classes.map((c) => {
                const on = classIds.includes(c.id)
                return (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 transition ${
                      on ? 'bg-indigo/10 text-indigo ring-indigo' : 'bg-white text-ink ring-sand hover:ring-indigo/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="class_id"
                      value={c.id}
                      checked={on}
                      onChange={() => setClassIds((l) => toggle(l, c.id))}
                      className="h-4 w-4 accent-indigo"
                    />
                    <span>{c.name}</span>
                    {labels.members && c.members !== undefined && (
                      <span className="text-xs text-ink/40">{labels.members.replace('{n}', String(c.members))}</span>
                    )}
                  </label>
                )
              })}
            </div>
          )}
        </div>
      )}

      {audience === 'students' && (
        <div className="mt-3">
          {studentIds.map((id) => (
            <input key={id} type="hidden" name="student_id" value={id} />
          ))}
          {studentIds.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {studentIds.map((id) => {
                const s = byId.get(id)
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStudentIds((l) => l.filter((x) => x !== id))}
                    className="flex items-center gap-1 rounded-full bg-indigo/10 py-1 pl-3 pr-2 text-xs text-indigo"
                  >
                    {s ? s.name || s.username : '?'} <span aria-hidden="true">×</span>
                  </button>
                )
              })}
            </div>
          )}
          <p className="mb-1.5 text-xs text-ink/60">
            {labels.pickStudents} · {labels.selected.replace('{n}', String(studentIds.length))}
          </p>
          {students.length === 0 ? (
            <p className="text-sm text-ink/50">{labels.noStudents}</p>
          ) : (
            <>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={labels.search}
                className="input mb-2 text-sm"
              />
              <ul className="max-h-60 overflow-y-auto rounded-xl bg-white ring-1 ring-sand">
                {matches.map((s) => {
                  const on = studentIds.includes(s.id)
                  return (
                    <li key={s.id} className="border-b border-sand/50 last:border-0">
                      <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-sand/20">
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => setStudentIds((l) => toggle(l, s.id))}
                          className="h-4 w-4 accent-indigo"
                          aria-label={s.username}
                        />
                        <span className="min-w-0 flex-1 truncate">
                          {s.name || s.username} <span className="text-ink/40">@{s.username}</span>
                        </span>
                        {s.classes && <span className="shrink-0 text-xs text-ink/40">{s.classes}</span>}
                      </label>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </fieldset>
  )
}
