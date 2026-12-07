import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { FISHING_LABEL_KEYS, canFish, type FishingLabels, type FishingStatus } from '@/lib/fishing'
import { FishingGame } from '@/components/fishing/fishing-game'
import { BattleLobby } from '@/components/fishing/battle-lobby'
import { BATTLE_LOBBY_KEYS, type BattleLobbyLabels } from '@/lib/battle'

export const dynamic = 'force-dynamic'

/** Kanji Fishing (migration 0023): 10 credits a round, kanji from N5–N1, weight in kg, Top Fisherman. */
export default async function FishingPage({ searchParams }: { searchParams?: { battle?: string } }) {
  const { supabase } = await requireStudent()
  const t = getT()
  const tt = t as unknown as (key: string, values?: Record<string, string | number>) => string
  const { data } = await supabase.rpc('fishing_status')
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
      extra={status ? <BattleLobby labels={battleLabels} cost={status.cost ?? 10} canPlay={canFish(status.access)} pick={pick} /> : null}
    />
  )
}
