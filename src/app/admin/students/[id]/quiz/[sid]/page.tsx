import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { AnswerReview } from '@/components/quiz/answer-review'
import { formatDate } from '@/lib/labels'
import type { QuizAnswerRow, QuizSessionRow } from '@/lib/types'

export default async function AdminQuizDetailPage({ params }: { params: { id: string; sid: string } }) {
  const { supabase } = await requireAdmin()
  const { data: session } = await supabase
    .from('quiz_sessions')
    .select('*')
    .eq('id', params.sid)
    .eq('user_id', params.id)
    .maybeSingle<QuizSessionRow>()
  if (!session) notFound()
  const { data } = await supabase.from('quiz_answers').select('*').eq('session_id', session.id).order('position')
  const answers = ((data ?? []) as QuizAnswerRow[]).filter((a) => a.outcome !== null)

  return (
    <div>
      <Link href={`/admin/students/${params.id}`} className="text-sm text-ink/50 hover:text-ink">
        ← Student
      </Link>
      <h1 className="mt-2 font-heading text-2xl text-ink">
        {session.mode === 'notebook' ? 'Notebook practice' : `${session.scope} · ${session.category}`} —{' '}
        {session.correct_count}/{session.question_count}
      </h1>
      <p className="mt-1 text-sm text-ink/50">
        {formatDate(session.started_at)} · {session.status}
      </p>
      <ol className="mt-6 space-y-3">
        {answers.map((a) => (
          <AnswerReview key={a.position} answer={a} lang="en" />
        ))}
      </ol>
      {answers.length === 0 && <p className="mt-6 text-sm text-ink/50">No answered questions.</p>}
    </div>
  )
}
