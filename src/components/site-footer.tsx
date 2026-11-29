import Link from 'next/link'
import { SITE_NAME, SITE_NAME_JA } from '@/lib/constants'
import { getT } from '@/lib/i18n-server'

/** Bright footer: brand gradient, white text and highlighted link buttons. */
export function SiteFooter() {
  const t = getT()
  const links = [
    { href: '/about', label: t('footer.about'), icon: '🌸' },
    { href: '/contact', label: t('footer.contact'), icon: '✉️' },
    { href: '/privacy', label: t('footer.privacy'), icon: '🔒' },
    { href: '/terms', label: t('footer.terms'), icon: '📄' },
  ]
  return (
    <footer className="relative overflow-hidden bg-gradient-to-br from-indigo via-grape to-coral text-white" data-testid="site-footer">
      {/* soft glowing circles for some depth */}
      <span className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-sky/40 blur-3xl" aria-hidden />
      <span className="pointer-events-none absolute -bottom-20 right-0 h-56 w-56 rounded-full bg-sun/40 blur-3xl" aria-hidden />

      <div className="relative mx-auto max-w-5xl px-5 py-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-heading text-2xl">
              {SITE_NAME} <span className="text-white/80">{SITE_NAME_JA}</span>
            </p>
            <p className="mt-2 max-w-xs text-sm text-white/90">{t('footer.tagline')}</p>
          </div>

          <nav className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-white hover:text-indigo active:scale-[0.97]"
              >
                <span aria-hidden="true">{l.icon}</span>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>

        <p className="mt-8 border-t border-white/25 pt-6 text-xs text-white/85">
          © {new Date().getFullYear()} {SITE_NAME}. {t('footer.rights')}
        </p>
      </div>
    </footer>
  )
}
