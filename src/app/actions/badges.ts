'use server'

import { getSessionUser } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import type { DictKey } from '@/lib/i18n'
import { badgeExtrasFrom, badgeStatsFrom, badgeTextKeys, computeBadges } from '@/lib/badges'
import { EMPTY_EXTRAS, type Activity, type ProfileExtras } from '@/lib/profile-extras'

/** A badge for the "You won a badge!" pop-up, with its texts translated. */
export interface WonBadge {
  id: string
  emoji: string
  tone: string
  level?: string
  title: string
  meaning: string
}

/**
 * "You won a badge!": works out the student's badges (the same way as My
 * Page) and asks the database which of them are new for this account
 * (migration 0014). Each badge is returned once only — on any device.
 * Nothing during View As, or before the migration has been run.
 */
export async function checkNewBadgesAction(): Promise<{ badges: WonBadge[]; href: string } | null> {
  const { supabase, user, profile, viewAs } = await getSessionUser()
  if (!user || !profile || viewAs) return null
  const username = profile.username
  const [{ data: p }, { data: activity }, { data: extras }, { data: more }] = await Promise.all([
    supabase.rpc('get_public_profile', { p_username: username }),
    supabase.rpc('get_profile_activity', { p_username: username }),
    supabase.rpc('get_profile_extras', { p_username: username }),
    supabase.rpc('get_badge_extras', { p_username: username }), // migration 0031; zeros without it
  ])
  if (!p) return null
  const badges = computeBadges(
    badgeStatsFrom(p, (activity as Activity | null)?.best_streak ?? 0, (extras ?? EMPTY_EXTRAS) as ProfileExtras, badgeExtrasFrom(more)),
  )
  const { data: fresh, error } = await supabase.rpc('claim_badges', { p_ids: badges.filter((b) => b.earned).map((b) => b.id) })
  if (error || !Array.isArray(fresh) || fresh.length === 0) return null

  const t = getT()
  const won = badges
    .filter((b) => (fresh as string[]).includes(b.id))
    .map((b) => {
      const keys = badgeTextKeys(b)
      return {
        id: b.id,
        emoji: b.emoji,
        tone: b.tone,
        level: b.level,
        title: t(keys.title as DictKey, keys.values),
        meaning: t(keys.meaning as DictKey, keys.values),
      }
    })
  return won.length ? { badges: won, href: `/u/${encodeURIComponent(username)}#badges` } : null
}
