import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireTeacher } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { formatDate } from '@/lib/labels'
import { StudentProgress } from '@/components/student-progress'
import type { Growth, NotebookEntry, QuizSessionRow } from '@/lib/types'

export const dynamic = 'force-dynamic'

interface TeacherStudent {
  id: string
  username: string
  first_name: string
  last_name: string
  email: string
  status: string
  joined_at: string
  spendable_credits: number
  growth: Growth
  classes: { id: string; name: string }[]
}

export default async function TeacherStudentPage({ params }: { params: { id: string } }) {
  const { supabase } = await requireTeacher()
  const t = getT()
  const lang = getLang()
  const { data, error } = await supabase.rpc('teacher_get_student', { p_student: params.id })
  if (error || !data) notFound()
  const s = data as TeacherStudent

  const [{ data: sessions }, { data: notebook }] = await Promise.all([
    supabase.from('quiz_sessions').select('*').eq('user_id', s.id).order('started_at', { ascending: false }).limit(300),
    supabase.from('notebook_entries').select('*').eq('user_id', s.id).order('created_at', { ascending: false }).limit(300),
  ])

  return (
    <section className="mx-auto max-w-5xl px-5 py-10">
      <Link href={s.classes[0] ? `/teacher/classes/${s.classes[0].id}` : '/teacher'} className="text-sm text-ink/50 hover:text-ink">
        ← {s.classes[0]?.name ?? t('teacher.title')}
      </Link>
      <p className="mt-3 text-xs uppercase tracking-wide text-ink/40">{t('teacher.studentTitle')}</p>
      <h1 className="mt-1 font-heading text-3xl text-ink">
        {`${s.first_name} ${s.last_name}`.trim() || s.username}
        {s.status === 'suspended' && <span className="ml-3 align-middle text-xs text-incorrect">{t('teacher.suspended')}</span>}
      </h1>
      <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
        <div className="flex gap-3">
          <dt className="w-36 shrink-0 text-ink/50">{t('community.username')}</dt>
          <dd className="text-ink">{s.username}</dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-36 shrink-0 text-ink/50">{t('teacher.email')}</dt>
          <dd className="break-all text-ink">{s.email}</dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-36 shrink-0 text-ink/50">{t('teacher.joined')}</dt>
          <dd className="text-ink">{formatDate(s.joined_at, lang)}</dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-36 shrink-0 text-ink/50">{t('teacher.inClasses')}</dt>
          <dd className="text-ink">{s.classes.map((c) => c.name).join(', ') || '—'}</dd>
        </div>
      </dl>

      <StudentProgress
        t={t}
        lang={lang}
        growth={s.growth}
        spendable={s.spendable_credits}
        sessions={(sessions ?? []) as QuizSessionRow[]}
        notebook={(notebook ?? []) as NotebookEntry[]}
        quizHref={(sid) => `/teacher/students/${s.id}/quiz/${sid}`}
      />
    </section>
  )
}
