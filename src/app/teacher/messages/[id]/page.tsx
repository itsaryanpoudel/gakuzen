import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireTeacher } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { Notice } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { ConfirmSubmit } from '@/components/events/confirm-submit'
import { ConfirmationList } from '@/components/events/confirmation-list'
import { TeacherMessageForm, type MessageValues } from '@/components/events/teacher-message-form'
import { teacherDeleteMessageAction, teacherSetMessageStatusAction } from '@/app/actions/events'
import { loadAudience } from '@/lib/events-server'
import { formatJst, type ConfirmationRow } from '@/lib/events'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function TeacherMessagePage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { ok?: string; error?: string }
}) {
  if (!UUID.test(params.id)) notFound()
  const { supabase, profile } = await requireTeacher()
  const t = getT()
  const locale = LOCALES[getLang()]
  const { data } = await supabase.rpc('get_event', { p_id: params.id })
  const e = data as (MessageValues & { id: string; can_manage: boolean; publish_at: string }) | null
  if (!e || !e.can_manage) notFound()

  const [{ classes, students }, confRes] = await Promise.all([
    loadAudience(supabase, profile.role === 'admin' ? 'admin' : 'teacher'),
    e.status !== 'draft' ? supabase.rpc('event_confirmation_status', { p_id: e.id }) : Promise.resolve({ data: [] }),
  ])
  const rows = (confRes.data ?? []) as ConfirmationRow[]
  const sent = e.status !== 'draft'

  return (
    <section className="mx-auto max-w-4xl px-5 py-8 sm:py-10">
      <Link href="/teacher/messages" className="text-sm text-indigo hover:underline">
        {t('msg.back')}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-heading text-2xl text-ink">{e.title}</h1>
        <span className={`rounded-full px-2.5 py-0.5 text-xs ${sent ? 'bg-correct/10 text-correct' : 'bg-sand/50 text-ink/70'}`}>
          {sent ? t('msg.sent') : t('msg.draft')}
        </span>
      </div>
      {sent && <p className="mt-1 text-xs text-ink/50">{formatJst(e.publish_at, locale)}</p>}
      <div className="mt-5">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      {sent &&
        (e.requires_confirmation ? (
          <ConfirmationList
            rows={rows}
            formatDate={(d) => formatJst(d, locale)}
            labels={{
              title: t('msg.whoGotIt'),
              count: t('msg.gotItCount', { n: '{n}', total: '{total}' }),
              gotIt: `✓ ${t('msg.gotIt')}`,
              notYet: t('msg.notYet'),
              none: t('msg.noRecipients'),
            }}
          />
        ) : (
          <p className="rounded-2xl bg-white p-4 text-sm text-ink/70 shadow-sm ring-1 ring-sand">
            {t('msg.sentTo', { n: rows.length })}
          </p>
        ))}

      <details className="mt-6 rounded-2xl bg-white shadow-sm ring-1 ring-sand" open={!sent}>
        <summary className="cursor-pointer select-none px-4 py-3 font-medium text-ink sm:px-6">✏️ {t('msg.edit')}</summary>
        <div className="border-t border-sand p-4 sm:p-6">
          <TeacherMessageForm t={t} values={e} classes={classes} students={students} />
        </div>
      </details>

      <div className="mt-6 flex flex-wrap gap-2">
        {sent && (
          <form action={teacherSetMessageStatusAction}>
            <input type="hidden" name="id" value={e.id} />
            <SubmitButton name="status" value="draft" className="rounded-xl px-4 py-2 text-sm text-ink/80 ring-1 ring-sand transition hover:bg-sand/30 active:scale-[0.97]">
              {t('msg.unpublish')}
            </SubmitButton>
          </form>
        )}
        <form action={teacherDeleteMessageAction} className="ml-auto">
          <input type="hidden" name="id" value={e.id} />
          <ConfirmSubmit
            message={t('msg.deleteConfirm')}
            className="rounded-xl px-4 py-2 text-sm text-incorrect ring-1 ring-incorrect/30 transition hover:bg-incorrect/5 active:scale-[0.97]"
          >
            {t('msg.delete')}
          </ConfirmSubmit>
        </form>
      </div>
    </section>
  )
}
