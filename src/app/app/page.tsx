import { getLang, getT } from '@/lib/i18n-server'
import { InstallButton } from '@/components/install-app'

/** "Get the Gakuzen app": install button (Android) and step-by-step help for Android and iPhone. */
export default function AppPage() {
  const t = getT()
  const lang = getLang()
  const steps = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => t(`${prefix}${i + 1}` as Parameters<typeof t>[0]))
  return (
    <section className="mx-auto max-w-xl px-4 py-8 sm:px-5 sm:py-12">
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="h-16 w-16 rounded-2xl shadow-md ring-1 ring-sand" />
        <div>
          <h1 className="font-heading text-2xl text-ink sm:text-3xl">{t('app.title')}</h1>
          <p className="mt-1 text-sm text-ink/60">{t('app.intro')}</p>
        </div>
      </div>

      <div className="mt-6">
        <InstallButton lang={lang} />
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="app-android">
          <h2 className="font-semibold text-ink">🤖 {t('app.android')}</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink/70">
            {steps('app.a', 3).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="app-iphone">
          <h2 className="font-semibold text-ink">🍎 {t('app.iphone')}</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink/70">
            {steps('app.i', 3).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      </div>
      <p className="mt-6 text-xs text-ink/50">{t('app.note')}</p>
    </section>
  )
}
