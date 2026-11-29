'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Logo } from './logo'
import { setLanguageAction, signOutAction } from '@/app/actions/account'
import { LANGS, LANG_LABELS, type Lang } from '@/lib/i18n'
import { SubmitButton } from '@/components/ui/submit-button'

export interface NavLink {
  href: string
  label: string
}

function LanguageToggle({ lang }: { lang: Lang }) {
  return (
    <form action={setLanguageAction} className="flex shrink-0 items-center gap-1 whitespace-nowrap text-xs">
      {LANGS.map((l) => (
        <SubmitButton
          key={l}
          type="submit"
          name="lang"
          value={l}
          aria-pressed={lang === l}
          className={`rounded-lg px-2 py-1 ${lang === l ? 'bg-ink/10 font-medium text-ink' : 'text-ink/50 hover:text-ink'}`}
        >
          <span lang={l}>{LANG_LABELS[l]}</span>
        </SubmitButton>
      ))}
    </form>
  )
}

export function HeaderNav({
  links,
  loggedIn,
  lang,
  labels,
}: {
  links: NavLink[]
  loggedIn: boolean
  lang: Lang
  labels: { login: string; register: string; logout: string; menu: string }
}) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  useEffect(() => setOpen(false), [pathname])

  // Publish the header's height (--header-h) so bars like the JLPT
  // countdown can stick right below it while the page scrolls.
  const headerRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    const set = () => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const linkClass = (href: string) =>
    `whitespace-nowrap text-sm ${pathname === href || pathname.startsWith(href + '/') ? 'text-ink font-medium' : 'text-ink/60 hover:text-ink'}`

  return (
    <header ref={headerRef} className="sticky top-0 z-30 border-b border-sand/60 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
        <Link href={loggedIn ? '/dashboard' : '/'} className="shrink-0">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-4 xl:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass(l.href)}>
              {l.label}
            </Link>
          ))}
          <LanguageToggle lang={lang} />
          {loggedIn ? (
            <form action={signOutAction}>
              <SubmitButton type="submit" className="whitespace-nowrap text-sm text-ink/50 hover:text-ink">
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

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-10 w-10 items-center justify-center xl:hidden"
          aria-label={labels.menu}
          aria-expanded={open}
        >
          <span className="space-y-1.5">
            <span className="block h-0.5 w-5 bg-ink" />
            <span className="block h-0.5 w-5 bg-ink" />
            <span className="block h-0.5 w-5 bg-ink" />
          </span>
        </button>
      </div>

      {open && (
        <div className="space-y-1 border-t border-sand/60 px-5 py-4 xl:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={`block py-2 ${linkClass(l.href)}`}>
              {l.label}
            </Link>
          ))}
          <div className="py-2">
            <LanguageToggle lang={lang} />
          </div>
          {loggedIn ? (
            <form action={signOutAction}>
              <SubmitButton type="submit" className="block py-2 text-sm text-ink/50">
                {labels.logout}
              </SubmitButton>
            </form>
          ) : (
            <>
              <Link href="/login" className="block py-2 text-sm text-ink/70">
                {labels.login}
              </Link>
              <Link
                href="/register"
                className="mt-2 block rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-4 py-3 text-center text-sm font-medium text-paper"
              >
                {labels.register}
              </Link>
            </>
          )}
        </div>
      )}
    </header>
  )
}
