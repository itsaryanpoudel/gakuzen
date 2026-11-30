import type { Metadata } from 'next'
import { Noto_Sans, Zen_Old_Mincho } from 'next/font/google'
import './globals.css'
import { PresenceTracker } from '@/components/presence-tracker'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { SupabaseStatusBanner } from '@/components/supabase-status-banner'
import { SITE_NAME } from '@/lib/constants'
import { getLang, getT } from '@/lib/i18n-server'
import { Suspense } from 'react'
import { NavigationProgress } from '@/components/navigation-progress'
import { SiteTabBar } from '@/components/site-tab-bar'
import { LoginPopups } from '@/components/login-popups'

const notoSans = Noto_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
})

const zenOldMincho = Zen_Old_Mincho({
  weight: ['400', '700'],
  subsets: ['latin'],
  variable: '--font-heading',
  display: 'swap',
})

// Full web address, so the link-sharing picture (opengraph-image.png) works
// in LINE, WhatsApp, Facebook… Vercel provides the production address.
const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'https://gakuzen.vercel.app'

const TITLE = `${SITE_NAME} — Learn Japanese, Live in Japan`
const DESCRIPTION = 'Gakuzen helps you prepare for the JLPT, the Japanese driving test, and everyday life in Japan.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: SITE_NAME, type: 'website' },
  // Name under the icon when added to an iPhone home screen
  appleWebApp: { title: SITE_NAME },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang={getLang()} className={`${notoSans.variable} ${zenOldMincho.variable}`}>
      <body className="flex min-h-screen flex-col font-body">
        <Suspense fallback={null}>
          <NavigationProgress label={getT()('quiz.loading')} />
        </Suspense>
        <SupabaseStatusBanner />
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <SiteTabBar />
        <Suspense fallback={null}>
          <LoginPopups />
        </Suspense>
        <Suspense fallback={null}>
          <PresenceTracker />
        </Suspense>
      </body>
    </html>
  )
}
