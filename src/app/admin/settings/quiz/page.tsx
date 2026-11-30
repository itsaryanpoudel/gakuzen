import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { saveQuizSettingsAction } from '@/app/admin/actions'
import { SubmitButton } from '@/components/ui/submit-button'

const SCOPES = ['N5', 'N4', 'N3', 'N2', 'N1', 'ALL']

export default async function QuizSettingsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const { data } = await supabase.from('quiz_settings').select('*')
  const by = new Map((data ?? []).map((r) => [r.scope, r]))

  return (
    <div className="max-w-2xl">
      <h1 className="font-heading text-2xl text-ink">Quiz Settings</h1>
      <p className="mt-2 text-sm text-ink/60">
        Number of questions and seconds per question for each level. Sentence questions (grammar, and vocabulary
        &ldquo;which word fits the sentence?&rdquo;) have their own, longer time — also inside Mixed quizzes. Changes apply to quizzes started after saving — quizzes already in progress keep
        their original settings.
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>
      <form action={saveQuizSettingsAction} className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-sand text-left text-xs text-ink/50">
              <th className="py-2">Level</th>
              <th className="py-2">Questions per quiz</th>
              <th className="py-2">Seconds per question</th>
              <th className="py-2">Sentence seconds</th>
            </tr>
          </thead>
          <tbody>
            {SCOPES.map((scope) => (
              <tr key={scope} className="border-b border-sand/50">
                <td className="py-2 pr-4 font-medium text-ink">{scope === 'ALL' ? 'All Levels' : `JLPT ${scope}`}</td>
                <td className="py-2 pr-4">
                  <input name={`${scope}_count`} type="number" min={1} max={100} required defaultValue={by.get(scope)?.question_count ?? 10} className="input w-28" />
                </td>
                <td className="py-2 pr-4">
                  <input name={`${scope}_seconds`} type="number" min={3} max={600} required defaultValue={by.get(scope)?.seconds_per_question ?? 15} className="input w-28" />
                </td>
                <td className="py-2">
                  <input name={`${scope}_grammar_seconds`} type="number" min={3} max={600} required defaultValue={by.get(scope)?.grammar_seconds ?? 30} className="input w-28" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <SubmitButton className="mt-6 rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper">Save quiz settings</SubmitButton>
      </form>
    </div>
  )
}
