import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'

export const dynamic = 'force-dynamic'

const NAV = [
  { href: '/admin', label: 'Overview & Reports' },
  { href: '/admin/students', label: 'Students' },
  { href: '/admin/classes', label: 'Classes' },
  { href: '/admin/questions', label: 'Questions' },
  { href: '/admin/settings/quiz', label: 'Quiz Settings' },
  { href: '/admin/settings/credits', label: 'Credit Settings' },
  { href: '/admin/growth', label: 'Growth Levels' },
  { href: '/admin/logs', label: 'Admin Log' },
]

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <p className="text-xs uppercase tracking-wide text-vermillion">Administrator</p>
      <nav className="mt-3 flex gap-2 overflow-x-auto border-b border-sand/60 pb-3 text-sm">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="shrink-0 rounded-sm px-3 py-1.5 text-ink/70 hover:bg-sand/30 hover:text-ink">
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="pt-6">{children}</div>
    </div>
  )
}
