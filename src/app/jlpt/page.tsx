import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { startNotebookQuizAction, startQuizAction } from '@/app/quiz/actions'
import { QUIZ_SCOPES, type QuizScope } from '@/lib/types'
import { SubmitButton } from '@/components/ui/submit-button'

export const dynamic = 'force-dynamic'

export default async function JlptPage({ searchParams }: { searchParams: { error?: string } }) {
  const { supabase, user } = await requireStudent()
  const t = getT()

  const [{ data: settings }, { data: inProgress }] = await Promise.all([
    supabase.from('quiz_settings').select('scope, question_count, seconds_per_question'),
    supabase
      .from('quiz_sessions')
      .select('id, scope')
      .eq('user_id', user.id)
      .eq('status', 'in_progress')
      .limit(1)
      .maybeSingle(),
  ])
  const byScope = new Map((settings ?? []).map((s) => [s.scope as QuizScope, s]))
  // A colour per level so the choice feels friendly and easy to scan.
  const TINT: Record<string, string> = { N5: 'bg-mint', N4: 'bg-sky', N3: 'bg-sun', N2: 'bg-coral', N1: 'bg-grape', ALL: 'bg-indigo' }

  return (
    <section className="mx-auto max-w-2xl px-5 py-12">
      <h1 className="font-heading text-3xl text-ink">{t('jlpt.title')}</h1>

      {searchParams.error && (
        <p className="mt-6 rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">
          {searchParams.error}
        </p>
      )}

      {inProgress && (
        <Link
          href={`/quiz/${inProgress.id}`}
          className="mt-6 block rounded-lg border border-indigo/40 bg-indigo/5 px-4 py-3 text-sm text-indigo hover:bg-indigo/10"
        >
          {t('history.inProgress')} →
        </Link>
      )}

      <form action={startQuizAction} className="mt-8 space-y-10">
        <fieldset>
          <legend className="font-heading text-lg text-ink">{t('jlpt.chooseLevel')}</legend>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {QUIZ_SCOPES.map((scope, i) => {
              const s = byScope.get(scope)
              return (
                <label key={scope} className="cursor-pointer">
                  <input
                    type="radio"
                    name="scope"
                    value={scope}
                    defaultChecked={i === 0}
                    className="peer sr-only"
                  />
                  <span className="block rounded-2xl bg-white px-4 py-4 text-center shadow-sm ring-1 ring-sand transition active:scale-[0.97] peer-checked:bg-indigo/5 peer-checked:ring-2 peer-checked:ring-indigo peer-focus-visible:ring-2 peer-focus-visible:ring-indigo">
                    <span className={`mx-auto mb-2 block h-1.5 w-8 rounded-full ${TINT[scope]}`} aria-hidden />
                    <span className="block font-heading text-xl text-ink">
                      {scope === 'ALL' ? t('jlpt.allLevels') : scope}
                    </span>
                    {s && (
                      <span className="mt-1 block text-xs text-ink/50">
                        {t('jlpt.settings', { count: s.question_count, seconds: s.seconds_per_question })}
                      </span>
                    )}
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-heading text-lg text-ink">{t('jlpt.chooseCategory')}</legend>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {(['kanji', 'vocabulary', 'mixed'] as const).map((category, i) => (
              <label key={category} className="cursor-pointer">
                <input
                  type="radio"
                  name="category"
                  value={category}
                  defaultChecked={i === 0}
                  className="peer sr-only"
                />
                <span className="block rounded-2xl bg-white px-4 py-3 text-center font-medium text-ink shadow-sm ring-1 ring-sand transition active:scale-[0.97] peer-checked:bg-indigo/5 peer-checked:ring-2 peer-checked:ring-indigo peer-focus-visible:ring-2 peer-focus-visible:ring-indigo">
                  {t(category === 'kanji' ? 'jlpt.kanji' : category === 'vocabulary' ? 'jlpt.vocabulary' : 'jlpt.mixed')}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <SubmitButton
          type="submit"
          className="w-full rounded-2xl bg-indigo px-6 py-4 text-lg font-bold text-white shadow-md transition hover:bg-indigo/90 active:scale-[0.97] sm:w-auto"
        >
          {t('jlpt.start')}
        </SubmitButton>
      </form>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-sand/60 pt-6">
        <form action={startNotebookQuizAction}>
          <SubmitButton type="submit" className="text-sm text-indigo hover:underline">
            {t('jlpt.notebookPractice')} →
          </SubmitButton>
        </form>
        <Link href="/rules" className="text-sm text-ink/60 hover:text-ink">
          {t('nav.rules')} →
        </Link>
      </div>
    </section>
  )
}
