import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { categoryLabel, formatDate, scopeLabel, signed } from '@/lib/labels'
import type { QuizSessionRow } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function HistoryPage() {
  const { supabase, user } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const { data } = await supabase
    .from('quiz_sessions')
    .select('*')
    .eq('user_id', user.id)
    .order('started_at', { ascending: false })
    .limit(100)
  const sessions = (data ?? []) as QuizSessionRow[]

  return (
    <section className="mx-auto max-w-3xl px-5 py-12 lg:max-w-6xl lg:px-6">
      <h1 className="font-heading text-3xl text-ink">{t('history.title')}</h1>
      {sessions.length === 0 ? (
        <p className="mt-6 text-ink/60">{t('history.empty')}</p>
      ) : (
        <ul className="mt-8 border-t border-sand/60 lg:grid lg:grid-cols-2 lg:gap-x-10" data-testid="history-list">
          {sessions.map((s) => (
            <li key={s.id} className="border-b border-sand/60">
              <Link
                href={s.status === 'in_progress' ? `/quiz/${s.id}` : `/history/${s.id}`}
                className="flex items-center justify-between gap-4 py-4 hover:bg-sand/10"
              >
                <div>
                  <p className="text-ink">
                    {s.mode === 'notebook' ? t('nav.notebook') : scopeLabel(s.scope, t)}
                    <span className="text-ink/50"> · {categoryLabel(s.category, t)}</span>
                  </p>
                  <p className="text-xs text-ink/50">{formatDate(s.started_at, lang)}</p>
                </div>
                <div className="text-right text-sm">
                  {s.status === 'completed' ? (
                    <>
                      <p className="font-medium text-ink">
                        {s.correct_count}/{s.question_count}
                      </p>
                      {s.mode === 'standard' && (
                        <p className="text-xs text-ink/50">{t('quiz.credits', { n: signed(s.credits_change) })}</p>
                      )}
                    </>
                  ) : s.status === 'in_progress' ? (
                    <span className="text-indigo">{t('history.inProgress')}</span>
                  ) : (
                    <span className="text-ink/40">{t('history.abandoned')}</span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
