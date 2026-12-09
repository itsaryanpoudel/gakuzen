import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { SpeciesEvents } from '@/components/admin/species-events'
import type { AdminSpecies, SpeciesEvent } from '@/lib/species'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { adminLabels } from '../labels'

export const dynamic = 'force-dynamic'

export interface CatchRow {
  username: string
  species: { id: number; name_en: string; rarity: string; image: string }
  credits: number
  at: string
}

/** Admin → Special Events: when species appear in Kanji Fishing and under which rules (migration 0034). */
export default async function AdminSpeciesEventsPage({ searchParams }: { searchParams: { ok?: string; error?: string; t?: string; catches?: string } }) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const [ev, lib] = await Promise.all([supabase.rpc('admin_species_events'), supabase.rpc('admin_species_list')])
  const data = (ev.data ?? { events: [], classes: [] }) as { events: SpeciesEvent[]; classes: { id: string; name: string }[] }
  const library = ((lib.data ?? []) as AdminSpecies[]).filter((s) => !s.hidden)
  const catchesFor = /^[0-9a-f-]{36}$/.test(searchParams.catches ?? '') ? searchParams.catches! : null
  const catches = catchesFor
    ? (((await supabase.rpc('admin_species_event_catches', { p_id: catchesFor })).data ?? []) as CatchRow[])
    : null

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl text-ink">{t('asp.eventsLink')}</h1>
        <Link href="/admin/species" className="rounded-xl border border-sand bg-white px-4 py-2 text-sm text-ink">
          {t('asp.title')}
        </Link>
      </div>
      <p className="mt-2 text-sm text-ink/60">
        {t('asev.intro')}
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {ev.error && (
          <Warning>
            <strong>{t('adm.dbNeeded')}</strong> {t('adm.runFirst', { file: '0034_event_species.sql' })}
          </Warning>
        )}
      </div>
      <SpeciesEvents key={searchParams.t ?? ''} events={data.events} classes={data.classes} library={library} catchesFor={catchesFor} catches={catches}
        labels={adminLabels(t, ['asev.', 'adm.rar.', 'adm.cancel', 'adm.search', 'asp.allRar'])} locale={LOCALES[getLang()]} />
    </div>
  )
}
