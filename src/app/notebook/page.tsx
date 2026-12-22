import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import { furiganaForQuestion } from '@/lib/furigana/server'
import { instructionKey } from '@/lib/labels'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { startNotebookQuizAction } from '@/app/quiz/actions'
import { NotebookCard } from '@/components/notebook-card'
import { JLPT_LEVELS, type NotebookEntry } from '@/lib/types'
import Link from 'next/link'
import { SubmitButton } from '@/components/ui/submit-button'

export const dynamic = 'force-dynamic'

export default async function NotebookPage({
  searchParams,
}: {
  searchParams: { error?: string; level?: string }
}) {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_notebook'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase, user } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const level = JLPT_LEVELS.includes(searchParams.level as never) ? searchParams.level : undefined

  let query = supabase
    .from('notebook_entries')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(300)
  if (level) query = query.eq('level', level)
  const { data } = await query
  const entries = (data ?? []) as NotebookEntry[]

  return (
    <section className="mx-auto max-w-3xl px-5 py-12 lg:max-w-6xl lg:px-6">
      <h1 className="font-heading text-3xl text-ink">{t('notebook.title')}</h1>
      <p className="mt-3 text-sm text-ink/60">{t('notebook.intro')}</p>

      {searchParams.error && (
        <p className="mt-6 rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">
          {searchParams.error}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <nav className="flex flex-wrap gap-2 text-sm">
          {[undefined, ...JLPT_LEVELS].map((l) => (
            <Link
              key={l ?? 'all'}
              href={l ? `/notebook?level=${l}` : '/notebook'}
              className={`rounded-lg border px-3 py-1 ${level === l ? 'border-indigo bg-indigo/10 text-ink' : 'border-sand/60 text-ink/60 hover:text-ink'}`}
            >
              {l ?? t('community.filter.all')}
            </Link>
          ))}
        </nav>
        <form action={startNotebookQuizAction}>
          <SubmitButton
            type="submit"
            className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper hover:bg-indigo/90"
          >
            {t('notebook.practice')}
          </SubmitButton>
        </form>
      </div>

      {entries.length === 0 ? (
        <p className="mt-8 text-ink/60">{t('notebook.empty')}</p>
      ) : (
        <ul className="mt-8 space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0" data-testid="notebook-list">
          {entries.map((e) => (
            <NotebookCard
              key={e.id}
              entry={e}
              explanation={lang === 'ne' ? e.explanation_ne || e.explanation_en : e.explanation_en}
              ruby={furiganaForQuestion({ ...e, options: [e.correct_answer] })}
              labels={{
                show: t('notebook.show'),
                hide: t('notebook.hide'),
                remove: t('notebook.remove'),
                reason: e.reason === 'missed' ? t('notebook.missed') : t('notebook.saved'),
                instruction: t(instructionKey(e.question_type)),
              }}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
