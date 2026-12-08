'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { deleteSpeciesEventAction, saveSpeciesEventAction } from '@/app/admin/species/actions'
import { SubmitButton } from '@/components/ui/submit-button'
import { isoToJstInput } from '@/lib/events'
import {
  RARITIES, RARITY_DEFAULTS, RARITY_STYLE,
  type AdminSpecies, type EventMode, type Species, type SpeciesEvent, type SpeciesEventItem,
} from '@/lib/species'
import type { CatchRow } from '@/app/admin/species/events/page'

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })

const STATE: Record<SpeciesEvent['state'], { label: string; tone: string }> = {
  live: { label: '🟢 Live now', tone: 'bg-correct/15 text-correct' },
  test: { label: '🧪 Test (admins only)', tone: 'bg-sun/25 text-ink' },
  soon: { label: '⏳ Starts later', tone: 'bg-sky/20 text-indigo' },
  ended: { label: 'Ended', tone: 'bg-ink/10 text-ink/60' },
  off: { label: 'Off', tone: 'bg-ink/10 text-ink/60' },
}

function Img({ s, size = 'h-10 w-10' }: { s: Pick<Species, 'image'>; size?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={s.image} alt="" className={`${size} object-contain`} loading="lazy" />
}

export function SpeciesEvents({
  events, classes, library, catchesFor, catches,
}: {
  events: SpeciesEvent[]
  classes: { id: string; name: string }[]
  library: AdminSpecies[]
  catchesFor: string | null
  catches: CatchRow[] | null
}) {
  const [edit, setEdit] = useState<SpeciesEvent | 'new' | null>(null)
  if (edit) return <EventEditor ev={edit === 'new' ? null : edit} classes={classes} library={library} onClose={() => setEdit(null)} />

  return (
    <div>
      <button type="button" onClick={() => setEdit('new')} className="rounded-xl bg-indigo px-4 py-2 text-sm font-medium text-paper" data-testid="sev-new">
        + New event
      </button>
      {events.length === 0 && <p className="mt-4 text-sm text-ink/60" data-testid="sev-none">No events yet.</p>}
      <div className="mt-4 space-y-3">
        {events.map((e) => (
          <div key={e.id} className="rounded-2xl border border-sand bg-white p-4" data-testid="sev-row" data-state={e.state}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-heading text-lg text-ink">{e.title}</p>
                <p className="text-xs text-ink/60">
                  {when(e.starts_at)} → {when(e.ends_at)} · {e.items.length} species · {e.caught} caught
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATE[e.state].tone}`}>{STATE[e.state].label}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {e.items.map((i) => (
                <span key={i.species.id} title={i.species.name_en} className={`rounded-lg bg-[#eaf7ff] p-0.5 ring-1 ${RARITY_STYLE[i.species.rarity].ring}`}>
                  <Img s={i.species} size="h-9 w-9" />
                </span>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <button type="button" onClick={() => setEdit(e)} className="rounded-lg bg-indigo/10 px-3 py-1.5 font-medium text-indigo" data-testid="sev-edit">
                Edit
              </button>
              <Link href={catchesFor === e.id ? '/admin/species/events' : `/admin/species/events?catches=${e.id}`} className="rounded-lg bg-ink/5 px-3 py-1.5 text-ink" data-testid="sev-catches-link">
                {catchesFor === e.id ? 'Hide catches' : 'Who caught what'}
              </Link>
              {e.caught === 0 && (
                <form action={deleteSpeciesEventAction} onSubmit={(ev) => !confirm(`Delete “${e.title}”?`) && ev.preventDefault()}>
                  <input type="hidden" name="id" value={e.id} />
                  <SubmitButton className="rounded-lg px-3 py-1.5 text-incorrect hover:bg-incorrect/5">Delete</SubmitButton>
                </form>
              )}
            </div>
            {catchesFor === e.id && catches && (
              <div className="mt-3 rounded-xl bg-paper p-3" data-testid="sev-catches">
                {catches.length === 0 ? (
                  <p className="text-sm text-ink/60">Nobody has caught anything yet.</p>
                ) : (
                  <ul className="divide-y divide-sand text-sm">
                    {catches.map((c, n) => (
                      <li key={n} className="flex items-center gap-2 py-1.5" data-testid="sev-catch-row">
                        <Img s={c.species} size="h-8 w-8" />
                        <span className="font-medium">@{c.username}</span>
                        <span className="text-ink/70">{c.species.name_en}</span>
                        {c.credits > 0 && <span className="text-xs text-ink/50">+{c.credits} credits</span>}
                        <span className="ml-auto text-xs text-ink/50">{when(c.at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

type Item = Omit<SpeciesEventItem, 'species'> & { species: Species }

function newItem(s: Species): Item {
  const d = RARITY_DEFAULTS[s.rarity]
  return {
    species: s, one_in: d.one_in, total_limit: d.total_limit, per_player: null, who: 'all', min_level: null, class_id: null,
    question_level: null, places: 'both', bonus_credits: 0, notify: s.rarity === 'legendary',
  }
}

function EventEditor({
  ev, classes, library, onClose,
}: {
  ev: SpeciesEvent | null
  classes: { id: string; name: string }[]
  library: AdminSpecies[]
  onClose: () => void
}) {
  const [items, setItems] = useState<Item[]>(ev?.items ?? [])
  const [mode, setMode] = useState<EventMode>(ev?.mode ?? 'test')
  const [pick, setPick] = useState(false)
  const [q, setQ] = useState('')
  const [rar, setRar] = useState('')
  const inEvent = new Set(items.map((i) => i.species.id))
  const pickable = useMemo(
    () => library.filter((s) => (!rar || s.rarity === rar) && (!q || s.name_en.toLowerCase().includes(q.toLowerCase()) || s.name_ja.includes(q))),
    [library, q, rar],
  )
  const set = (id: number, patch: Partial<Item>) => setItems((xs) => xs.map((x) => (x.species.id === id ? { ...x, ...patch } : x)))
  const toggle = (s: Species) =>
    setItems((xs) => (xs.some((x) => x.species.id === s.id) ? xs.filter((x) => x.species.id !== s.id) : [...xs, newItem(s)]))
  const payload = JSON.stringify(
    items.map((i) => ({
      species: i.species.id, one_in: i.one_in, total_limit: i.total_limit ?? '', per_player: i.per_player ?? '', who: i.who,
      min_level: i.who === 'level' ? i.min_level ?? 1 : '', class_id: i.who === 'class' ? i.class_id ?? '' : '',
      question_level: i.question_level ?? '', places: i.places, bonus_credits: i.bonus_credits, notify: i.notify,
    })),
  )
  const num = (v: string) => (v === '' ? null : Math.max(1, Math.floor(Number(v)) || 1))

  return (
    <form action={saveSpeciesEventAction} className="rounded-2xl border border-sand bg-white p-5" data-testid="sev-form">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-lg text-ink">{ev ? 'Edit event' : 'New event'}</h2>
        <button type="button" onClick={onClose} className="text-sm text-ink/60 hover:text-ink">
          ← Back to the list
        </button>
      </div>
      {ev && <input type="hidden" name="id" value={ev.id} />}
      <input type="hidden" name="items" value={payload} />
      <input type="hidden" name="mode" value={mode} />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm text-ink/70">Event name (players see it)</span>
          <input name="title" required maxLength={80} defaultValue={ev?.title} placeholder="Sakura Festival" className="input" data-testid="sev-title" />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm text-ink/70">Banner message (optional)</span>
          <input name="message" maxLength={300} defaultValue={ev?.message} placeholder="Rare sakura creatures are in the pond!" className="input" data-testid="sev-message" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-ink/70">Starts (Japan time)</span>
          <input type="datetime-local" name="starts_at" required defaultValue={isoToJstInput(ev?.starts_at)} className="input" data-testid="sev-starts" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-ink/70">Ends (Japan time)</span>
          <input type="datetime-local" name="ends_at" required defaultValue={isoToJstInput(ev?.ends_at)} className="input" data-testid="sev-ends" />
        </label>
      </div>
      <div className="mt-4">
        <span className="mb-1 block text-sm text-ink/70">Who sees it</span>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {(
            [
              ['test', '🧪 Test — only admins'],
              ['live', '🟢 Live — everyone'],
              ['off', '⏸ Off'],
            ] as [EventMode, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ring-1 ${mode === m ? 'bg-indigo text-paper ring-indigo' : 'bg-white text-ink ring-sand'}`}
              data-testid={`sev-mode-${m}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-heading text-base text-ink">Species in this event ({items.length})</h3>
        <button type="button" onClick={() => setPick((p) => !p)} className="rounded-lg bg-indigo/10 px-3 py-1.5 text-sm font-medium text-indigo" data-testid="sev-pick-toggle">
          {pick ? 'Done choosing' : '+ Choose species'}
        </button>
      </div>
      {items.length > 15 && <p className="mt-1 text-xs text-vermillion">Tip: 10–15 species per event keeps the rest new for later events.</p>}

      {pick && (
        <div className="mt-3 rounded-xl bg-paper p-3" data-testid="sev-picker">
          <div className="flex flex-wrap gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="input max-w-[12rem]" data-testid="sev-pick-search" />
            <select value={rar} onChange={(e) => setRar(e.target.value)} className="input w-auto">
              <option value="">All rarities</option>
              {RARITIES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-2 grid max-h-72 grid-cols-4 gap-1.5 overflow-y-auto sm:grid-cols-8">
            {pickable.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => toggle(s)}
                title={s.name_en}
                className={`relative rounded-lg bg-[#eaf7ff] p-1 ring-2 ${inEvent.has(s.id) ? 'ring-indigo' : RARITY_STYLE[s.rarity].ring + ' opacity-80'}`}
                data-testid="sev-pick"
                data-id={s.id}
                aria-pressed={inEvent.has(s.id)}
              >
                {inEvent.has(s.id) && <span className="absolute right-0.5 top-0 text-xs">✅</span>}
                <Img s={s} size="mx-auto h-10 w-10" />
                <span className="block truncate text-[10px] text-ink/70">{s.name_en}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 space-y-3">
        {items.map((i) => (
          <div key={i.species.id} className={`rounded-xl p-3 ring-1 ${RARITY_STYLE[i.species.rarity].ring}`} data-testid="sev-item" data-id={i.species.id}>
            <div className="flex items-center gap-2">
              <Img s={i.species} />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{i.species.name_en}</p>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${RARITY_STYLE[i.species.rarity].badge}`}>{i.species.rarity}</span>
                {i.caught != null && <span className="ml-2 text-xs text-ink/50">{i.caught} caught</span>}
              </div>
              <button type="button" onClick={() => toggle(i.species)} className="ml-auto text-xs text-incorrect" data-testid="sev-item-remove">
                Remove
              </button>
            </div>
            <div className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
              <label className="block">
                <span className="block text-xs text-ink/60">Appears in 1 of every … rounds</span>
                <input type="number" min={1} max={100000} value={i.one_in} onChange={(e) => set(i.species.id, { one_in: num(e.target.value) ?? 1 })} className="input" data-testid="sev-one-in" />
              </label>
              <label className="block">
                <span className="block text-xs text-ink/60">Total for the whole event (empty = no limit)</span>
                <input type="number" min={1} value={i.total_limit ?? ''} onChange={(e) => set(i.species.id, { total_limit: num(e.target.value) })} className="input" data-testid="sev-total" />
              </label>
              <label className="block">
                <span className="block text-xs text-ink/60">Most per player (empty = no limit)</span>
                <input type="number" min={1} value={i.per_player ?? ''} onChange={(e) => set(i.species.id, { per_player: num(e.target.value) })} className="input" data-testid="sev-per-player" />
              </label>
              <label className="block">
                <span className="block text-xs text-ink/60">Who can see it</span>
                <select value={i.who} onChange={(e) => set(i.species.id, { who: e.target.value as Item['who'] })} className="input" data-testid="sev-who">
                  <option value="all">Everyone</option>
                  <option value="level">Level … or higher</option>
                  <option value="class">Students in one class</option>
                </select>
              </label>
              {i.who === 'level' && (
                <label className="block">
                  <span className="block text-xs text-ink/60">Lowest level</span>
                  <input type="number" min={1} max={1000} value={i.min_level ?? 1} onChange={(e) => set(i.species.id, { min_level: num(e.target.value) })} className="input" data-testid="sev-min-level" />
                </label>
              )}
              {i.who === 'class' && (
                <label className="block">
                  <span className="block text-xs text-ink/60">Class</span>
                  <select value={i.class_id ?? ''} onChange={(e) => set(i.species.id, { class_id: e.target.value || null })} className="input" data-testid="sev-class">
                    <option value="">Choose…</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block">
                <span className="block text-xs text-ink/60">Where</span>
                <select value={i.places} onChange={(e) => set(i.species.id, { places: e.target.value as Item['places'] })} className="input" data-testid="sev-places">
                  <option value="both">Solo rounds and battles</option>
                  <option value="solo">Solo rounds only</option>
                  <option value="battle">Battles only</option>
                </select>
              </label>
              <label className="block">
                <span className="block text-xs text-ink/60">Bonus question level</span>
                <select value={i.question_level ?? ''} onChange={(e) => set(i.species.id, { question_level: (e.target.value || null) as Item['question_level'] })} className="input" data-testid="sev-qlevel">
                  <option value="">Player’s goal level (or any)</option>
                  {['N5', 'N4', 'N3', 'N2', 'N1'].map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="block text-xs text-ink/60">Bonus credits when caught</span>
                <input type="number" min={0} max={10000} value={i.bonus_credits} onChange={(e) => set(i.species.id, { bonus_credits: Math.max(0, Math.floor(Number(e.target.value)) || 0) })} className="input" data-testid="sev-bonus" />
              </label>
              {i.species.rarity === 'legendary' && (
                <label className="flex items-center gap-2 self-end pb-2 text-sm">
                  <input type="checkbox" checked={i.notify} onChange={(e) => set(i.species.id, { notify: e.target.checked })} data-testid="sev-notify" />
                  🔔 Tell everyone when caught
                </label>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={onClose} className="rounded-xl border border-sand px-5 py-2.5 text-sm">
          Cancel
        </button>
        <SubmitButton className="rounded-xl bg-indigo px-5 py-2.5 text-sm font-medium text-paper" data-testid="sev-save">
          Save event
        </SubmitButton>
      </div>
    </form>
  )
}
