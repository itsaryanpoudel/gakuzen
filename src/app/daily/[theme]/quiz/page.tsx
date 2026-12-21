import { notFound, redirect } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { isDailyTheme, progressByTheme } from '@/lib/daily/themes'
import { loadDailySettings, loadThemeParts } from '@/lib/daily/load'
import { DailyQuiz } from '@/components/daily/daily-quiz'

export const dynamic = 'force-dynamic'

/** The theme quiz: opens once the whole lesson is read; made from the published words. */
export default async function DailyQuizPage({ params }: { params: { theme: string } }) {
  if (!isDailyTheme(params.theme)) notFound()
  const theme = params.theme
  const { supabase, user } = await requireStudent()
  const [{ parts }, { data }, settings] = await Promise.all([
    loadThemeParts(supabase, theme),
    supabase.rpc('my_daily_progress'),
    loadDailySettings(supabase),
  ])
  const p = progressByTheme(data)[theme]
  if (!p || !p.has_quiz || !p.lesson_done) redirect(`/daily/${theme}`)
  // published words only (an admin's preview never puts drafts in a quiz)
  const items = parts.flatMap((x) => x.items).filter((i) => i.status === 'published')
  return <DailyQuiz lang={getLang()} theme={theme} items={items} passPct={settings.pass_pct} credits={settings.credits_quiz} passedBefore={p.quiz_passed} userId={user.id} />
}
