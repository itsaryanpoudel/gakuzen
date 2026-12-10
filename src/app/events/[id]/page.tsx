import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES, type DictKey } from '@/lib/i18n'
import { Notice } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { confirmEventAction } from '@/app/actions/events'
import { EVENT_TOURS, tourHref } from '@/lib/tours'
import { CATEGORY_ICON, CATEGORY_TINT, eventImageUrl, formatJst, type EventRow } from '@/lib/events'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Detail = EventRow & {
  description: string
  created_by_role: 'admin' | 'teacher'
  is_recipient: boolean
  can_manage: boolean
}

export default async function EventPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { ok?: string; error?: string }
}) {
  if (!UUID.test(params.id)) notFound()
  const { supabase } = await requireStudent()
  const t = getT()
  const locale = LOCALES[getLang()]
  const { data } = await supabase.rpc('get_event', { p_id: params.id })
  const e = data as Detail | null

  if (!e) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-10 sm:px-5">
        <Link href="/events" className="text-sm text-indigo hover:underline">
          {t('events.back')}
        </Link>
        <p className="mt-6 rounded-2xl bg-white p-6 text-center text-ink/60 shadow-sm ring-1 ring-sand">{t('events.notFound')}</p>
      </section>
    )
  }

  const image = eventImageUrl(e.image_path)
  const from = e.created_by_role === 'teacher' && e.sender_username ? t('events.from', { name: e.sender_username }) : t('events.fromGakuzen')
  const canConfirm = e.requires_confirmation && e.is_recipient && !e.confirmed_at && e.status === 'published'
  const dates =
    e.starts_at && e.ends_at
      ? t('events.dates', { start: formatJst(e.starts_at, locale), end: formatJst(e.ends_at, locale) })
      : e.starts_at
        ? t('events.startsOn', { date: formatJst(e.starts_at, locale) })
        : e.ends_at
          ? t('events.until', { date: formatJst(e.ends_at, locale) })
          : null

  return (
    <section className="mx-auto max-w-2xl px-4 py-5 sm:px-5 sm:py-10">
      <Link href="/events" className="text-sm text-indigo hover:underline">
        {t('events.back')}
      </Link>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-sand motion-safe:animate-rise">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="max-h-72 w-full object-cover" />
        )}
        <div className="p-5 sm:p-7">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${CATEGORY_TINT[e.category]}`}>
            <span aria-hidden="true">{CATEGORY_ICON[e.category]}</span>
            {t(`events.cat.${e.category}` as DictKey)}
          </span>
          <h1 className="mt-3 font-heading text-2xl leading-snug text-ink sm:text-3xl">{e.title}</h1>
          <p className="mt-1 text-xs text-ink/50">
            {from} · {formatJst(e.publish_at, locale)}
          </p>

          {(dates || e.reward_credits) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {dates && <span className="rounded-xl bg-sky/10 px-3 py-1.5 text-sm text-ink">📅 {dates}</span>}
              {e.reward_credits ? (
                <span className="rounded-xl bg-sun/20 px-3 py-1.5 text-sm font-semibold text-ink">
                  🏆 {t('events.prize', { n: e.reward_credits })}
                </span>
              ) : null}
            </div>
          )}

          {EVENT_TOURS[e.id] && (
            <Link
              href={tourHref(EVENT_TOURS[e.id])}
              className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-[#FAB005] px-6 py-4 text-lg font-bold text-[#3D2600] shadow-md transition hover:bg-[#FAB005]/90 active:scale-[0.97]"
              data-testid="event-tour"
            >
              ▶ {t('tour.show')}
            </Link>
          )}

          {e.description && <div className="mt-5 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink/90">{e.description}</div>}

          {e.requires_confirmation && e.is_recipient && (
            <div className="mt-6 border-t border-sand pt-5">
              {e.confirmed_at ? (
                <p className="rounded-2xl bg-correct/10 px-4 py-3 text-center font-semibold text-correct" data-testid="confirmed">
                  {t('events.confirmedOn', { date: formatJst(e.confirmed_at, locale) })}
                </p>
              ) : canConfirm ? (
                <form action={confirmEventAction}>
                  <input type="hidden" name="id" value={e.id} />
                  {e.confirm_by && (
                    <p className="mb-2 text-center text-xs text-ink/60">{t('events.confirmBy', { date: formatJst(e.confirm_by, locale) })}</p>
                  )}
                  <SubmitButton className="block w-full rounded-2xl bg-vermillion px-6 py-4 text-lg font-bold text-white shadow-md transition hover:bg-vermillion/90 active:scale-[0.97]">
                    👍 {t('events.ok')}
                  </SubmitButton>
                </form>
              ) : null}
            </div>
          )}
        </div>
      </article>
    </section>
  )
}
