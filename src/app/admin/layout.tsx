import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'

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

const NAV: { href: string; label: string; icon?: React.ReactNode; highlight?: boolean }[] = [
  { href: '/admin/view-as', label: 'View As', icon: <Eye />, highlight: true },
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/messages', label: 'Messages', icon: <Envelope /> },
  { href: '/admin/dashboard-settings', label: 'Dashboard Settings' },
  { href: '/admin/students', label: 'Students' },
  { href: '/admin/classes', label: 'Classes' },
  { href: '/admin/events', label: 'Events & Announcements', icon: <Megaphone /> },
  { href: '/admin/popups', label: 'Popup Announcements', icon: <Bubble /> },
  { href: '/admin/meetings', label: 'Meeting Rooms', icon: <Chats /> },
  { href: '/admin/fishing', label: 'Kanji Fishing' },
  { href: '/admin/aquarium', label: 'Aquarium' },
  { href: '/admin/species', label: 'Species Library' },
  { href: '/admin/species/events', label: 'Special Events' },
  { href: '/admin/referrals', label: 'Referrals' },
  { href: '/admin/jlpt-exams', label: 'JLPT Exam Dates' },
  { href: '/admin/questions', label: 'Questions' },
  { href: '/admin/settings/quiz', label: 'Quiz Settings' },
  { href: '/admin/settings/credits', label: 'Credit Settings' },
  { href: '/admin/settings/welcome', label: 'Welcome Animation' },
  { href: '/admin/growth', label: 'Growth Levels' },
  { href: '/admin/logs', label: 'Admin Log' },
]

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <p className="text-xs uppercase tracking-wide text-vermillion">Administrator</p>
      <nav className="mt-3 flex gap-2 overflow-x-auto border-b border-sand/60 pb-3 text-sm lg:flex-wrap lg:overflow-visible">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 ${
              n.highlight ? 'bg-grape/10 font-semibold text-grape hover:bg-grape/20' : 'text-ink/70 hover:bg-sand/30 hover:text-ink'
            }`}
          >
            {n.icon}
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="pt-6">{children}</div>
    </div>
  )
}
