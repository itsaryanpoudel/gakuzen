import { requireStudent } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { isFishingLevel, type FishingLevel, type FishingOverview } from '@/lib/fishing'
import { FishingGame, type FishingLabels } from '@/components/fishing/fishing-game'

export const dynamic = 'force-dynamic'

/** Kanji Fishing (migration 0022): a 60-second 3D game, N5 and N4. */
export default async function FishingPage({ searchParams }: { searchParams: { level?: string } }) {
  const { supabase } = await requireStudent()
  const t = getT()
  const tt = t as unknown as (key: string, values?: Record<string, string | number>) => string
  const level: FishingLevel = isFishingLevel(searchParams.level) ? searchParams.level : 'N5'
  const { data } = await supabase.rpc('fishing_overview', { p_level: level })
  const keys = [
    'title', 'intro', 'how1', 'how2', 'how3', 'level', 'start', 'starting', 'best', 'thisWeek', 'creditsToday', 'top',
    'topEmpty', 'you', 'tapReading', 'combo', 'gotAway', 'go', 'timeUp', 'caught', 'missed', 'wrong', 'bestCombo',
    'credits', 'creditsLeft', 'capped', 'newBest', 'rank', 'again', 'back', 'saving', 'quit', 'quitConfirm', 'sound',
    'points', 'noWebgl',
  ] as const
  // placeholders like {n} stay in the text; the game fills them in
  const labels = Object.fromEntries(
    keys.map((k) => [k, tt(`fish.${k}`, { n: '{n}', max: '{max}', word: '{word}', reading: '{reading}' })]),
  ) as FishingLabels
  return <FishingGame initialLevel={level} initialOverview={(data as FishingOverview | null) ?? null} labels={labels} />
}
