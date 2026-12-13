import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { friendlyError } from '@/lib/errors'
import { timeAgo } from '@/lib/labels'
import { AutoRefresh } from '@/components/dashboard/auto-refresh'
import type { MyMeetingRoom } from '@/lib/meetings'

export const dynamic = 'force-dynamic'

/** Meeting rooms I am in (migration 0020). Admins open and close them (Admin → Meeting rooms). */
export default async function MeetingsPage() {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_meetings'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase, profile } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const { data, error } = await supabase.rpc('my_meeting_rooms')
  const rooms = (data ?? []) as MyMeetingRoom[]

  return (
    <section className="mx-auto max-w-2xl px-4 py-5 sm:px-5 sm:py-10">
      <AutoRefresh seconds={20} />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="font-heading text-3xl text-ink">💬 {t('meetings.title')}</h1>
        {profile.role === 'admin' && (
          <Link href="/admin/meetings" className="text-sm font-semibold text-indigo hover:underline">
            {t('meetings.manage')} →
          </Link>
        )}
      </div>
      <p className="mt-1 text-sm text-ink/60">{t('meetings.intro')}</p>

      {error && (
        <p className="mt-4 rounded-xl bg-incorrect/10 px-4 py-3 text-sm text-incorrect" role="alert">
          {friendlyError(error)}
        </p>
      )}

      {rooms.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-white p-5 text-sm text-ink/60 shadow-sm ring-1 ring-sand" data-testid="meetings-none">
          {t('meetings.none')}
        </p>
      ) : (
        <ul className="mt-5 space-y-2.5" data-testid="meetings-list">
          {rooms.map((r) => (
            <li key={r.id}>
              <Link
                href={`/meetings/${r.id}`}
                className="block rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand transition hover:ring-indigo/40 active:scale-[0.99]"
                data-testid="meeting-row"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 font-semibold text-ink">{r.title}</h2>
                  {r.unread > 0 && (
                    <span className="shrink-0 rounded-full bg-incorrect px-2 py-0.5 text-xs font-bold text-white" data-testid="meeting-unread">
                      {t('meetings.unread', { n: r.unread > 99 ? '99+' : r.unread })}
                    </span>
                  )}
                </div>
                {r.last_body ? (
                  <p className="mt-1 line-clamp-2 break-words text-sm text-ink/60">
                    <span className="font-semibold text-ink/80">{r.last_username}:</span> {r.last_body}
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-ink/50">{r.description || t('meetings.noMessages')}</p>
                )}
                <p className="mt-1.5 text-xs text-ink/40">
                  {t('meetings.messages', { n: r.messages })} · {timeAgo(r.last_at ?? r.created_at, lang)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-xs leading-relaxed text-ink/45">🔒 {t('meetings.privacy')}</p>
    </section>
  )
}
