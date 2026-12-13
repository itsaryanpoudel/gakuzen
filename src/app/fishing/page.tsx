import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { FISHING_LABEL_KEYS, canFish, type FishingLabels, type FishingSchedule, type FishingStatus } from '@/lib/fishing'
import { FishingGame } from '@/components/fishing/fishing-game'
import { BattleLobby } from '@/components/fishing/battle-lobby'
import { BATTLE_LOBBY_KEYS, type BattleLobbyLabels } from '@/lib/battle'
import type { ActiveSpeciesEvent } from '@/lib/species'

export const dynamic = 'force-dynamic'

/** Kanji Fishing (migration 0023): 10 credits a round, kanji from N5–N1, weight in kg, Top Fisherman. */
export default async function FishingPage({ searchParams }: { searchParams?: { battle?: string } }) {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_fishing'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase } = await requireStudent()
  const t = getT()
  const tt = t as unknown as (key: string, values?: Record<string, string | number>) => string
  const [{ data }, ev, sc, aq] = await Promise.all([
    supabase.rpc('fishing_status'),
    supabase.rpc('my_species_events'),
    supabase.rpc('fishing_schedule'), // 0036 open days; always open before it is run
    supabase.rpc('my_aquarium'), // only to know if the player ever added a fish (first-time guide)
  ])
  const neverAdded = !aq.error && Array.isArray((aq.data as { fish?: unknown[] } | null)?.fish) && (aq.data as { fish: unknown[] }).fish.length === 0
  const schedule = (sc.error ? null : sc.data) as FishingSchedule | null
  // special events going on now (0034; empty before the migration is run)
  const events = (ev.error ? [] : ev.data ?? []) as ActiveSpeciesEvent[]
  // placeholders like {n} stay in the text; the game fills them in
  const labels = Object.fromEntries(
    FISHING_LABEL_KEYS.map((k) => [k, tt(`fish.${k}`, { n: '{n}', kg: '{kg}', word: '{word}', reading: '{reading}', date: '{date}' })]),
  ) as FishingLabels
  const status = (data as FishingStatus | null) ?? null
  // ⚔️ Battle a friend (migration 0032)
  const battleLabels = Object.fromEntries(
    BATTLE_LOBBY_KEYS.map((k) => [k, tt(`battle.${k}`, { n: '{n}', w: '{w}', l: '{l}', d: '{d}' })]),
  ) as BattleLobbyLabels
  const pick = typeof searchParams?.battle === 'string' ? searchParams.battle.toLowerCase().slice(0, 40) : undefined
  return (
    <FishingGame
      initialStatus={status}
      labels={labels}
      locale={LOCALES[getLang()]}
      lang={getLang()}
      events={events}
      schedule={schedule}
      guide={
        neverAdded
          ? {
              labels: { skip: t('guide.skip'), done: t('guide.done'), stepOf: tt('guide.stepOf', { n: '{n}', t: '{t}' }) },
              text: t('guide.aq1'),
            }
          : null
      }
      extra={status && (!schedule || schedule.open_for_me) ? <BattleLobby labels={battleLabels} cost={status.cost ?? 10} canPlay={canFish(status.access)} pick={pick} /> : null}
    />
  )
}
