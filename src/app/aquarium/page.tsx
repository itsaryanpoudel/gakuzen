import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import type { MyAquarium } from '@/lib/aquarium'
import type { MySpeciesAquarium } from '@/lib/species'
import type { MyDecor } from '@/lib/decor'
import { AquariumView, type AquaLabels } from '@/components/aquarium/aquarium-view'

export const dynamic = 'force-dynamic'

const KEYS: (keyof AquaLabels)[] = [
  'balance', 'rule', 'empty', 'add', 'addCost', 'pickTitle', 'pickEmpty', 'goFish', 'addThis', 'close',
  'feed', 'full', 'left', 'hungry', 'strength', 'memorial', 'died', 'added', 'd', 'h', 'm', 'alive',
  'sell', 'sellTitle', 'sellText', 'sellLeft', 'sellNone', 'sellYes', 'cancel', 'sold',
]

/** My Aquarium (migration 0030): keep the fish you caught alive by feeding them with credits. */
export default async function AquariumPage() {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_aquarium'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase, profile } = await requireStudent()
  const t = getT()
  const tt = t as unknown as (key: string, values?: Record<string, string | number>) => string
  // auto-feeder (migration 0040): once a Japan day, before the tank is loaded (refused in View As; that's fine)
  const { data: auto } = await supabase.rpc('aquarium_auto_feed')
  const [{ data }, { data: special }, { data: decor }] = await Promise.all([
    supabase.rpc('my_aquarium'),
    supabase.rpc('my_aquarium_species'), // migration 0035; no creatures without it
    supabase.rpc('my_aquarium_decor'), // migration 0040; no decorations without it
  ])
  const keep = { n: '{n}', t: '{t}', cost: '{cost}', time: '{time}', max: '{max}', word: '{word}', date: '{date}' }
  const labels = Object.fromEntries(KEYS.map((k) => [k, tt(`aq.${k}`, keep)])) as AquaLabels
  return (
    <section className="mx-auto max-w-3xl px-4 py-4 sm:px-5 sm:py-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl text-ink sm:text-3xl">🐠 {t('aq.title')}</h1>
          <p className="mt-1 text-sm text-ink/60">{t('aq.subtitle')}</p>
        </div>
        <Link href={`/u/${profile.username}`} className="shrink-0 text-sm text-indigo underline-offset-2 hover:underline">
          {t('nav.profile')}
        </Link>
      </div>
      {data ? (
        <AquariumView
          initial={data as MyAquarium}
          labels={labels}
          locale={LOCALES[getLang()]}
          special={(special as MySpeciesAquarium | null) ?? null}
          decor={(decor as MyDecor | null) ?? null}
          autoFed={(auto as { fed: string | null } | null)?.fed ?? null}
          lang={getLang()}
          guide={{
            labels: { skip: t('guide.skip'), done: t('guide.done'), stepOf: tt('guide.stepOf', { n: '{n}', t: '{t}' }) },
            add: t('guide.aq2'),
            pick: tt('guide.aq3', { n: '{n}' }),
            feed: t('guide.aq4'),
          }}
        />
      ) : (
        <p className="mt-6 rounded-xl bg-white p-4 text-sm text-ink/60 ring-1 ring-sand">{t('aq.empty')}</p>
      )}
    </section>
  )
}
