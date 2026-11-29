import { requireAdmin } from '@/lib/auth'
import { QuestionImport } from '@/components/admin/question-import'

export default async function AdminQuestionsPage() {
  const { supabase } = await requireAdmin()
  const [{ data: platform }, { data: counts }] = await Promise.all([
    supabase.from('platform_settings').select('question_source_url').maybeSingle(),
    supabase.from('questions').select('level, category, is_active').eq('section', 'jlpt'),
  ])
  const table = new Map<string, number>()
  let inactive = 0
  for (const q of counts ?? []) {
    if (!q.is_active) {
      inactive++
      continue
    }
    const k = `${q.level}|${q.category}`
    table.set(k, (table.get(k) ?? 0) + 1)
  }

  return (
    <div className="max-w-4xl">
      <h1 className="font-heading text-2xl text-ink">Questions</h1>
      <p className="mt-2 text-sm text-ink/60">
        The JLPT question bank is updated from one Google Sheet. Edit the sheet, then press Update to see exactly what
        will change before applying it. Questions are matched by their ID, so never reuse or change an ID. Questions
        removed from the sheet stop appearing in new quizzes, but past results and Study Notebooks keep them. See
        docs/ADMIN_GUIDE.md for the sheet format.
      </p>

      <div className="mt-6 overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr className="border-b border-sand text-left text-xs text-ink/50">
              <th className="py-2 pr-6">Active questions</th>
              {['N5', 'N4', 'N3', 'N2', 'N1'].map((l) => (
                <th key={l} className="py-2 pr-6 text-right">{l}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {['kanji', 'vocabulary'].map((c) => (
              <tr key={c} className="border-b border-sand/50">
                <td className="py-2 pr-6 capitalize">{c}</td>
                {['N5', 'N4', 'N3', 'N2', 'N1'].map((l) => (
                  <td key={l} className="py-2 pr-6 text-right">{table.get(`${l}|${c}`) ?? 0}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {inactive > 0 && <p className="mt-2 text-xs text-ink/50">{inactive} inactive (removed) question(s) kept for history.</p>}
      </div>

      <div className="mt-8 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-5">
        <QuestionImport savedUrl={platform?.question_source_url ?? ''} />
      </div>
    </div>
  )
}
