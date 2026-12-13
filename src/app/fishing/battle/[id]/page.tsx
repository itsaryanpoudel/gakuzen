import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { friendlyError } from '@/lib/errors'
import { BATTLE_LABEL_KEYS, type BattleLabels, type BattleState } from '@/lib/battle'
import { BattleGame } from '@/components/fishing/battle-game'

export const dynamic = 'force-dynamic'

/** Kanji Fishing battle (migration 0032): waiting room, the shared pond, results. */
export default async function BattlePage({ params }: { params: { id: string } }) {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_fishing'); if (lock) return <FeatureLock reason={lock.reason} /> }
  { const lock = await featureLock('use_battle'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase, profile } = await requireStudent()
  const t = getT()
  const tt = t as unknown as (key: string, values?: Record<string, string | number>) => string
  const id = /^[0-9a-f-]{36}$/i.test(params.id) ? params.id : '00000000-0000-0000-0000-000000000000'
  const { data, error } = await supabase.rpc('battle_state', { p_battle: id })
  if (error || !data) {
    return (
      <section className="mx-auto max-w-md px-4 py-16 text-center" data-testid="battle-missing">
        <p className="text-ink/70">{friendlyError(error ?? { message: 'battle_not_found' })}</p>
        <Link href="/fishing" className="mt-4 inline-block font-semibold text-indigo hover:underline">
          {t('battle.back')}
        </Link>
      </section>
    )
  }
  // placeholders like {name} stay in the text; the game fills them in
  const keep = { n: '{n}', name: '{name}', word: '{word}', kg: '{kg}' }
  const labels = Object.fromEntries(BATTLE_LABEL_KEYS.map((k) => [k, tt(`battle.${k}`, keep)])) as BattleLabels
  return <BattleGame key={id} initial={data as BattleState} me={profile.username} labels={labels} lang={getLang()} />
}
