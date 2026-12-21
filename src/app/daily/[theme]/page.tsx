import { notFound } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { isDailyTheme, progressByTheme } from '@/lib/daily/themes'
import { loadDailySettings, loadThemeParts } from '@/lib/daily/load'
import { DailyLesson } from '@/components/daily/daily-lesson'

export const dynamic = 'force-dynamic'

export default async function DailyThemePage({ params }: { params: { theme: string } }) {
  if (!isDailyTheme(params.theme)) notFound()
  const theme = params.theme
  const { supabase, user, profile } = await requireStudent()
  const t = getT()
  const [{ parts, error }, { data }, settings, mine] = await Promise.all([
    loadThemeParts(supabase, theme),
    supabase.rpc('my_daily_progress'),
    loadDailySettings(supabase),
    supabase.from('daily_progress').select('read_parts').eq('user_id', user.id).eq('theme', theme).maybeSingle<{ read_parts: string[] }>(),
  ])
  if (error) {
    return (
      <section className="mx-auto max-w-md px-4 py-10">
        <p className="rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">{t('err.not_set_up')}</p>
      </section>
    )
  }
  const p = progressByTheme(data)[theme]
  return (
    <DailyLesson
      lang={getLang()}
      theme={theme}
      parts={parts}
      hasQuiz={p?.has_quiz ?? theme !== 'food'}
      initialRead={mine.data?.read_parts ?? []}
      progress={p ?? null}
      isAdmin={profile.role === 'admin'}
      credits={settings.credits_lesson}
      userId={user.id}
    />
  )
}
