import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { AdminEventForm } from '@/components/events/admin-event-form'
import { loadAudience } from '@/lib/events-server'

export const dynamic = 'force-dynamic'

export default async function NewEventPage({ searchParams }: { searchParams: { error?: string } }) {
  const { supabase } = await requireAdmin()
  const { classes, students } = await loadAudience(supabase, 'admin')
  return (
    <div className="max-w-3xl">
      <Link href="/admin/events" className="text-sm text-indigo hover:underline">
        ← Events & Announcements
      </Link>
      <h1 className="mt-2 font-heading text-2xl text-ink">New entry</h1>
      <div className="mt-5">
        <Notice error={searchParams.error} />
      </div>
      <AdminEventForm
        classes={classes}
        students={students}
        values={{
          title: '',
          description: '',
          category: 'announcement',
          image_path: null,
          reward_credits: null,
          starts_at: null,
          ends_at: null,
          publish_at: null,
          audience: 'everyone',
          class_ids: [],
          student_ids: [],
          requires_confirmation: false,
          confirm_by: null,
          status: 'draft',
        }}
      />
    </div>
  )
}
