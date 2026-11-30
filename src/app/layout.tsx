import type { Metadata } from 'next'
import { Noto_Sans, Zen_Old_Mincho } from 'next/font/google'
import './globals.css'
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

export const metadata: Metadata = {
  title: `${SITE_NAME} — Learn Japanese, Live in Japan`,
  description:
    'Gakuzen helps you prepare for the JLPT, the Japanese driving test, and everyday life in Japan.',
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
      </body>
    </html>
  )
}
