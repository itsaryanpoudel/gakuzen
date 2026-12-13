import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { friendlyError } from '@/lib/errors'
import { isMeetingId, MEETING_MAX_LENGTH, type MeetingMembers, type MeetingRoomData } from '@/lib/meetings'
import { MeetingChat } from '@/components/meetings/meeting-chat'

export const dynamic = 'force-dynamic'

/** One meeting room: the chat (migration 0020). */
export default async function MeetingRoomPage({ params }: { params: { id: string } }) {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_meetings'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const [res, membersRes] = isMeetingId(params.id)
    ? await Promise.all([
        supabase.rpc('meeting_room', { p_room: params.id, p_after: 0 }),
        supabase.rpc('meeting_room_members', { p_room: params.id }),
      ])
    : [{ data: null, error: { message: 'meeting_not_found' } }, { data: null, error: null }]
  const data = res.data as MeetingRoomData | null
  const raw = res.error?.message ?? ''

  const back = (
    <Link href="/meetings" className="text-sm font-semibold text-indigo hover:underline">
      ← {t('meetings.allRooms')}
    </Link>
  )

  if (!data) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-5 sm:px-5 sm:py-10">
        {back}
        <p className="mt-4 rounded-2xl bg-white p-5 text-sm text-ink/70 shadow-sm ring-1 ring-sand" role="alert" data-testid="meeting-ended">
          {raw.includes('meeting_closed') ? t('meetings.closed') : raw.includes('meeting_not_found') ? t('meetings.gone') : friendlyError(res.error)}
        </p>
      </section>
    )
  }

  return (
    <MeetingChat
      initial={data}
      initialMembers={(membersRes.data as MeetingMembers | null) ?? null}
      lang={lang}
      maxLength={MEETING_MAX_LENGTH}
      labels={{
        allRooms: t('meetings.allRooms'),
        people: t('meetings.people', { n: data.room.people }),
        noMessages: t('meetings.noMessages'),
        placeholder: t('meetings.placeholder'),
        send: t('meetings.send'),
        closed: t('meetings.closed'),
        you: t('meetings.you'),
        delete: t('meetings.delete'),
        deleteConfirm: t('meetings.deleteConfirm'),
        left: t('meetings.left'),
        retrying: t('meetings.retrying'),
        manage: t('meetings.manage'),
        newMessages: t('meetings.newMessages'),
        privacy: t('meetings.privacy'),
        roles: { student: t('role.student'), teacher: t('role.teacher'), admin: t('role.admin') },
        peopleN: t('meetings.people', { n: '{n}' }),
        members: t('meetings.members'),
        onlineCount: t('meetings.onlineCount', { n: '{n}' }),
        more: t('meetings.more', { n: '{n}' }),
        onlineNow: t('meetings.onlineNow'),
      }}
    />
  )
}
