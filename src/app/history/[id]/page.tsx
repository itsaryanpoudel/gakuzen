import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { categoryLabel, formatDate, scopeLabel, signed } from '@/lib/labels'
import type { QuizAnswerRow, QuizSessionRow } from '@/lib/types'
import { AnswerReview } from '@/components/quiz/answer-review'

export const dynamic = 'force-dynamic'

export default async function QuizResultPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { done?: string }
}) {
  const { supabase } = await requireStudent()
  const t = getT()
  const lang = getLang()

  const { data: session } = await supabase
    .from('quiz_sessions')
    .select('*')
    .eq('id', params.id)
    .maybeSingle<QuizSessionRow>()
  if (!session) notFound()

  const { data: answers } = await supabase
    .from('quiz_answers')
    .select('*')
    .eq('session_id', session.id)
    .order('position')

  const answered = (answers ?? []) as QuizAnswerRow[]
  const title =
    session.mode === 'notebook' ? t('nav.notebook') : `${scopeLabel(session.scope, t)} · ${categoryLabel(session.category, t)}`

  return (
    <section className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-sm text-ink/50">
        {title} · {formatDate(session.started_at, lang)}
      </p>
      <h1 className="mt-2 font-heading text-3xl text-ink">
        {session.status === 'completed' ? t('result.title') : t('history.abandoned')}
      </h1>

      <div className="mt-6 rounded-sm border border-sand/60 p-6">
        <p className="font-heading text-4xl text-ink">
          {session.correct_count}
          <span className="text-xl text-ink/50"> / {session.question_count}</span>
        </p>
        <p className="mt-3 text-sm text-ink/70">
          {t('result.breakdown', {
            correct: session.correct_count,
            wrong: session.wrong_count,
            skipped: session.skipped_count,
            timeout: session.timeout_count,
          })}
        </p>
        {session.mode === 'standard' && (
          <p className="mt-1 text-sm text-ink/70">{t('result.credits', { n: signed(session.credits_change) })}</p>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-4">
        <Link href="/jlpt" className="rounded-sm bg-indigo px-5 py-3 text-sm font-medium text-paper hover:bg-indigo/90">
          {t('result.again')}
        </Link>
        <Link href="/dashboard" className="rounded-sm border border-sand px-5 py-3 text-sm text-ink/70 hover:border-ink/40">
          {t('result.dashboard')}
        </Link>
        {searchParams.done && (
          <Link href="/history" className="px-1 py-3 text-sm text-ink/60 hover:text-ink">
            {t('nav.history')}
          </Link>
        )}
      </div>

      {answered.length > 0 && (
        <>
          <h2 className="mt-12 font-heading text-xl text-ink">{t('result.review')}</h2>
          <ol className="mt-4 space-y-4">
            {answered.map((a) => (
              <AnswerReview key={a.position} answer={a} lang={lang} />
            ))}
          </ol>
        </>
      )}
    </section>
  )
}
