import { getSessionUser } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { getDictionary } from '@/lib/i18n'
import { HeaderNav, type NavLink } from './header-nav'

/** Site header: public links for visitors, learning links for students. */
export async function SiteHeader() {
  const lang = getLang()
  const dict = getDictionary(lang)
  let loggedIn = false
  let links: NavLink[] = [{ href: '/about', label: dict['nav.about'] }]

  try {
    const { user, profile } = await getSessionUser()
    if (user) {
      loggedIn = true
      const staff = profile?.role === 'teacher' || profile?.role === 'admin'
      links = [
        { href: '/dashboard', label: dict['nav.dashboard'] },
        { href: '/jlpt', label: dict['nav.jlpt'] },
        { href: '/notebook', label: dict['nav.notebook'] },
      ]
      // Live Activity & Leaderboard: teachers and admins only.
      if (staff) links.push({ href: '/community', label: dict['nav.community'] })
      links.push({ href: '/referrals', label: dict['nav.referrals'] })
      if (profile) links.push({ href: `/u/${profile.username}`, label: dict['nav.profile'] })
      links.push({ href: '/settings', label: dict['nav.settings'] })
      if (profile?.role === 'teacher' || profile?.role === 'admin') links.push({ href: '/teacher', label: dict['nav.teacher'] })
      if (profile?.role === 'admin') links.push({ href: '/admin', label: dict['nav.admin'] })
    }
  } catch {
    // Supabase not configured yet — show the public header.
  }

  return (
    <HeaderNav
      links={links}
      loggedIn={loggedIn}
      lang={lang}
      labels={{
        login: dict['nav.login'],
        register: dict['nav.register'],
        logout: dict['nav.logout'],
        menu: dict['nav.menu'],
      }}
    />
  )
}
