import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'
import { Notice } from '@/components/admin/notice'
import { EventRows } from '@/components/events/event-rows'
import type { EventRow } from '@/lib/events'

export const dynamic = 'force-dynamic'

export default async function EventsPage({ searchParams }: { searchParams: { view?: string; ok?: string; error?: string } }) {
  const { supabase } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const view = searchParams.view === 'past' ? 'past' : 'current'
  const { data, error } = await supabase.rpc('my_events', { p_view: view, p_limit: 100 })
  const rows = (data ?? []) as EventRow[]

  const tab = (v: 'current' | 'past', label: string) => (
    <Link
      href={v === 'current' ? '/events' : '/events?view=past'}
      aria-current={view === v ? 'page' : undefined}
      className={`rounded-lg px-4 py-1.5 text-sm transition active:scale-[0.97] ${
        view === v ? 'bg-white font-medium text-indigo shadow-sm' : 'text-ink/60 hover:text-ink'
      }`}
    >
      {label}
    </Link>
  )

  return (
    <section className="mx-auto max-w-3xl px-4 py-5 sm:px-5 sm:py-10">
      <h1 className="font-heading text-2xl text-ink sm:text-3xl">📣 {t('events.title')}</h1>
      <div className="mt-4 inline-flex gap-1 rounded-xl bg-sand/30 p-1">
        {tab('current', t('events.current'))}
        {tab('past', t('events.past'))}
      </div>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error ?? (error ? friendlyError(error) : undefined)} />
      </div>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-ink/60 shadow-sm ring-1 ring-sand">{t('events.none')}</p>
      ) : (
        <EventRows rows={rows} t={t} locale={LOCALES[lang]} />
      )}
    </section>
  )
}
