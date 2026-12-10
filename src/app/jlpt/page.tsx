import Link from 'next/link'
import { requireStudent, featureLock } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { startNotebookQuizAction } from '@/app/quiz/actions'
import { SubmitButton } from '@/components/ui/submit-button'
import { JlptPicker } from '@/components/quiz/jlpt-picker'
import type { QuizScope } from '@/lib/types'
import { loadExamDates } from '@/lib/jlpt-exams-server'

export const dynamic = 'force-dynamic'

export default async function JlptPage({ searchParams }: { searchParams: { error?: string } }) {
  const { supabase, user } = await requireStudent()
  const t = getT()

  const [{ data: settings }, { data: inProgress }, exams, { data: done }] = await Promise.all([
    supabase.from('quiz_settings').select('scope, question_count, seconds_per_question, grammar_seconds'),
    supabase
      .from('quiz_sessions')
      .select('id, scope')
      .eq('user_id', user.id)
      .eq('status', 'in_progress')
      .limit(1)
      .maybeSingle(),
    loadExamDates(supabase),
    // Finished quizzes, for "Best 80%" on each level card.
    supabase
      .from('quiz_sessions')
      .select('scope, correct_count, question_count')
      .eq('user_id', user.id)
      .eq('status', 'completed')
      .eq('mode', 'standard')
      .limit(2000),
  ])
  const stats: Partial<Record<QuizScope, { best: number; count: number }>> = {}
  for (const q of (done ?? []) as { scope: QuizScope; correct_count: number; question_count: number }[]) {
    const pct = q.question_count ? Math.round((100 * q.correct_count) / q.question_count) : 0
    const cur = stats[q.scope]
    stats[q.scope] = { best: Math.max(cur?.best ?? 0, pct), count: (cur?.count ?? 0) + 1 }
  }

  // Levels blocked for me (migration 0046); "All levels" needs every level
  const levels = ['N5', 'N4', 'N3', 'N2', 'N1'] as const
  const lockedLevels: QuizScope[] = []
  for (const lv of levels) if (await featureLock(`use_${lv.toLowerCase()}`)) lockedLevels.push(lv)
  if (lockedLevels.length > 0) lockedLevels.push('ALL')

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
        settings={(settings ?? []) as { scope: QuizScope; question_count: number; seconds_per_question: number; grammar_seconds: number }[]}
        exams={exams}
        stats={stats}
        locked={lockedLevels}
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-sand/60 pt-4">
        <form action={startNotebookQuizAction}>
          <SubmitButton className="text-sm text-indigo hover:underline">{t('jlpt.notebookPractice')} →</SubmitButton>
        </form>
        <Link href="/flashcards" className="text-sm text-indigo hover:underline" data-testid="jlpt-flashcards">
          🎴 {t('fc.jlptLink')} →
        </Link>
        <Link href="/rules" className="text-sm text-ink/60 hover:text-ink">
          {t('nav.rules')} →
        </Link>
      </div>
    </section>
  )
}
