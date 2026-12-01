'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from '@/lib/pwa'

/** Can this phone install the app right now? (null until checked in the browser) */
function useInstallState() {
  const [s, setS] = useState<{ prompt: boolean; ios: boolean; installed: boolean } | null>(null)
  useEffect(() => {
    const read = () => setS({ prompt: canPromptInstall(), ios: isIOS(), installed: isStandalone() })
    read()
    return onInstallChange(read)
  }, [])
  return s
}

/** The big button on /app (Android), or "installed" / iPhone hints. */
export function InstallButton({ lang }: { lang: Lang }) {
  const t = makeT(lang)
  const s = useInstallState()
  const [done, setDone] = useState(false)
  if (!s) return null
  if (s.installed || done) {
    return (
      <p className="rounded-2xl bg-correct/10 px-4 py-3 text-sm font-semibold text-correct" data-testid="app-installed">
        ✅ {t('app.installed')}
      </p>
    )
  }
  if (s.prompt) {
    return (
      <button
        type="button"
        onClick={async () => setDone(await promptInstall())}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo px-5 py-4 text-lg font-bold text-white shadow-lg shadow-indigo/30 transition hover:bg-indigo/90 active:scale-[0.98]"
        data-testid="app-install"
      >
        📲 {t('app.install')}
      </button>
    )
  }
  return (
    <p className="rounded-2xl bg-paper px-4 py-3 text-sm text-ink/70 ring-1 ring-sand" data-testid="app-manual">
      {s.ios ? t('app.useSafari') : t('app.useMenu')}
    </p>
  )
}

const DISMISS_KEY = 'gz-install-dismissed'

/** Home: a small "Install Gakuzen on your phone" card (until installed or "Not now" for 30 days). */
export function InstallBanner({ lang }: { lang: Lang }) {
  const t = makeT(lang)
  const s = useInstallState()
  const [hidden, setHidden] = useState(true)
  useEffect(() => {
    try {
      const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0)
      setHidden(Date.now() - at < 30 * 86400000)
    } catch {
      setHidden(false)
    }
  }, [])
  if (!s || hidden || s.installed || !(s.prompt || s.ios)) return null
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand" data-testid="install-banner">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl ring-1 ring-sand" />
      <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink/75">{t('app.banner')}</p>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {s.prompt ? (
          <button
            type="button"
            onClick={() => promptInstall()}
            className="rounded-xl bg-indigo px-3 py-1.5 text-xs font-bold text-white"
            data-testid="install-banner-button"
          >
            {t('app.installShort')}
          </button>
        ) : (
          <Link href="/app" className="rounded-xl bg-indigo px-3 py-1.5 text-xs font-bold text-white" data-testid="install-banner-how">
            {t('app.how')}
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem(DISMISS_KEY, String(Date.now()))
            } catch {
              /* ignore */
            }
            setHidden(true)
          }}
          className="text-[11px] text-ink/45"
          data-testid="install-banner-later"
        >
          {t('app.notNow')}
        </button>
      </div>
    </div>
  )
}

/** In the MENU pop-up: "Install the app" (hidden inside the installed app). */
export function InstallMenuLink({ label }: { label: string }) {
  const s = useInstallState()
  if (!s || s.installed) return null
  return (
    <Link
      href="/app"
      className="mt-3 flex items-center justify-center gap-2 rounded-2xl bg-indigo/10 px-4 py-3 text-sm font-bold text-indigo"
      data-testid="menu-install"
    >
      📲 {label}
    </Link>
  )
}
