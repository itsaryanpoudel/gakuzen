'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export interface AdminNavGroup {
  title: string
  links: { href: string; label: string; icon?: React.ReactNode; highlight?: boolean }[]
}

/**
 * Admin menu, grouped. Computers: a sidebar on the left, always open.
 * iPad / phone: one "☰ Admin menu" button (with the page you are on) that
 * opens the same list; it closes when you pick a page.
 */
export function AdminNav({ groups }: { groups: AdminNavGroup[] }) {
  const path = usePathname() ?? ''
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [path])

  // the most specific link that matches (so /admin/species/events is not also "Species Library")
  const all = groups.flatMap((g) => g.links)
  const active = all
    .filter((l) => path === l.href || path.startsWith(l.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href

  return (
    <nav className="text-sm" aria-label="Admin" data-testid="admin-nav">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-2.5 font-semibold text-ink shadow-sm ring-1 ring-sand lg:hidden"
        data-testid="admin-nav-toggle"
      >
        <span>☰ Admin menu</span>
        <span className="truncate pl-3 text-ink/60">{all.find((l) => l.href === active)?.label ?? ''} {open ? '▲' : '▼'}</span>
      </button>
      <div className={`${open ? 'mt-2 block' : 'hidden'} space-y-4 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand lg:mt-0 lg:block lg:bg-transparent lg:p-0 lg:shadow-none lg:ring-0`}>
        {groups.map((g) => (
          <div key={g.title} data-testid="admin-nav-group">
            <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-ink/45">{g.title}</p>
            <ul className="space-y-0.5">
              {g.links.map((n) => {
                const on = n.href === active
                return (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      aria-current={on ? 'page' : undefined}
                      className={`flex items-center gap-2 rounded-lg px-3 py-1.5 transition ${
                        on
                          ? 'bg-indigo font-semibold text-white'
                          : n.highlight
                            ? 'bg-grape/10 font-semibold text-grape hover:bg-grape/20'
                            : 'text-ink/75 hover:bg-sand/40 hover:text-ink'
                      }`}
                    >
                      {n.icon}
                      {n.label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  )
}
