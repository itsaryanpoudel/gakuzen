import Link from 'next/link'
import { SITE_NAME, SITE_NAME_JA } from '@/lib/constants'

export function SiteFooter() {
  return (
    <footer className="border-t border-sand/60 bg-paper">
      <div className="mx-auto max-w-5xl px-5 py-10 text-sm text-ink/60">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-heading text-base text-ink">
              {SITE_NAME} <span className="text-ink/50">{SITE_NAME_JA}</span>
            </p>
            <p className="mt-2 max-w-xs">
              A learning platform for Japanese language and life in Japan.
            </p>
          </div>

          <nav className="flex gap-6">
            <Link href="/about" className="hover:text-ink">
              About
            </Link>
            <Link href="/contact" className="hover:text-ink">
              Contact
            </Link>
            <Link href="/privacy" className="hover:text-ink">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-ink">
              Terms
            </Link>
          </nav>
        </div>

        <p className="mt-8 border-t border-sand/60 pt-6">
          © {new Date().getFullYear()} {SITE_NAME}. All rights reserved.
        </p>
      </div>
    </footer>
  )
}
