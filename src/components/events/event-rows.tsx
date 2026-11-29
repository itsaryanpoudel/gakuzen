import Link from 'next/link'
import { CATEGORY_ICON, CATEGORY_TINT, formatJst, type EventRow } from '@/lib/events'
import type { DictKey } from '@/lib/i18n'

type T = (k: DictKey, v?: Record<string, string | number>) => string

/** A list of events/announcements for students (dashboard and /events). */
export function EventRows({ rows, t, locale }: { rows: EventRow[]; t: T; locale: string }) {
  return (
    <ul className="divide-y divide-sand/60 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-sand">
      {rows.map((e) => {
        const waiting = e.requires_confirmation && !e.confirmed_at && e.is_current
        const from = e.sender_role === 'teacher' && e.sender_username ? t('events.from', { name: e.sender_username }) : t('events.fromGakuzen')
        return (
          <li key={e.id}>
            <Link
              href={`/events/${e.id}`}
              className="flex items-center gap-3 px-3 py-3 transition hover:bg-paper active:bg-paper sm:px-4"
              data-testid="event-item"
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl ${CATEGORY_TINT[e.category]}`}
                aria-hidden="true"
              >
                {CATEGORY_ICON[e.category]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{e.title}</span>
                <span className="block truncate text-xs text-ink/50">
                  {t(`events.cat.${e.category}` as DictKey)} · {from} · {formatJst(e.publish_at, locale)}
                  {e.reward_credits ? ` · 🏆 ${e.reward_credits}` : ''}
                </span>
              </span>
              {waiting ? (
                <span className="shrink-0 rounded-full bg-vermillion px-2.5 py-1 text-[11px] font-bold text-white motion-safe:animate-pop">
                  {t('events.pleaseConfirm')}
                </span>
              ) : e.confirmed_at ? (
                <span className="shrink-0 text-sm text-correct" aria-label="✓">
                  ✓
                </span>
              ) : (
                <span className="shrink-0 text-ink/30" aria-hidden="true">
                  ›
                </span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
