import Link from 'next/link'
import { getT } from '@/lib/i18n-server'

/** Shown instead of a page when that feature is blocked for this person (migration 0046). */
export function FeatureLock({ reason }: { reason: string | null }) {
  const t = getT()
  return (
    <section className="mx-auto max-w-md px-5 py-16 text-center" data-testid="feature-lock">
      <div className="text-6xl motion-safe:animate-bounce-in" aria-hidden>🔒</div>
      <h1 className="mt-4 font-heading text-2xl text-ink">{t('lock.title')}</h1>
      <p className="mt-2 text-ink/70">{t('lock.body')}</p>
      {reason ? (
        <p className="mt-3 rounded-xl bg-white px-4 py-3 text-sm text-ink shadow-sm ring-1 ring-sand" data-testid="feature-lock-reason">
          {t('lock.reason', { reason })}
        </p>
      ) : null}
      <Link href="/dashboard" className="mt-6 inline-block rounded-full bg-indigo px-6 py-2.5 font-semibold text-white">
        {t('lock.back')}
      </Link>
    </section>
  )
}
