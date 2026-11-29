import Link from 'next/link'
import { requireTeacher } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { Notice } from '@/components/admin/notice'
import { TeacherMessageForm } from '@/components/events/teacher-message-form'
import { loadAudience } from '@/lib/events-server'

export const dynamic = 'force-dynamic'

export default async function NewMessagePage({ searchParams }: { searchParams: { error?: string; class?: string } }) {
  const { supabase, profile } = await requireTeacher()
  const t = getT()
  const { classes, students } = await loadAudience(supabase, profile.role === 'admin' ? 'admin' : 'teacher')
  const preset = classes.find((c) => c.id === searchParams.class)
  return (
    <section className="mx-auto max-w-3xl px-5 py-8 sm:py-10">
      <Link href="/teacher/messages" className="text-sm text-indigo hover:underline">
        {t('msg.back')}
      </Link>
      <h1 className="mt-2 font-heading text-2xl text-ink">{t('msg.new')}</h1>
      <div className="mt-5">
        <Notice error={searchParams.error} />
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-6">
        <TeacherMessageForm
          t={t}
          classes={classes}
          students={students}
          values={{
            title: '',
            description: '',
            audience: 'classes',
            class_ids: preset ? [preset.id] : classes.length === 1 ? [classes[0].id] : [],
            student_ids: [],
            requires_confirmation: true,
            confirm_by: null,
            status: 'draft',
          }}
        />
      </div>
    </section>
  )
}
