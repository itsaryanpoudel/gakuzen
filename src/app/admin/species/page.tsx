import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { SpeciesLibrary } from '@/components/admin/species-library'
import type { AdminSpecies } from '@/lib/species'
import { getT } from '@/lib/i18n-server'
import { adminLabels } from './labels'

export const dynamic = 'force-dynamic'

/** Admin → Species Library: every collectible species, its picture, rarity and how many were caught (migration 0034). */
export default async function AdminSpeciesPage({ searchParams }: { searchParams: { ok?: string; error?: string; t?: string } }) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const { data, error } = await supabase.rpc('admin_species_list')
  const list = (data ?? []) as AdminSpecies[]

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl text-ink">{t('asp.title')}</h1>
        <Link href="/admin/species/events" className="rounded-xl bg-indigo px-4 py-2 text-sm font-medium text-paper shadow-sm" data-testid="species-events-link">
          {t('asp.eventsLink')}
        </Link>
      </div>
      <p className="mt-2 text-sm text-ink/60">
        {t('asp.intro')}
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {error && (
          <Warning>
            <strong>{t('adm.dbNeeded')}</strong> {t('adm.runFirst', { file: '0034_event_species.sql' })}
          </Warning>
        )}
      </div>
      <SpeciesLibrary key={searchParams.t ?? ''} list={list} labels={adminLabels(t, ['asp.', 'adm.rar.', 'adm.cancel', 'adm.save'])} />
    </div>
  )
}
