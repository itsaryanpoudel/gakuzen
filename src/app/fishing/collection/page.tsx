import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { CollectionBook } from '@/components/species/collection-book'
import type { SpeciesCollection } from '@/lib/species'

export const dynamic = 'force-dynamic'

/** My collection book (migration 0034): every event species, caught ones in colour, the rest as "???" shadows. */
export default async function CollectionPage() {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_fishing'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const { data } = await supabase.rpc('my_species_collection')
  const c = (data as SpeciesCollection | null) ?? { species: [], collected: 0 }

  return (
    <section className="mx-auto max-w-2xl px-4 py-5 sm:py-8" data-testid="sp-collection-page">
      <Link href="/fishing" className="text-sm font-semibold text-indigo hover:underline">
        ← {t('fish.stBack')}
      </Link>
      <div className="mt-3 overflow-hidden rounded-3xl bg-gradient-to-br from-[#3b1d6e] via-[#5b3aa8] to-[#2f7de1] p-5 text-white shadow-xl">
        <h1 className="font-heading text-3xl leading-tight">{t('sp.collectionTitle')}</h1>
        <p className="mt-1 text-sm text-white/85" data-testid="sp-collection-count" data-n={c.collected}>
          {t('sp.collectionSub', { n: c.collected, total: c.species.length })}
        </p>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-gradient-to-r from-[#ffd34d] to-[#ff7eb3]" style={{ width: `${c.species.length ? (c.collected / c.species.length) * 100 : 0}%` }} />
        </div>
      </div>
      <CollectionBook list={c.species} lang={lang} locale={LOCALES[lang]} />
    </section>
  )
}
