import { getSessionUser, myManagePerms } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { getDictionary } from '@/lib/i18n'
import { HeaderNav, type MenuItem, type NavLink } from './header-nav'
import type { NotificationsPopupLabels } from './notifications/notifications-popup'

/** Site header: public links for visitors, learning links for students. */
export async function SiteHeader() {
  const lang = getLang()
  const dict = getDictionary(lang)
  let loggedIn = false
  let viewAs: { banner: string; readOnly: string; exit: string } | null = null
  let bell: { count: number; label: string; newLabel: string; popup: NotificationsPopupLabels } | null = null
  let links: NavLink[] = [
    { href: '/dictionary', label: dict['nav.dictionary'] },
    { href: '/about', label: dict['nav.about'] },
  ]
  // Pop-up menu (☰ on phones/tablets): a grid of tiles, 3 per row.
  let menu: MenuItem[] = [
    { href: '/dictionary', label: dict['nav.dictionary'], icon: 'dictionary' },
    { href: '/about', label: dict['nav.about'], icon: 'about' },
    { href: '/contact', label: dict['footer.contact'], icon: 'contact' },
    { href: '/privacy', label: dict['footer.privacy'], icon: 'privacy' },
    { href: '/terms', label: dict['footer.terms'], icon: 'terms' },
    { href: '/login', label: dict['nav.login'], icon: 'login' },
    { href: '/register', label: dict['nav.register'], icon: 'register' },
  ]

  try {
    const { supabase, user, profile, viewAs: preview } = await getSessionUser()
    if (preview) {
      viewAs = {
        banner: dict['viewAs.banner'].replace('{role}', preview.name),
        readOnly: dict['viewAs.readOnly'],
        exit: dict['viewAs.exit'],
      }
    }
    if (user) {
      loggedIn = true
      const staff = profile?.role === 'teacher' || profile?.role === 'admin'
      // The three red numbers are independent, so ask for them at the same
      // time (one database round trip instead of three). Each one is 0 when
      // its migration has not been run yet.
      const count = async <T,>(name: string, read: (data: unknown) => T, empty: T): Promise<T> => {
        try {
          const { data } = await supabase.rpc(name)
          return read(data)
        } catch {
          return empty
        }
      }
      const [managePerms, requests, meetings, unread] = await Promise.all([
        // Admin link: the admin, or anyone with an admin area ticked (migration 0046)
        myManagePerms(),
        // Friend requests waiting for me (migration 0019): red number on Friends
        count('friend_request_count', (d) => (typeof d === 'number' ? d : 0), 0),
        // Meeting rooms I am in (migration 0020): the tile and link only show
        // when there is at least one open room; red number = rooms with new messages
        count(
          'my_meeting_counts',
          (d) => {
            const m = d as { rooms?: unknown; unread?: unknown } | null
            return m && typeof m === 'object' ? { rooms: Number(m.rooms) || 0, unread: Number(m.unread) || 0 } : { rooms: 0, unread: 0 }
          },
          { rooms: 0, unread: 0 },
        ),
        // 🔔 Notifications (migration 0026): new ones since the page was last opened
        count('my_notification_count', (d) => (typeof d === 'number' ? d : 0), 0),
      ])
      const adminLink = managePerms === null || managePerms.length > 0
      bell = {
        count: unread,
        label: dict['nav.notifications'],
        newLabel: dict['notif.bellNew'],
        popup: {
          title: dict['notif.title'],
          close: dict['popup.close'],
          seeAll: dict['notif.seeAll'],
          empty: dict['notif.empty'],
          new: dict['notif.new'],
          error: dict['err.generic'],
        },
      }
      links = [
        { href: '/dashboard', label: dict['nav.dashboard'] },
        // (no "JLPT" link here: the red Start quiz button opens /jlpt)
        { href: '/notebook', label: dict['nav.notebook'] },
        { href: '/flashcards', label: dict['nav.flashcards'] },
        { href: '/dictionary', label: dict['nav.dictionary'], iconOnly: '📖' },
      ]
      // Leaderboard & Live Activity: teachers and admins only.
      if (staff) links.push({ href: '/community', label: dict['nav.community'] })
      links.push({ href: '/referrals', label: dict['nav.referrals'] })
      links.push({ href: '/friends', label: dict['nav.friends'], badge: requests })
      if (meetings.rooms > 0) links.push({ href: '/meetings', label: dict['nav.meetings'], badge: meetings.unread, iconOnly: '💬' })
      if (profile) links.push({ href: `/u/${profile.username}`, label: dict['nav.profile'] })
      links.push({ href: '/settings', label: dict['nav.settings'] })
      if (profile?.role === 'teacher' || profile?.role === 'admin') links.push({ href: '/teacher', label: dict['nav.teacher'] })
      if (adminLink) links.push({ href: '/admin', label: dict['nav.admin'] })

      // Students: 19 tiles; teachers 21 and admins 22 (3 per row); +1 "Meetings" while in a meeting room.
      menu = [
        { href: '/dashboard', label: dict['nav.dashboard'], icon: 'home' },
        { href: '/notifications', label: dict['nav.notifications'], icon: 'notifications', badge: unread },
        { href: '/jlpt', label: dict['nav.jlpt'], icon: 'quiz' },
        { href: '/zero', label: dict['nav.zero'], icon: 'zero' },
        { href: '/daily', label: dict['nav.daily'], icon: 'daily' },
        { href: '/fishing', label: dict['nav.fishing'], icon: 'fishing' },
        { href: '/aquarium', label: dict['nav.aquarium'], icon: 'aquarium' },
        { href: '/game', label: dict['nav.game'], icon: 'game' },
        { href: '/ikouzen', label: dict['nav.ikouzen'], icon: 'ikouzen' },
        { href: '/notebook', label: dict['nav.notebook'], icon: 'notebook' },
        { href: '/flashcards', label: dict['nav.flashcards'], icon: 'flashcards' },
        { href: '/dictionary', label: dict['nav.dictionary'], icon: 'dictionary' },
        { href: '/history', label: dict['nav.history'], icon: 'history' },
        { href: '/events', label: dict['nav.events'], icon: 'events' },
        { href: '/referrals', label: dict['nav.referrals'], icon: 'referrals' },
        ...(profile ? [{ href: `/u/${profile.username}`, label: dict['nav.profile'], icon: 'profile' as const }] : []),
        { href: '/friends', label: dict['nav.friends'], icon: 'friends', badge: requests },
        ...(meetings.rooms > 0
          ? [{ href: '/meetings', label: dict['nav.meetings'], icon: 'meetings' as const, badge: meetings.unread }]
          : []),
        { href: '/settings', label: dict['nav.settings'], icon: 'settings' },
        { href: '/rules', label: dict['nav.rules'], icon: 'rules' },
        ...(staff
          ? [
              { href: '/community', label: dict['nav.community'], icon: 'ranking' as const },
              { href: '/teacher', label: dict['nav.teacher'], icon: 'teacher' as const },
            ]
          : []),
        ...(adminLink ? [{ href: '/admin', label: dict['nav.admin'], icon: 'admin' as const }] : []),
      ]
    }
  } catch {
    // Supabase not configured yet — show the public header.
  }

  return (
    <HeaderNav
      links={links}
      menu={menu}
      loggedIn={loggedIn}
      lang={lang}
      viewAs={viewAs}
      bell={bell}
      labels={{
        login: dict['nav.login'],
        register: dict['nav.register'],
        logout: dict['nav.logout'],
        menu: dict['nav.menu'],
        menuTitle: dict['nav.menuTitle'],
        back: dict['nav.back'],
        startQuiz: dict['nav.startQuiz'],
        installApp: dict['app.menu'],
      }}
    />
  )
}
