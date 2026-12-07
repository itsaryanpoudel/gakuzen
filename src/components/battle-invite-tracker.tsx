import { getSessionUser } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { BATTLE_INVITE_KEYS, type BattleInviteLabels } from '@/lib/battle'
import { BattleInviteWatcher } from './fishing/battle-invite-watcher'

/** In the root layout: the Kanji Fishing battle invite pop-up (migration 0032). Logged-in, active people only; not during View As. */
export async function BattleInviteTracker() {
  try {
    const { user, profile, viewAs } = await getSessionUser()
    if (!user || !profile || viewAs || profile.status !== 'active') return null
    const t = getT() as unknown as (key: string, values?: Record<string, string | number>) => string
    const labels = Object.fromEntries(
      BATTLE_INVITE_KEYS.map((k) => [k, t(`battle.${k}`, { n: '{n}', name: '{name}', level: '{level}' })]),
    ) as BattleInviteLabels
    return <BattleInviteWatcher labels={labels} />
  } catch {
    return null
  }
}
