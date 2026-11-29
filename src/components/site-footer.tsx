import Link from 'next/link'
import { SITE_NAME, SITE_NAME_JA } from '@/lib/constants'
import { getT } from '@/lib/i18n-server'

export function SiteFooter() {
  const t = getT()
  return (
    <footer className="border-t border-sand/60 bg-paper">
      <div className="mx-auto max-w-5xl px-5 py-10 text-sm text-ink/60">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-heading text-base text-ink">
              {SITE_NAME} <span className="text-ink/50">{SITE_NAME_JA}</span>
            </p>
            <p className="mt-2 max-w-xs">{t('footer.tagline')}</p>
          </div>

          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/about" className="hover:text-ink">{t('footer.about')}</Link>
            <Link href="/contact" className="hover:text-ink">{t('footer.contact')}</Link>
            <Link href="/privacy" className="hover:text-ink">{t('footer.privacy')}</Link>
            <Link href="/terms" className="hover:text-ink">{t('footer.terms')}</Link>
          </nav>
        </div>

        <p className="mt-8 border-t border-sand/60 pt-6">
          © {new Date().getFullYear()} {SITE_NAME}. {t('footer.rights')}
        </p>
      </div>
    </footer>
  )
}
