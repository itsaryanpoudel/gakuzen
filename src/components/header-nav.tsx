'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Logo } from './logo'
import { setLanguageAction, signOutAction } from '@/app/actions/account'
import { exitViewAsAction } from '@/app/actions/view-as'
import { LANGS, LANG_LABELS, type Lang } from '@/lib/i18n'
import { SubmitButton } from '@/components/ui/submit-button'
import { InstallMenuLink } from '@/components/install-app'
import { NOTIFICATIONS_SEEN_EVENT, bellCount } from '@/lib/notifications'
import { notificationCountAction } from '@/app/actions/notifications'
import { NotificationsPopup, type NotificationsPopupLabels } from '@/components/notifications/notifications-popup'

export interface NavLink {
  href: string
  label: string
  /** A red number (e.g. friend requests waiting). */
  badge?: number
  /** Computers: show only this emoji (the label becomes the tooltip), to save space. */
  iconOnly?: string
}

export type MenuIcon =
  | 'home' | 'quiz' | 'notebook' | 'history' | 'events' | 'referrals' | 'profile' | 'settings' | 'rules'
  | 'ranking' | 'teacher' | 'admin' | 'about' | 'contact' | 'privacy' | 'terms' | 'login' | 'register' | 'friends'
  | 'meetings' | 'fishing' | 'aquarium' | 'notifications' | 'game' | 'ikouzen' | 'zero' | 'daily' | 'flashcards' | 'dictionary'

export interface MenuItem extends NavLink {
  icon: MenuIcon
}

// Emoji + colour for each tile in the pop-up menu.
const MENU_STYLE: Record<MenuIcon, { emoji: string; tile: string }> = {
  home: { emoji: '🏠', tile: 'from-[#4DABF7] to-[#1C7ED6]' },
  quiz: { emoji: '📝', tile: 'from-[#FFA94D] to-[#E8590C]' },
  notebook: { emoji: '📓', tile: 'from-[#38D9A9] to-[#0CA678]' },
  flashcards: { emoji: '🃏', tile: 'from-[#9775FA] to-[#6741D9]' },
  dictionary: { emoji: '📖', tile: 'from-[#FFC078] to-[#D9480F]' },
  history: { emoji: '🕘', tile: 'from-[#74C0FC] to-[#339AF0]' },
  events: { emoji: '📣', tile: 'from-[#FF8787] to-[#E03131]' },
  referrals: { emoji: '🤝', tile: 'from-[#B197FC] to-[#7048E8]' },
  profile: { emoji: '👤', tile: 'from-[#F783AC] to-[#D6336C]' },
  friends: { emoji: '👥', tile: 'from-[#66D9E8] to-[#1098AD]' },
  meetings: { emoji: '💬', tile: 'from-[#5C7CFA] to-[#364FC7]' },
  fishing: { emoji: '🎣', tile: 'from-[#22B8CF] to-[#0B7285]' },
  aquarium: { emoji: '🐠', tile: 'from-[#3BC9DB] to-[#1971C2]' },
  game: { emoji: '🗺️', tile: 'from-[#69DB7C] to-[#2B8A3E]' },
  ikouzen: { emoji: '⛅', tile: 'from-[#74C0FC] to-[#1C7ED6]' },
  zero: { emoji: '🌱', tile: 'from-[#C0EB75] to-[#5C940D]' },
  daily: { emoji: '🏯', tile: 'from-[#FFA8A8] to-[#C92A2A]' },
  notifications: { emoji: '🔔', tile: 'from-[#FFD43B] to-[#F08C00]' },
  settings: { emoji: '⚙️', tile: 'from-[#ADB5BD] to-[#495057]' },
  rules: { emoji: '📏', tile: 'from-[#FFD43B] to-[#F59F00]' },
  ranking: { emoji: '🏆', tile: 'from-[#9775FA] to-[#5F3DC4]' },
  teacher: { emoji: '🧑‍🏫', tile: 'from-[#63E6BE] to-[#099268]' },
  admin: { emoji: '🛡️', tile: 'from-[#FF922B] to-[#D9480F]' },
  about: { emoji: '🌸', tile: 'from-[#F783AC] to-[#D6336C]' },
  contact: { emoji: '✉️', tile: 'from-[#4DABF7] to-[#1C7ED6]' },
  privacy: { emoji: '🔒', tile: 'from-[#ADB5BD] to-[#495057]' },
  terms: { emoji: '📄', tile: 'from-[#FFD43B] to-[#F59F00]' },
  login: { emoji: '🔑', tile: 'from-[#38D9A9] to-[#0CA678]' },
  register: { emoji: '✨', tile: 'from-[#B197FC] to-[#7048E8]' },
}

