/**
 * Which admin pages a sub-admin / senior / teacher may open, by tick
 * (Admin → Roles & Permissions). Pages not listed are for the admin only.
 * The database checks the same ticks again on every action (migration 0046).
 */
export const ADMIN_AREAS: { prefix: string; perms: string[] }[] = [
  { prefix: '/admin/students', perms: ['m_students', 'm_suspend', 'm_credits'] },
  { prefix: '/admin/referrals', perms: ['m_students'] },
  { prefix: '/admin/logs', perms: ['m_logs'] },
  { prefix: '/admin/events', perms: ['m_events'] },
  { prefix: '/admin/popups', perms: ['m_events'] },
  { prefix: '/admin/push', perms: ['m_push'] },
  { prefix: '/admin/meetings', perms: ['m_meetings'] },
  { prefix: '/admin/questions', perms: ['m_questions'] },
  { prefix: '/admin/settings/quiz', perms: ['m_questions'] },
  { prefix: '/admin/jlpt-exams', perms: ['m_questions'] },
  { prefix: '/admin/fishing', perms: ['m_games'] },
  { prefix: '/admin/aquarium', perms: ['m_games'] },
  { prefix: '/admin/species', perms: ['m_games'] },
  { prefix: '/admin/messages', perms: ['m_messages'] },
  { prefix: '/admin/coupons', perms: ['m_coupons'] },
  { prefix: '/admin/settings/credits', perms: ['m_credits'] },
]

/** The ticks that open a path, or null when only the admin may open it. */
export function areaPerms(path: string): string[] | null {
  const hit = ADMIN_AREAS.filter((a) => path === a.prefix || path.startsWith(a.prefix + '/')).sort(
    (a, b) => b.prefix.length - a.prefix.length,
  )[0]
  return hit ? hit.perms : null
}

export function canOpen(path: string, perms: string[]): boolean {
  const need = areaPerms(path)
  return !!need && need.some((p) => perms.includes(p))
}

/** First admin page a staff member may open (their "admin home"). */
export function firstArea(perms: string[]): string | null {
  return ADMIN_AREAS.find((a) => a.perms.some((p) => perms.includes(p)))?.prefix ?? null
}
