import { getSessionUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { getLang } from '@/lib/i18n-server'
import { getDictionary } from '@/lib/i18n'
import { MobileTabBar } from './mobile-tab-bar'

/** Bottom tab bar for logged-in users, on every screen size (renders nothing otherwise). */
export async function SiteTabBar() {
  try {
    const { user, profile } = await getSessionUser()
    if (!user || !profile || profile.status !== 'active') return null
    const d = getDictionary(getLang())
    const staff = profile.role === 'teacher' || profile.role === 'admin'
    // Friend requests waiting for me (migration 0019): red number on the Friends tab
    let requests = 0
    try {
      const { data } = await createClient().rpc('friend_request_count')
      requests = typeof data === 'number' ? data : 0
    } catch {
      requests = 0
    }
    return (
      <MobileTabBar
        tabs={[
          { href: '/dashboard', label: d['tab.home'], icon: 'home' },
          // Friends (owner, 2026-12-31): search, add and see friends. Replaced the Quiz tab —
          // quizzes stay one tap away (red "Start quiz" in the header, "Start a quiz" on Home).
          { href: '/friends', label: d['tab.friends'], icon: 'friends', badge: requests },
          { href: '/notebook', label: d['tab.notebook'], icon: 'book' },
          // Students: Invite (referrals). Teachers/admins: Ranking (Live Activity).
          staff
            ? { href: '/community', label: d['tab.ranking'], icon: 'trophy' }
            : { href: '/referrals', label: d['tab.referrals'], icon: 'invite' },
          { href: `/u/${profile.username}`, label: d['tab.me'], icon: 'me', match: ['/settings'] },
        ]}
      />
    )
  } catch {
    return null
  }
}
