import { getSessionUser } from '@/lib/auth'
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
    return (
      <MobileTabBar
        tabs={[
          { href: '/dashboard', label: d['tab.home'], icon: 'home' },
          { href: '/jlpt', label: d['tab.quiz'], icon: 'quiz', match: ['/quiz', '/history', '/rules'] },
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