function LanguageToggle({ lang, tight = false }: { lang: Lang; tight?: boolean }) {
  return (
    <form action={setLanguageAction} className="flex shrink-0 items-center gap-1 whitespace-nowrap text-xs">
      {LANGS.map((l) => (
        <SubmitButton
          key={l}
          type="submit"
          name="lang"
          value={l}
          aria-pressed={lang === l}
          className={`rounded-lg ${tight ? 'px-1.5' : 'px-2'} py-1 ${lang === l ? 'bg-ink/10 font-medium text-ink' : 'text-ink/50 hover:text-ink'}`}
        >
          <span lang={l}>{LANG_LABELS[l]}</span>
        </SubmitButton>
      ))}
    </form>
  )
}

export function HeaderNav({
  links,
  menu,
  loggedIn,
  lang,
  labels,
  viewAs = null,
  bell = null,
}: {
  links: NavLink[]
  menu: MenuItem[]
  loggedIn: boolean
  lang: Lang
  labels: { login: string; register: string; logout: string; menu: string; menuTitle: string; back: string; startQuiz: string; installApp: string }
  /** Admin → View As: the role being previewed, with the bar's texts. */
  viewAs?: { banner: string; readOnly: string; exit: string } | null
  /** 🔔 Notifications (logged in): new ones since they were last looked at, and the texts. */
  bell?: { count: number; label: string; newLabel: string; popup: NotificationsPopupLabels } | null
}) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  useEffect(() => setOpen(false), [pathname])

  // 🔔 popup (opened by the bell or the MENU tile); focus goes back to
  // whatever opened it when it closes.
  const [notifOpen, setNotifOpen] = useState(false)
  const notifOpener = useRef<HTMLElement | null>(null)
  useEffect(() => setNotifOpen(false), [pathname])
  const openNotifications = useCallback((opener: HTMLElement | null) => {
    notifOpener.current = opener
    setOpen(false)
    setNotifOpen(true)
  }, [])
  const closeNotifications = useCallback(() => {
    setNotifOpen(false)
    notifOpener.current?.focus()
  }, [])

  // The bell's red number: from the server on every page, cleared at once
  // when the Notifications page has marked everything as seen.
  // The header isn't reloaded when moving between pages, so the number is
  // asked for again on a new page or when the app comes back to the screen
  // (at most every 15 seconds).
  const hasBell = !!bell
  const [unread, setUnread] = useState(bell?.count ?? 0)
  const lastCheck = useRef(Date.now())
  useEffect(() => setUnread(bell?.count ?? 0), [bell?.count])
  useEffect(() => {
    const clear = () => {
      lastCheck.current = Date.now()
      setUnread(0)
    }
    window.addEventListener(NOTIFICATIONS_SEEN_EVENT, clear)
    return () => window.removeEventListener(NOTIFICATIONS_SEEN_EVENT, clear)
  }, [])
  useEffect(() => {
    if (!hasBell || pathname === '/notifications') return
    const check = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck.current < 15_000) return
      lastCheck.current = Date.now()
      notificationCountAction()
        .then((n) => {
          if (typeof n === 'number') setUnread(n)
        })
        .catch(() => {})
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [hasBell, pathname])
  const menuItems = menu.map((m) => (m.icon === 'notifications' ? { ...m, badge: unread } : m))
  // Tapping the bell opens the 🔔 popup over the page.
  const bellButton = (size: 'lg' | 'sm') =>
    bell ? (
      <button
        type="button"
        onClick={(e) => openNotifications(e.currentTarget)}
        aria-label={unread ? `${bell.label} (${bell.newLabel.replace('{n}', String(unread))})` : bell.label}
        title={bell.label}
        aria-haspopup="dialog"
        aria-expanded={notifOpen}
        className={`relative flex shrink-0 items-center justify-center rounded-xl transition active:scale-95 ${
          size === 'lg'
            ? // very small phones (under 360 px): no room — the MENU dot and tile show it instead
              'h-11 w-11 bg-white text-xl shadow-sm ring-1 ring-sand hover:bg-sand/30 max-[359px]:hidden'
            : `h-9 w-8 text-lg hover:bg-sand/40 ${notifOpen || pathname === '/notifications' ? 'bg-sand/50' : ''}`
        }`}
        data-testid={size === 'lg' ? 'bell' : 'bell-desktop'}
      >
        <span aria-hidden>🔔</span>
        {unread > 0 && (
          <span
            className="absolute -right-1.5 -top-1.5 inline-flex min-w-[1.25rem] justify-center rounded-full bg-incorrect px-1 text-[11px] font-bold leading-5 text-white ring-2 ring-white"
            data-testid={size === 'lg' ? 'bell-count' : 'bell-count-desktop'}
          >
            {bellCount(unread)}
          </span>
        )}
      </button>
    ) : null

  // Publish the header's height (--header-h) so bars like the JLPT
  // countdown can stick right below it while the page scrolls.
  const headerRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeMenu = useCallback(() => {
    setOpen(false)
    menuButtonRef.current?.focus()
  }, [])
  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    const set = () => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Red "Start quiz" button (logged in): next to MENU on phones and tablets,
  // in the link row on computers. Opens the quiz start screen (/jlpt).
  // Hidden while a quiz is running (/quiz/…); back on the results page.
  const inQuiz = pathname.startsWith('/quiz/')
  const startQuiz = (size: 'lg' | 'sm') =>
    loggedIn && !inQuiz ? (
      <Link
        href="/jlpt"
        aria-current={pathname === '/jlpt' ? 'page' : undefined}
        className={`flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-quiz font-bold text-white shadow-md shadow-quiz/30 transition hover:bg-quiz-dark active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-quiz focus-visible:ring-offset-2 ${
          size === 'lg' ? 'h-11 px-3 text-sm sm:px-4' : 'h-9 px-3 text-[13px]'
        }`}
        data-testid={size === 'lg' ? 'start-quiz-button' : 'start-quiz-desktop'}
      >
        <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3 shrink-0">
          <path d="M4 2.2v11.6c0 .5.6.8 1 .5l9-5.8a.6.6 0 0 0 0-1L5 1.7c-.4-.3-1 0-1 .5Z" fill="currentColor" />
        </svg>
        {labels.startQuiz}
      </Link>
    ) : null

  const linkClass = (href: string) =>
    `whitespace-nowrap text-[13px] ${pathname === href || pathname.startsWith(href + '/') ? 'text-ink font-medium' : 'text-ink/60 hover:text-ink'}`

  return (
    <header ref={headerRef} className="sticky top-0 z-30 border-b border-sand/60 bg-white/90 backdrop-blur">
      {viewAs && (
        <div className="bg-grape text-white" role="status" data-testid="view-as-banner">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 py-1.5">
            <p className="min-w-0 text-sm font-semibold">
              👁 {viewAs.banner} <span className="font-normal text-white/80">· {viewAs.readOnly}</span>
            </p>
            <form action={exitViewAsAction}>
              <SubmitButton
                className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-grape shadow-sm transition hover:bg-white/90 active:scale-95"
                data-testid="view-as-exit"
              >
                {viewAs.exit}
              </SubmitButton>
            </form>
          </div>
        </div>
      )}
      <div className={`mx-auto flex ${loggedIn ? 'max-w-6xl lg:px-6' : 'max-w-7xl'} items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-5`}>
        <Link href={loggedIn ? '/dashboard' : '/'} className="shrink-0" aria-label="Gakuzen">
          <Logo compact={loggedIn} />
        </Link>

        {/* Wide screens, visitors only: a row of links. Logged-in users get the
            phone layout (Start quiz, bell, MENU) on every screen size. */}
        <nav className={`hidden items-center ${links.some((l) => l.iconOnly) || bell ? 'gap-2' : 'gap-2.5'} ${loggedIn ? '' : 'xl:flex'}`} data-testid="desktop-nav">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass(l.href)} title={l.iconOnly ? l.label : undefined}>
              {l.iconOnly ? (
                <>
                  <span aria-hidden>{l.iconOnly}</span>
                  <span className="sr-only">{l.label}</span>
                </>
              ) : (
                l.label
              )}
              {!!l.badge && (
                <span className="ml-1 inline-flex min-w-[1.1rem] justify-center rounded-full bg-incorrect px-1 text-[10px] font-bold leading-4 text-white">
                  {l.badge}
                </span>
              )}
            </Link>
          ))}
          {bellButton('sm')}
          {startQuiz('sm')}
          <LanguageToggle lang={lang} tight={!!bell} />
          {loggedIn ? (
            <form action={signOutAction}>
              <SubmitButton type="submit" className="whitespace-nowrap text-[13px] text-ink/50 hover:text-ink">
                {labels.logout}
              </SubmitButton>
            </form>
          ) : (
            <>
              <Link href="/login" className="whitespace-nowrap text-sm text-ink/70 hover:text-ink">
                {labels.login}
              </Link>
              <Link
                href="/register"
                className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-4 py-2 text-sm font-medium text-paper hover:bg-indigo/90"
              >
                {labels.register}
              </Link>
            </>
          )}
        </nav>

        {/* Red Start quiz, bell, then the orange MENU button: phones and tablets,
            and every screen size once logged in. */}
        <div className={`flex items-center gap-2 ${loggedIn ? '' : 'xl:hidden'}`}>
          {startQuiz('lg')}
          {bellButton('lg')}
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setOpen(true)}
            className={`relative flex h-11 min-w-[4.75rem] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-menu px-3 text-sm font-bold uppercase ${lang === 'en' ? 'tracking-[0.12em]' : ''} text-white shadow-md shadow-menu/30 transition hover:bg-menu-dark active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-menu focus-visible:ring-offset-2 sm:min-w-[5.5rem] sm:px-4`}
            aria-expanded={open}
            aria-haspopup="dialog"
            data-testid="menu-button"
          >
            {labels.menu}
            {/* red dot: something waiting inside MENU. New notifications only count on very small
                phones, where the bell itself isn't shown (it has its own number otherwise). */}
            {menu.some((m) => m.badge && m.icon !== 'notifications') ? (
              <span
                className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-incorrect ring-2 ring-white"
                aria-hidden
                data-testid="menu-badge-dot"
              />
            ) : (
              unread > 0 && (
                <span
                  className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-incorrect ring-2 ring-white min-[360px]:hidden"
                  aria-hidden
                  data-testid="menu-badge-dot-small"
                />
              )
            )}
          </button>
        </div>
      </div>

      {open && (
        <MenuPopup
          menu={menuItems}
          pathname={pathname}
          lang={lang}
          loggedIn={loggedIn}
          labels={labels}
          onClose={closeMenu}
          onNotifications={bell ? () => openNotifications(menuButtonRef.current) : undefined}
        />
      )}
      {notifOpen && bell && <NotificationsPopup labels={bell.popup} onClose={closeNotifications} />}
    </header>
  )
}

