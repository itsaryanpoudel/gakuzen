import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { MeetingRoomForm } from '@/components/admin/meeting-room-form'
import type { RoleOption } from '@/lib/popups'

export const dynamic = 'force-dynamic'

export default async function NewMeetingRoomPage() {
  const { supabase } = await requireAdmin()
  const { data } = await supabase.from('roles').select('key, name').order('sort')
  return (
    <div className="max-w-2xl">
      <Link href="/admin/meetings" className="text-sm text-indigo hover:underline">
        ← Meeting Rooms
      </Link>
      <h1 className="mt-2 font-heading text-2xl text-ink">New meeting room</h1>
      <div className="mt-4">
        <MeetingRoomForm roles={(data ?? []) as RoleOption[]} />
      </div>
    </div>
  )
}
