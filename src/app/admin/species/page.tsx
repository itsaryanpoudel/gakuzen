import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { SpeciesLibrary } from '@/components/admin/species-library'
import type { AdminSpecies } from '@/lib/species'

export const dynamic = 'force-dynamic'

/** Admin → Species Library: every collectible species, its picture, rarity and how many were caught (migration 0034). */
export default async function AdminSpeciesPage({ searchParams }: { searchParams: { ok?: string; error?: string; t?: string } }) {
  const { supabase } = await requireAdmin()
  const { data, error } = await supabase.rpc('admin_species_list')
  const list = (data ?? []) as AdminSpecies[]

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl text-ink">🐚 Species Library</h1>
        <Link href="/admin/species/events" className="rounded-xl bg-indigo px-4 py-2 text-sm font-medium text-paper shadow-sm" data-testid="species-events-link">
          🎉 Special Events
        </Link>
      </div>
      <p className="mt-2 text-sm text-ink/60">
        All the sea creatures and gadgets players can collect. Put them into a <strong>Special Event</strong> to make them
        appear in Kanji Fishing. Tap a card to change its name, rarity, movement or picture. A hidden species never appears
        in events or in collection books (players who already caught it keep it). Nothing is deleted.
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {error && (
          <Warning>
            <strong>Database update needed.</strong> Run <code>0034_event_species.sql</code> in the Supabase SQL Editor first.
          </Warning>
        )}
      </div>
      <SpeciesLibrary key={searchParams.t ?? ''} list={list} />
    </div>
  )
}
