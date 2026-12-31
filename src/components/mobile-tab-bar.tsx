'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

const ICONS: Record<string, JSX.Element> = {
  home: <path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  quiz: <path d="M5 4h11l3 3v13H5zM8 10h8M8 14h8M8 18h5" />,
  book: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM8 7h7" />,
  trophy: <path d="M7 4h10v4a5 5 0 0 1-10 0zM5 5H3v2a3 3 0 0 0 4 3M19 5h2v2a3 3 0 0 1-4 3M12 13v4M8 21h8" />,
  me: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />,
  invite: <path d="M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21a7 7 0 0 1 12.5-4.3M19 14v6M16 17h6" />,
  // two friends + a magnifier (search, add, see friends)
  friends: <path d="M8.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20a6.5 6.5 0 0 1 11-4.7M15.5 9.5a2.8 2.8 0 1 0 0-5.6M17.5 20.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.7 19.7 22 22" />,
}

// Each tab has its own colour: Home blue, Quiz/Friends orange, Notebook green,
// Ranking/Invite purple, Me pink.
const TONE: Record<string, { idle: string; bubble: string; label: string; dot: string }> = {
  home: { idle: 'text-[#1C7ED6]/70', bubble: 'from-[#4DABF7] to-[#1C7ED6]', label: 'text-[#1C7ED6]', dot: 'bg-[#1C7ED6]' },
  quiz: { idle: 'text-[#E8590C]/70', bubble: 'from-[#FFA94D] to-[#E8590C]', label: 'text-[#E8590C]', dot: 'bg-[#E8590C]' },
  friends: { idle: 'text-[#E8590C]/70', bubble: 'from-[#FFA94D] to-[#E8590C]', label: 'text-[#E8590C]', dot: 'bg-[#E8590C]' },
  book: { idle: 'text-[#0CA678]/70', bubble: 'from-[#38D9A9] to-[#0CA678]', label: 'text-[#0CA678]', dot: 'bg-[#0CA678]' },
  trophy: { idle: 'text-[#7048E8]/70', bubble: 'from-[#B197FC] to-[#7048E8]', label: 'text-[#7048E8]', dot: 'bg-[#7048E8]' },
  invite: { idle: 'text-[#7048E8]/70', bubble: 'from-[#B197FC] to-[#7048E8]', label: 'text-[#7048E8]', dot: 'bg-[#7048E8]' },
  me: { idle: 'text-[#D6336C]/70', bubble: 'from-[#F783AC] to-[#D6336C]', label: 'text-[#D6336C]', dot: 'bg-[#D6336C]' },
}

export interface Tab {
  href: string
  label: string
  icon: keyof typeof ICONS
  /** Other paths that should highlight this tab. */
  match?: string[]
  /** Red number on the icon (e.g. friend requests waiting). */
  badge?: number
}

/**
 * App-style tab bar at the bottom of the screen on phones and tablets.
 * The active tab's icon bounces into a coloured bubble; a tapped tab lights
 * up straight away, before the next page has finished loading.
 */
export function MobileTabBar({ tabs }: { tabs: Tab[] }) {
  const path = usePathname()
  const [tapped, setTapped] = useState<string | null>(null)
  useEffect(() => setTapped(null), [path])

  // Hidden during a quiz (more room for the question, no accidental taps) and
  // inside a meeting room chat (the message box sits at the bottom instead).
  if (path.startsWith('/quiz/') || /^\/meetings\/[^/]+/.test(path)) return null
  return (
    <>
      {/* Spacer so the page's last content isn't hidden behind the bar. */}
      <div className="h-20" aria-hidden />
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-sand/70 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(24,33,47,0.06)] backdrop-blur"
        aria-label="Main"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((t) => {
            const onPath = [t.href, ...(t.match ?? [])].some((p) => path === p || path.startsWith(p + '/'))
            const active = tapped ? tapped === t.href : onPath
            const tone = TONE[t.icon] ?? TONE.home
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={onPath ? 'page' : undefined}
                  onClick={() => setTapped(t.href)}
                  className="flex flex-col items-center gap-0.5 pb-1.5 pt-2 text-[11px] transition-transform active:scale-90"
                  data-testid={`tab-${t.icon}`}
                >
                  <span
                    className={`relative flex h-9 w-12 items-center justify-center rounded-2xl transition-colors duration-200 ${
                      active ? `bg-gradient-to-br ${tone.bubble} text-white shadow-md motion-safe:animate-bounce-in` : tone.idle
                    }`}
                    data-active={active || undefined}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className={`h-5 w-5 ${active ? 'scale-110' : ''} transition-transform`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={active ? 2.2 : 1.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      {ICONS[t.icon]}
                    </svg>
                    {t.badge ? (
                      <span
                        className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-quiz px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white"
                        data-testid={`tab-${t.icon}-badge`}
                      >
                        {t.badge > 9 ? '9+' : t.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className={`max-w-full truncate px-1 ${active ? `font-bold ${tone.label}` : 'text-ink/60'}`}>{t.label}</span>
                  <span className={`h-1 w-1 rounded-full ${active ? tone.dot : 'bg-transparent'}`} aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
