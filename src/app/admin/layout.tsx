import { requireAdmin, myManagePerms } from '@/lib/auth'
import { canOpen } from '@/lib/admin-areas'
import { getT } from '@/lib/i18n-server'
import { AdminNav, type AdminNavGroup } from '@/components/admin/admin-nav'

export const dynamic = 'force-dynamic'

function Megaphone() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  )
}

function Eye() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function Bubble() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="13" rx="3" />
      <path d="M8 21l3-4" />
      <path d="M8 9h8M8 12.5h5" />
    </svg>
  )
}

function Chats() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
      <path d="M17 9h3a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1v3l-4-3h-3" />
    </svg>
  )
}

function Envelope() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  )
}

function groups(t: ReturnType<typeof getT>): AdminNavGroup[] {
  return [
  {
    title: '🏠 Overview',
    links: [
      { href: '/admin', label: 'Dashboard' },
      { href: '/admin/view-as', label: 'View As', icon: <Eye />, highlight: true },
      { href: '/admin/messages', label: 'Messages', icon: <Envelope /> },
      { href: '/admin/logs', label: 'Admin Log' },
    ],
  },
  {
    title: '👥 People',
    links: [
      { href: '/admin/students', label: 'Students' },
      { href: '/admin/classes', label: 'Classes' },
      { href: '/admin/referrals', label: 'Referrals' },
    ],
  },
  {
    title: '📢 Communication',
    links: [
      { href: '/admin/events', label: 'Events & Announcements', icon: <Megaphone /> },
      { href: '/admin/popups', label: 'Popup Announcements', icon: <Bubble /> },
      { href: '/admin/push', label: t('anav.push') },
      { href: '/admin/meetings', label: 'Meeting Rooms', icon: <Chats /> },
    ],
  },
  {
    title: '📚 Learning',
    links: [
      { href: '/admin/questions', label: 'Questions' },
      { href: '/admin/settings/quiz', label: 'Quiz Settings' },
      { href: '/admin/jlpt-exams', label: 'JLPT Exam Dates' },
      { href: '/admin/zero', label: t('anav.zero') },
      { href: '/admin/daily', label: t('anav.daily') },
    ],
  },
  {
    title: t('anav.group'),
    links: [
      { href: '/admin/fishing', label: t('anav.fishing') },
      { href: '/admin/aquarium', label: t('anav.aquarium') },
      { href: '/admin/species', label: t('anav.species') },
      { href: '/admin/species/events', label: t('anav.events') },
    ],
  },
  {
    title: '⚙️ Site Settings',
    links: [
      { href: '/admin/settings/credits', label: 'Credit Settings' },
      { href: '/admin/coupons', label: t('anav.coupons') },
      { href: '/admin/ikouzen', label: t('anav.ikouzen') },
      { href: '/admin/growth', label: 'Growth Levels' },
      { href: '/admin/settings/welcome', label: 'Welcome Animation' },
      { href: '/admin/dashboard-settings', label: 'Dashboard Settings' },
      { href: '/admin/permissions', label: t('anav.permissions') },
    ],
  },
  ]
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  // Sub-admins / seniors / teachers: only the pages ticked for their role
  const perms = await myManagePerms()
  const nav = groups(getT())
    .map((g) => ({ ...g, links: perms ? g.links.filter((l) => canOpen(l.href, perms)) : g.links }))
    .filter((g) => g.links.length > 0)
  return (
    <div className="mx-auto max-w-7xl px-5 py-8">
      <p className="text-xs uppercase tracking-wide text-vermillion">Administrator</p>
      <div className="mt-3 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:border-r lg:border-sand/60 lg:pr-4">
          <AdminNav groups={nav} />
        </aside>
        <div className="min-w-0 pt-6 lg:pt-0">{children}</div>
      </div>
    </div>
  )
}
