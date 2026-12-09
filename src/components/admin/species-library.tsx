'use client'

import { useMemo, useState } from 'react'
import { saveSpeciesAction } from '@/app/admin/species/actions'
import { SubmitButton } from '@/components/ui/submit-button'
import { fill, type AdminLabels } from '@/lib/fill-labels'
import { RARITIES, RARITY_STYLE, SPECIES_KINDS, type AdminSpecies, type Rarity, type SpeciesKind } from '@/lib/species'


/** Admin → Species Library: a filterable grid; tap a card to edit (or add a new species). */
export function SpeciesLibrary({ list, labels: L }: { list: AdminSpecies[]; labels: AdminLabels }) {
  const [q, setQ] = useState('')
  const [rarity, setRarity] = useState<Rarity | ''>('')
  const [kind, setKind] = useState<SpeciesKind | ''>('')
  const [edit, setEdit] = useState<AdminSpecies | 'new' | null>(null)

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return list.filter(
      (x) =>
        (!rarity || x.rarity === rarity) &&
        (!kind || x.kind === kind) &&
        (!s || x.name_en.toLowerCase().includes(s) || x.name_ja.includes(s) || String(x.id) === s),
    )
  }, [list, q, rarity, kind])
  const count = (r: Rarity) => list.filter((x) => x.rarity === r && !x.hidden).length

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L['asp.searchPh']} className="input max-w-xs" data-testid="species-search" />
        <select value={rarity} onChange={(e) => setRarity(e.target.value as Rarity | '')} className="input w-auto" data-testid="species-filter-rarity">
          <option value="">{L['asp.allRar']}</option>
          {RARITIES.map((r) => (
            <option key={r} value={r}>
              {L[`adm.rar.${r}`]} ({count(r)})
            </option>
          ))}
        </select>
        <select value={kind} onChange={(e) => setKind(e.target.value as SpeciesKind | '')} className="input w-auto" data-testid="species-filter-kind">
          <option value="">{L['asp.allMoves']}</option>
          {SPECIES_KINDS.map((k) => (
            <option key={k} value={k}>
              {L[`asp.k.${k}`]}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setEdit('new')} className="ml-auto rounded-xl bg-indigo px-4 py-2 text-sm font-medium text-paper" data-testid="species-add">
          {L['asp.add']}
        </button>
      </div>
      <p className="mt-2 text-xs text-ink/50" data-testid="species-count">
        {fill(L['asp.count'], { shown: shown.length, total: list.length })}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {shown.map((s) => (
          <button
            type="button"
            key={s.id}
            onClick={() => setEdit(s)}
            className={`relative rounded-2xl bg-gradient-to-b from-[#eaf7ff] to-[#cde9fa] p-2 text-center ring-2 transition hover:-translate-y-0.5 ${RARITY_STYLE[s.rarity].ring} ${RARITY_STYLE[s.rarity].glow} ${s.hidden ? 'opacity-45' : ''}`}
            data-testid="species-card"
            data-id={s.id}
          >
            <span className="absolute left-2 top-1 text-[10px] text-ink/50">#{s.id}</span>
            {s.hidden && <span className="absolute right-2 top-1 text-[10px] font-bold text-ink/60">{L['asp.hidden']}</span>}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image} alt="" className="mx-auto h-20 w-20 object-contain" loading="lazy" />
            <p className="mt-1 truncate text-xs font-bold text-ink">{s.name_en}</p>
            <p className="truncate text-[11px] text-ink/60">{s.name_ja || '—'}</p>
            <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${RARITY_STYLE[s.rarity].badge}`}>{L[`adm.rar.${s.rarity}`]}</span>
            <p className="mt-1 text-[10px] text-ink/50">
              {fill(L['asp.caughtPlayers'], { caught: s.caught, players: s.players })}
            </p>
          </button>
        ))}
      </div>

      {edit && <SpeciesForm s={edit === 'new' ? null : edit} L={L} onClose={() => setEdit(null)} />}
    </div>
  )
}

function SpeciesForm({ s, L, onClose }: { s: AdminSpecies | null; L: AdminLabels; onClose: () => void }) {
  const [preview, setPreview] = useState(s?.image ?? '')
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-3 sm:items-center" onClick={onClose}>
      <form
        action={saveSpeciesAction}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
        data-testid="species-form"
      >
        <h2 className="font-heading text-lg text-ink">{s ? fill(L['asp.editTitle'], { id: s.id }) : L['asp.addTitle']}</h2>
        {s && <input type="hidden" name="id" value={s.id} />}
        <input type="hidden" name="image" value={s?.image ?? ''} />
        <div className="mt-3 flex items-center gap-4">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#eaf7ff] to-[#cde9fa]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview ? <img src={preview} alt="" className="h-20 w-20 object-contain" /> : <span className="text-xs text-ink/40">{L['asp.noPic']}</span>}
          </div>
          <label className="block text-sm">
            <span className="mb-1 block text-ink/70">{s ? L['asp.newPic'] : L['asp.pic']}</span>
            <input
              type="file"
              name="file"
              accept="image/png,image/webp"
              required={!s}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) setPreview(URL.createObjectURL(f))
              }}
              className="text-xs"
              data-testid="species-file"
            />
            <span className="mt-1 block text-xs text-ink/50">{L['asp.picHelp']}</span>
          </label>
        </div>
        <label className="mt-3 block">
          <span className="mb-1 block text-sm text-ink/70">{L['asp.nameEn']}</span>
          <input name="name_en" required maxLength={60} defaultValue={s?.name_en} className="input" data-testid="species-name-en" />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-sm text-ink/70">{L['asp.nameJa']}</span>
          <input name="name_ja" maxLength={60} defaultValue={s?.name_ja} className="input" data-testid="species-name-ja" />
        </label>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">{L['asp.rarity']}</span>
            <select name="rarity" defaultValue={s?.rarity ?? 'common'} className="input" data-testid="species-rarity">
              {RARITIES.map((r) => (
                <option key={r} value={r}>
                  {L[`adm.rar.${r}`]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">{L['asp.moves']}</span>
            <select name="kind" defaultValue={s?.kind ?? 'fish'} className="input" data-testid="species-kind">
              {SPECIES_KINDS.map((k) => (
                <option key={k} value={k}>
                  {L[`asp.k.${k}`]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" name="hidden" defaultChecked={s?.hidden} data-testid="species-hidden" />
          {L['asp.hiddenLabel']}
        </label>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-sand py-2.5 text-sm">
            {L['adm.cancel']}
          </button>
          <SubmitButton className="flex-1 justify-center rounded-xl bg-indigo py-2.5 text-sm font-medium text-paper" data-testid="species-save">
            {L['adm.save']}
          </SubmitButton>
        </div>
      </form>
    </div>
  )
}
