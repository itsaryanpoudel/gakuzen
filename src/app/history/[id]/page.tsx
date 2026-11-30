import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { categoryLabel, formatDate, growthLabel, scopeLabel, signed } from '@/lib/labels'
import type { Growth, QuizAnswerRow, QuizSessionRow } from '@/lib/types'
import { AnswerReview } from '@/components/quiz/answer-review'
import { Celebrations } from '@/components/celebrations'
import { CountUp } from '@/components/profile/count-up'

export const dynamic = 'force-dynamic'

export default async function QuizResultPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { done?: string }
}) {
  const { supabase, user } = await requireStudent()
  const t = getT()
  const lang = getLang()

  const { data: session } = await supabase
    .from('quiz_sessions')
    .select('*')
    .eq('id', params.id)
    .maybeSingle<QuizSessionRow>()
  if (!session) notFound()

  // Right after finishing a quiz, also check the growth level (for "Level up!").
  const [{ data: answers }, summary] = await Promise.all([
    supabase.from('quiz_answers').select('*').eq('session_id', session.id).order('position'),
    searchParams.done ? supabase.rpc('my_summary') : Promise.resolve({ data: null }),
  ])
  const growth = (summary.data as { growth?: Growth } | null)?.growth
  const justFinished = !!searchParams.done && session.status === 'completed'
  const perfect = session.status === 'completed' && session.question_count > 0 && session.correct_count === session.question_count
  const scorePct = session.question_count ? (100 * session.correct_count) / session.question_count : 0
  // 1–3 stars: 50% / 70% / 90% correct.
  const stars = session.status !== 'completed' ? 0 : scorePct >= 90 ? 3 : scorePct >= 70 ? 2 : scorePct >= 50 ? 1 : 0
  const cheer = scorePct >= 90 ? t('result.great') : scorePct >= 60 ? t('result.good') : t('result.keepGoing')

  const answered = (answers ?? []) as QuizAnswerRow[]
  const title =
    session.mode === 'notebook' ? t('nav.notebook') : `${scopeLabel(session.scope, t)} · ${categoryLabel(session.category, t)}`

  return (
    <section className="mx-auto max-w-3xl px-4 py-6 sm:px-5 sm:py-12">
      {justFinished && (
        <Celebrations
          lang={lang}
          userId={user.id}
          level={growth?.level}
          levelLabel={growth ? growthLabel(growth.level, growth.name, t('rules.level')) : undefined}
          confettiNow={scorePct >= 80}
          checkBadges
        />
      )}
      <p className="text-sm text-ink/50">
        {title} · {formatDate(session.started_at, lang)}
      </p>
      <h1 className="mt-2 font-heading text-3xl text-ink">
        {session.status === 'completed' ? t('result.title') : t('history.abandoned')}
      </h1>

      <div
        className={`mt-6 motion-safe:animate-rise rounded-3xl p-6 ${
          perfect ? 'bg-gradient-to-br from-grape via-[#9B5CFF] to-coral text-white shadow-lg' : 'bg-white shadow-sm ring-1 ring-sand'
        }`}
      >
        {session.status === 'completed' && (
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className={`text-lg font-bold ${perfect ? 'text-white' : 'text-indigo'}`} data-testid="result-cheer">
              {perfect ? t('result.perfect') : cheer}
            </p>
            <p className="flex gap-1 text-3xl" role="img" aria-label={t('result.stars', { n: stars })} data-testid="result-stars" data-stars={stars}>
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={n <= stars ? 'motion-safe:animate-star-in' : 'opacity-25 grayscale'}
                  style={n <= stars ? { animationDelay: `${250 + n * 220}ms` } : undefined}
                  aria-hidden
                >
                  ⭐
                </span>
              ))}
            </p>
          </div>
        )}
        <p className={`font-heading text-5xl ${perfect ? 'text-white' : 'text-ink'}`} data-testid="result-score">
          <CountUp value={session.correct_count} duration={900} />
          <span className={`text-2xl ${perfect ? 'text-white/80' : 'text-ink/50'}`}> / {session.question_count}</span>
        </p>
        {answered.length > 0 && (
          <ol className="mt-4 flex flex-wrap gap-1.5" aria-label={t('result.recap')} data-testid="result-recap">
            {answered.map((a, i) => (
              <li key={a.position} className="motion-safe:animate-tile-in" style={{ animationDelay: `${400 + i * 60}ms` }}>
                <a
                  href={`#q-${a.position}`}
                  title={`${a.position}. ${a.prompt}`}
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm transition active:scale-90 ${
                    a.outcome === 'correct' ? 'bg-correct' : a.outcome === 'wrong' ? 'bg-incorrect' : 'bg-sun text-ink'
                  } ${perfect ? 'ring-2 ring-white/60' : ''}`}
                  data-outcome={a.outcome ?? undefined}
                >
                  {a.outcome === 'correct' ? '✓' : a.outcome === 'wrong' ? '✗' : '–'}
                </a>
              </li>
            ))}
          </ol>
        )}
        <p className={`mt-3 text-sm ${perfect ? 'text-white/90' : 'text-ink/70'}`}>
          {t('result.breakdown', {
            correct: session.correct_count,
            wrong: session.wrong_count,
            skipped: session.skipped_count,
            timeout: session.timeout_count,
          })}
        </p>
        {session.mode === 'standard' && (
          <p className={`mt-1 text-sm ${perfect ? 'text-white/90' : 'text-ink/70'}`}>{t('result.credits', { n: signed(session.credits_change) })}</p>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-4">
        <Link href="/jlpt" className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-3 text-sm font-medium text-paper hover:bg-indigo/90">
          {t('result.again')}
        </Link>
        <Link href="/dashboard" className="rounded-xl border border-sand bg-white transition active:scale-[0.97] px-5 py-3 text-sm text-ink/70 hover:border-ink/40">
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
