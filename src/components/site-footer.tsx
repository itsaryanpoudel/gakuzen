import Link from 'next/link'
import { SITE_NAME, STUDIO_NAME } from '@/lib/constants'
import { Logo } from './logo'
import { getT } from '@/lib/i18n-server'

export function SiteFooter() {
  const t = getT()
  return (
    <footer className="border-t border-sand/60 bg-paper">
      <div className="mx-auto max-w-5xl px-5 py-10 lg:max-w-6xl lg:px-6 text-sm text-ink/60">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Logo size="sm" />
            <p className="mt-2 max-w-xs">{t('footer.tagline')}</p>
          </div>

          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/about" className="hover:text-ink">{t('footer.about')}</Link>
            <Link href="/contact" className="hover:text-ink">{t('footer.contact')}</Link>
            <Link href="/privacy" className="hover:text-ink">{t('footer.privacy')}</Link>
            <Link href="/terms" className="hover:text-ink">{t('footer.terms')}</Link>
            <Link href="/app" className="font-semibold text-indigo hover:text-ink" data-testid="footer-app">📲 {t('footer.app')}</Link>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-1 border-t border-sand/60 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {SITE_NAME}. {t('footer.rights')}
          </p>
          <p className="font-semibold text-ink/70" data-testid="footer-studio">
            {t('footer.studio', { studio: STUDIO_NAME })}
          </p>
        </div>
      </div>
    </footer>
  )
}
