import type { Metadata, Viewport } from 'next'
import { SITE_URL } from '@/lib/site-url' // so the share picture works in LINE, WhatsApp, Facebook…
import { Noto_Sans, Zen_Old_Mincho } from 'next/font/google'
import './globals.css'
import { PresenceTracker } from '@/components/presence-tracker'
import { BattleInviteTracker } from '@/components/battle-invite-tracker'
import { PwaSetup } from '@/components/pwa-setup'
import { PullToRefresh } from '@/components/pull-to-refresh'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { SupabaseStatusBanner } from '@/components/supabase-status-banner'
import { SITE_NAME } from '@/lib/constants'
import { getLang, getT } from '@/lib/i18n-server'
import { Suspense } from 'react'
import { NavigationProgress } from '@/components/navigation-progress'
import { SiteTabBar } from '@/components/site-tab-bar'
import { LoginPopups } from '@/components/login-popups'
import { DailyGoalsMount } from '@/components/daily-goals/mount'
import { FeatureTour } from '@/components/tour/feature-tour'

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


const TITLE = `${SITE_NAME} — Learn Japanese, Live in Japan`
const DESCRIPTION = 'Gakuzen helps you prepare for the JLPT, the Japanese driving test, and everyday life in Japan.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: SITE_NAME, type: 'website' },
  // iPhone "Add to Home Screen": opens full-screen, named Gakuzen
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: 'default' },
}

// Colour of the phone's status bar / app switcher (the header is white)
export const viewport: Viewport = { themeColor: '#ffffff' }

/** Same height as the real header, shown for a moment while it loads. */
function HeaderPlaceholder() {
  return (
    <header className="sticky top-0 z-30 border-b border-sand/60 bg-white/90 backdrop-blur" aria-hidden>
      <div className="mx-auto flex h-[4.25rem] max-w-7xl items-center px-4 sm:px-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mark.png" alt="" className="h-10 w-10 object-contain" />
      </div>
    </header>
  )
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
          <NavigationProgress lang={getLang()} title={getT()('loading.title')} learn={getT()('loading.learn')} />
        </Suspense>
        <SupabaseStatusBanner />
        {/* The header and tab bar load the person's details; meanwhile a plain header shows and the
            page area shows the loading screen (app/loading.tsx) straight away. */}
        <Suspense fallback={<HeaderPlaceholder />}>
          <SiteHeader />
        </Suspense>
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <Suspense fallback={null}>
          <SiteTabBar />
        </Suspense>
        <Suspense fallback={null}>
          <LoginPopups />
        </Suspense>
        <Suspense fallback={null}>
          <DailyGoalsMount />
        </Suspense>
        <Suspense fallback={null}>
          <PresenceTracker />
        </Suspense>
        <Suspense fallback={null}>
          <BattleInviteTracker />
        </Suspense>
        <Suspense fallback={null}>
          <FeatureTour lang={getLang()} />
        </Suspense>
        <PwaSetup />
        <PullToRefresh />
      </body>
    </html>
  )
}
