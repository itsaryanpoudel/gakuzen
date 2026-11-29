import Link from 'next/link'
import { requireTeacher } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { Notice } from '@/components/admin/notice'
import { formatJst } from '@/lib/events'

export const dynamic = 'force-dynamic'

interface Row {
  id: string
  title: string
  status: string
  audience: string
  publish_at: string
  requires_confirmation: boolean
  confirm_by: string | null
  target_summary: string | null
}

export default async function TeacherMessagesPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireTeacher()
  const t = getT()
  const locale = LOCALES[getLang()]
  const { data } = await supabase.rpc('teacher_list_events')
  const rows = (data ?? []) as Row[]
  const sentIds = rows.filter((r) => r.status !== 'draft').map((r) => r.id)
  const { data: countData } = sentIds.length ? await supabase.rpc('event_counts', { p_ids: sentIds }) : { data: [] }
  const counts = new Map(
    ((countData ?? []) as { event_id: string; recipients: number; confirmed: number }[]).map((c) => [c.event_id, c]),
  )

  return (
    <section className="mx-auto max-w-4xl px-5 py-8 sm:py-10">
      <Link href="/teacher" className="text-sm text-indigo hover:underline">
        ← {t('teacher.title')}
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl text-ink">📣 {t('msg.title')}</h1>
        <Link
          href="/teacher/messages/new"
          className="rounded-xl bg-indigo px-5 py-2.5 text-sm font-medium text-paper shadow-sm transition active:scale-[0.97]"
        >
          + {t('msg.new')}
        </Link>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-ink/60">{t('msg.intro')}</p>
      <div className="mt-5">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      {rows.length === 0 ? (
        <p className="mt-8 text-ink/60">{t('msg.none')}</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((r) => {
            const c = counts.get(r.id)
            const pct = c && c.recipients ? Math.round((100 * c.confirmed) / c.recipients) : 0
            return (
              <li key={r.id}>
                <Link
                  href={`/teacher/messages/${r.id}`}
                  className="block rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand transition hover:ring-indigo active:scale-[0.99]"
                  data-testid="message-row"
                >
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{r.title}</p>
                      <p className="mt-0.5 truncate text-xs text-ink/50">
                        {r.target_summary ?? ''} · {formatJst(r.publish_at, locale)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
                        r.status === 'draft' ? 'bg-sand/50 text-ink/70' : 'bg-correct/10 text-correct'
                      }`}
                    >
                      {r.status === 'draft' ? t('msg.draft') : t('msg.sent')}
                    </span>
                  </div>
                  {r.status !== 'draft' && r.requires_confirmation && c && (
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand/40">
                        <div className="h-full rounded-full bg-correct" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="shrink-0 text-xs font-medium text-ink/70">
                        {t('msg.gotItCount', { n: c.confirmed, total: c.recipients })}
                      </span>
                    </div>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
