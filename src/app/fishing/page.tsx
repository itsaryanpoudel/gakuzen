import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { FISHING_LABEL_KEYS, type FishingLabels, type FishingStatus } from '@/lib/fishing'
import { FishingGame } from '@/components/fishing/fishing-game'

export const dynamic = 'force-dynamic'

/** Kanji Fishing (migration 0023): 10 credits a round, kanji from N5–N1, weight in kg, Top Fisherman. */
export default async function FishingPage() {
  const { supabase } = await requireStudent()
  const t = getT()
  const tt = t as unknown as (key: string, values?: Record<string, string | number>) => string
  const { data } = await supabase.rpc('fishing_status')
  // placeholders like {n} stay in the text; the game fills them in
  const labels = Object.fromEntries(
    FISHING_LABEL_KEYS.map((k) => [k, tt(`fish.${k}`, { n: '{n}', kg: '{kg}', word: '{word}', reading: '{reading}', date: '{date}' })]),
  ) as FishingLabels
  return <FishingGame initialStatus={(data as FishingStatus | null) ?? null} labels={labels} locale={LOCALES[getLang()]} />
}
