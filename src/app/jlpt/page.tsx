import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { startNotebookQuizAction } from '@/app/quiz/actions'
import { SubmitButton } from '@/components/ui/submit-button'
import { JlptPicker } from '@/components/quiz/jlpt-picker'
import type { QuizScope } from '@/lib/types'
import type { ExamDate } from '@/lib/jlpt-exams'

export const dynamic = 'force-dynamic'

export default async function JlptPage({ searchParams }: { searchParams: { error?: string } }) {
  const { supabase, user } = await requireStudent()
  const t = getT()

  const [{ data: settings }, { data: inProgress }, { data: examRows }] = await Promise.all([
    supabase.from('quiz_settings').select('scope, question_count, seconds_per_question'),
    supabase
      .from('quiz_sessions')
      .select('id, scope')
      .eq('user_id', user.id)
      .eq('status', 'in_progress')
      .limit(1)
      .maybeSingle(),
    // Upcoming exams (from a day ago, so today's exam still counts until it starts).
    supabase
      .from('jlpt_exams')
      .select('exam_date, morning_start, afternoon_start')
      .gte('exam_date', new Date(Date.now() - 86400000).toISOString().slice(0, 10))
      .order('exam_date')
      .limit(6),
  ])
  const exams: ExamDate[] = ((examRows ?? []) as { exam_date: string; morning_start: string; afternoon_start: string }[]).map(
    (e) => ({ date: e.exam_date, morning: e.morning_start.slice(0, 5), afternoon: e.afternoon_start.slice(0, 5) }),
  )

  return (
    <section className="mx-auto max-w-2xl px-4 py-5 sm:px-5 sm:py-10">
      <h1 className="font-heading text-2xl text-ink sm:text-3xl">{t('jlpt.title')}</h1>

      {searchParams.error && (
        <p className="mt-4 rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">
          {searchParams.error}
        </p>
      )}

      {inProgress && (
        <Link
          href={`/quiz/${inProgress.id}`}
          className="mt-4 block rounded-lg border border-indigo/40 bg-indigo/5 px-4 py-3 text-sm text-indigo hover:bg-indigo/10"
        >
          {t('history.inProgress')} →
        </Link>
      )}

      <JlptPicker
        lang={getLang()}
        settings={(settings ?? []) as { scope: QuizScope; question_count: number; seconds_per_question: number }[]}
        exams={exams}
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-sand/60 pt-4">
        <form action={startNotebookQuizAction}>
          <SubmitButton className="text-sm text-indigo hover:underline">{t('jlpt.notebookPractice')} →</SubmitButton>
        </form>
        <Link href="/rules" className="text-sm text-ink/60 hover:text-ink">
          {t('nav.rules')} →
        </Link>
      </div>
    </section>
  )
}
