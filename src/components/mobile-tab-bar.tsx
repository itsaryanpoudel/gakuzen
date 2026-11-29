'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ICONS: Record<string, JSX.Element> = {
  home: <path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  quiz: <path d="M5 4h11l3 3v13H5zM8 10h8M8 14h8M8 18h5" />,
  book: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM8 7h7" />,
  trophy: <path d="M7 4h10v4a5 5 0 0 1-10 0zM5 5H3v2a3 3 0 0 0 4 3M19 5h2v2a3 3 0 0 1-4 3M12 13v4M8 21h8" />,
  me: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />,
  invite: <path d="M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21a7 7 0 0 1 12.5-4.3M19 14v6M16 17h6" />,
}

export interface Tab {
  href: string
  label: string
  icon: keyof typeof ICONS
  /** Other paths that should highlight this tab. */
  match?: string[]
}

/** App-style tab bar at the bottom of the screen on phones and tablets. */
export function MobileTabBar({ tabs }: { tabs: Tab[] }) {
  const path = usePathname()
  // Hidden during a quiz: more room for the question, no accidental taps.
  if (path.startsWith('/quiz/')) return null
  return (
    <>
      {/* Spacer so the page's last content isn't hidden behind the bar. */}
      <div className="h-20 xl:hidden" aria-hidden />
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur xl:hidden"
        aria-label="Main"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((t) => {
            const active = [t.href, ...(t.match ?? [])].some((p) => path === p || path.startsWith(p + '/'))
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={active ? 'page' : undefined}
                  className="flex flex-col items-center gap-0.5 py-2 text-[11px] transition-transform active:scale-90"
                >
                  <span
                    className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
                      active ? 'bg-indigo text-white' : 'text-ink/50'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      {ICONS[t.icon]}
                    </svg>
                  </span>
                  <span className={`max-w-full truncate px-1 ${active ? 'font-semibold text-indigo' : 'text-ink/60'}`}>{t.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
