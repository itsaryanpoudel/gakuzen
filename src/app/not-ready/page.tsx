import { getT } from '@/lib/i18n-server'

export default function NotReadyPage() {
  const t = getT()
  return (
    <section className="mx-auto max-w-md px-5 py-20">
      <h1 className="font-heading text-2xl text-ink">{t('notReady.title')}</h1>
      <p className="mt-4 text-ink/70">{t('notReady.body')}</p>
    </section>
  )
}
