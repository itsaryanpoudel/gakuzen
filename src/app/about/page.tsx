import { getT } from '@/lib/i18n-server'

export default function AboutPage() {
  const t = getT()
  return (
    <section className="mx-auto max-w-2xl px-5 py-16">
      <h1 className="font-heading text-3xl text-ink">{t('about.title')}</h1>
      <p className="mt-6 text-ink/70">{t('about.p1')}</p>
      <p className="mt-4 text-ink/70">{t('about.p2')}</p>
    </section>
  )
}
