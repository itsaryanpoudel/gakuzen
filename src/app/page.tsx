import Link from 'next/link'
import { getT } from '@/lib/i18n-server'
import { LEARNING_SECTIONS } from '@/lib/constants'
import type { DictKey } from '@/lib/i18n'

export default function HomePage() {
  const t = getT()
  const sectionKey = (slug: string) => (slug === 'driving-test' ? 'driving' : slug === 'daily-life' ? 'daily_life' : slug)

  return (
    <>
      <section className="relative overflow-hidden px-5 py-20 sm:py-28">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-10 select-none font-heading text-[18rem] leading-none text-ink/[0.04] sm:text-[24rem]"
        >
          学
        </span>

        <div className="relative mx-auto max-w-3xl">
          <h1 className="font-heading text-4xl leading-tight text-ink sm:text-5xl">{t('home.title')}</h1>
          <p className="mt-6 max-w-xl text-lg text-ink/70">{t('home.intro')}</p>

          <div className="mt-10 flex flex-wrap items-center gap-6">
            <Link
              href="/register"
              className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-6 py-3 text-base font-medium text-paper hover:bg-indigo/90"
            >
              {t('nav.register')}
            </Link>
            <Link href="/login" className="text-base text-ink/70 hover:text-ink">
              {t('nav.login')}
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-sand/60 px-5 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-heading text-2xl text-ink">{t('home.sectionsTitle')}</h2>
          <ul className="mt-8 divide-y divide-sand/60">
            {LEARNING_SECTIONS.map((section) => {
              const key = sectionKey(section.slug)
              return (
                <li key={section.slug} className="flex items-start justify-between gap-6 py-6">
                  <div>
                    <p className="font-heading text-lg text-ink">{t(`section.${key}` as DictKey)}</p>
                    <p className="mt-1 text-sm text-ink/60">{t(`section.${key}.desc` as DictKey)}</p>
                  </div>
                  <span
                    className={
                      section.status === 'available'
                        ? 'shrink-0 rounded-xl bg-indigo shadow-sm transition active:scale-[0.97]/10 px-3 py-1 text-xs font-medium text-indigo'
                        : 'shrink-0 rounded-lg bg-sand/40 px-3 py-1 text-xs font-medium text-ink/50'
                    }
                  >
                    {section.status === 'available' ? t('home.available') : t('dash.comingSoon')}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="border-t border-sand/60 px-5 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-heading text-2xl text-ink">{t('home.builtTitle')}</h2>
          <p className="mt-4 max-w-xl text-ink/70">{t('home.builtBody')}</p>
        </div>
      </section>
    </>
  )
}