/**
 * Pop-up menu: a grid of colourful tiles (3 per row → 3 × 3 for students,
 * 3 × 4 for teachers/admins), a Back button, language and log out.
 * Closes with Back, a tap outside, Escape, or after choosing a page.
 */
function MenuPopup({
  menu,
  pathname,
  lang,
  loggedIn,
  labels,
  onClose,
  onNotifications,
}: {
  menu: MenuItem[]
  pathname: string
  lang: Lang
  loggedIn: boolean
  labels: { logout: string; menuTitle: string; back: string; installApp: string }
  onClose: () => void
  /** The Notifications tile opens the 🔔 popup instead of a page. */
  onNotifications?: () => void
}) {
  const backRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    backRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  // Rendered at the end of <body>: the header's blur effect would otherwise
  // keep this "full-screen" layer inside the header.
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={labels.menuTitle} data-testid="menu-popup">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-ink/40 backdrop-blur-sm motion-safe:animate-fade-in"
      />
      <div className="absolute inset-x-3 top-3 max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-3xl bg-white p-4 shadow-2xl motion-safe:animate-menu-in sm:left-auto sm:w-[26rem]">
        <div className="flex items-center justify-between gap-3">
          <button
            ref={backRef}
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-xl bg-sand/40 px-3 py-2 text-sm font-semibold text-ink transition hover:bg-sand/70 active:scale-95"
            data-testid="menu-back"
          >
            <span aria-hidden>←</span> {labels.back}
          </button>
          <p className="font-heading text-lg text-ink">{labels.menuTitle}</p>
        </div>

        <ul className="mt-4 grid grid-cols-3 gap-2.5" data-testid="menu-grid">
          {menu.map((m, i) => {
            const st = MENU_STYLE[m.icon]
            const here = pathname === m.href || pathname.startsWith(m.href + '/')
            const tileClass = `flex h-full w-full flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-center transition active:scale-95 ${
              here ? 'bg-indigo/10 ring-2 ring-indigo' : 'bg-paper hover:bg-sand/40'
            }`
            const inner = (
              <>
                <span
                  className={`relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${st.tile} text-2xl shadow-md`}
                  aria-hidden
                >
                  {st.emoji}
                  {!!m.badge && (
                    <span className="absolute -right-1.5 -top-1.5 inline-flex min-w-[1.25rem] justify-center rounded-full bg-incorrect px-1 text-xs font-bold leading-5 text-white ring-2 ring-white">
                      {m.badge}
                    </span>
                  )}
                </span>
                <span className="line-clamp-2 text-xs font-semibold leading-tight text-ink">{m.label}</span>
              </>
            )
            return (
              <li key={m.href} className="motion-safe:animate-tile-in" style={{ animationDelay: `${60 + i * 30}ms` }}>
                {m.icon === 'notifications' && onNotifications ? (
                  <button type="button" onClick={onNotifications} aria-haspopup="dialog" className={tileClass} data-testid="menu-notifications">
                    {inner}
                  </button>
                ) : (
                  <Link href={m.href} onClick={onClose} aria-current={here ? 'page' : undefined} className={tileClass}>
                    {inner}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>

        <InstallMenuLink label={labels.installApp} />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-sand/60 pt-3">
          <LanguageToggle lang={lang} />
          {loggedIn && (
            <form action={signOutAction}>
              <SubmitButton type="submit" className="rounded-xl px-3 py-2 text-sm font-medium text-incorrect ring-1 ring-incorrect/30 hover:bg-incorrect/5">
                {labels.logout}
              </SubmitButton>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
