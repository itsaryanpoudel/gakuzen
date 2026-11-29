import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireTeacher } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { categoryLabel, formatDate, scopeLabel } from '@/lib/labels'
import { AnswerReview } from '@/components/quiz/answer-review'
import type { QuizAnswerRow, QuizSessionRow } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function TeacherQuizPage({ params }: { params: { id: string; sid: string } }) {
  const { supabase } = await requireTeacher()
  const t = getT()
  const lang = getLang()
  // Row Level Security only returns this quiz if the student is in one of the teacher's classes.
  const { data: session } = await supabase
    .from('quiz_sessions')
    .select('*')
    .eq('id', params.sid)
    .eq('user_id', params.id)
    .maybeSingle<QuizSessionRow>()
  if (!session) notFound()
  const { data } = await supabase.from('quiz_answers').select('*').eq('session_id', session.id).order('position')
  const answers = (data ?? []) as QuizAnswerRow[]

  return (
    <section className="mx-auto max-w-3xl px-5 py-10">
      <Link href={`/teacher/students/${params.id}`} className="text-sm text-ink/50 hover:text-ink">
        ← {t('teacher.studentTitle')}
      </Link>
      <h1 className="mt-2 font-heading text-2xl text-ink">
        {session.mode === 'notebook' ? t('nav.notebook') : `${scopeLabel(session.scope, t)} · ${categoryLabel(session.category, t)}`} —{' '}
        {session.correct_count}/{session.question_count}
      </h1>
      <p className="mt-1 text-sm text-ink/50">
        {formatDate(session.started_at, lang)} · {t(`teacher.status.${session.status}`)}
      </p>
      <ol className="mt-6 space-y-3">
        {answers.map((a) => (
          <AnswerReview key={a.position} answer={a} lang={lang} />
        ))}
      </ol>
      {answers.length === 0 && <p className="mt-6 text-sm text-ink/50">{t('teacher.empty')}</p>}
    </section>
  )
}
