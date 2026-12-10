import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'
import { timeAgo } from '@/lib/labels'
import { notificationView, type NotificationList } from '@/lib/notifications'
import { MarkNotificationsSeen } from '@/components/notifications/mark-seen'

export const dynamic = 'force-dynamic'

/** 🔔 Notifications (migration 0026): newest first, the last 60 days; "New" = since the last visit. */
export default async function NotificationsPage() {
  const { supabase, profile } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const { data, error } = await supabase.rpc('my_notifications', { p_limit: 60 })
  const items = (data as NotificationList | null)?.items ?? []
  const newCount = items.filter((n) => n.new).length
  const now = Date.now()

  return (
    <section className="mx-auto max-w-2xl px-4 py-5 sm:px-5 sm:py-10" data-testid="notif-page">
      <h1 className="font-heading text-2xl text-ink sm:text-3xl">🔔 {t('notif.title')}</h1>
      <p className="mt-1 text-sm text-ink/60">{t('notif.intro')}</p>
      <Link href="/settings#push" data-testid="notif-push-link" className="mt-2 inline-block text-sm font-medium text-indigo hover:underline">
        📲 {t('push.title')} →
      </Link>
      <MarkNotificationsSeen any={newCount > 0} />

      {error ? (
        <p className="mt-5 rounded-2xl bg-incorrect/5 px-4 py-4 text-sm text-incorrect ring-1 ring-incorrect/20">{friendlyError(error)}</p>
      ) : items.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-white px-4 py-8 text-center text-sm text-ink/60 shadow-sm ring-1 ring-sand" data-testid="notif-empty">
          {t('notif.empty')}
        </p>
      ) : (
        <ul className="mt-5 space-y-2" data-testid="notif-list">
          {items.map((n) => {
            const v = notificationView(n, t, { username: profile.username, locale: LOCALES[lang] })
            return (
              <li key={n.id}>
                <Link
                  href={v.href}
                  className={`flex items-start gap-3 rounded-2xl p-3.5 shadow-sm ring-1 transition active:scale-[0.99] ${
                    n.new ? 'bg-indigo/5 ring-indigo/30 hover:bg-indigo/10' : 'bg-white ring-sand hover:bg-sand/20'
                  }`}
                  data-testid="notif-item"
                  data-kind={n.kind}
                  data-new={n.new ? '1' : '0'}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sand/40 text-xl" aria-hidden>
                    {v.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm leading-snug ${n.new ? 'font-semibold text-ink' : 'text-ink/80'}`}>{v.text}</span>
                    <span className="mt-0.5 block text-xs text-ink/50">{timeAgo(n.at, lang, now)}</span>
                  </span>
                  {n.new && (
                    <span className="shrink-0 rounded-full bg-incorrect px-2 py-0.5 text-[10px] font-bold uppercase text-white" data-testid="notif-new">
                      {t('notif.new')}
                    </span>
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
