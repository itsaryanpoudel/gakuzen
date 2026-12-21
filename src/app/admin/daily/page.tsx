import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { adminDailySettingsAction } from '@/app/actions/daily'
import { getT } from '@/lib/i18n-server'
import type { DictKey } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'
import { DAILY_THEMES, THEME_EMOJI, type DailyTheme } from '@/lib/daily/themes'
import { loadDailySettings } from '@/lib/daily/load'

export const dynamic = 'force-dynamic'

interface Row {
  theme: DailyTheme
  drafts: number
  published: number
  started: number
  lesson_done: number
  quiz_passed: number
}

/** Admin → Daily life (migration 0058): review drafts per theme, credits and the pass mark. */
export default async function AdminDailyPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const [ov, s] = await Promise.all([supabase.rpc('admin_daily_overview'), loadDailySettings(supabase)])
  const rows = new Map(((ov.data ?? []) as Row[]).map((r) => [r.theme, r]))
  const num = (name: string, label: string, value: number, min: number, max: number) => (
    <label className="block">
      <span className="mb-1 block text-xs text-ink/60">{label}</span>
      <input type="number" name={name} min={min} max={max} required defaultValue={value} className="input w-28 py-1.5 text-sm tabular-nums" data-testid={`adaily-${name}`} />
    </label>
  )

  return (
    <div className="max-w-4xl" data-testid="admin-daily">
      <h1 className="font-heading text-2xl text-ink">🏯 {t('anav.daily')}</h1>
      <p className="mt-1 text-sm text-ink/60">
        {t('adaily.intro')}{' '}
        <Link href="/daily" className="text-indigo underline">
          {t('adaily.open')}
        </Link>
      </p>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {ov.error ? <Warning>{friendlyError(ov.error)}</Warning> : null}
      </div>

      <section className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-sand">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-ink/55">
            <tr className="border-b border-sand">
              <th className="px-4 py-2.5 font-medium">{t('adaily.theme')}</th>
              <th className="px-2 py-2.5 text-right font-medium">{t('adaily.drafts')}</th>
              <th className="px-2 py-2.5 text-right font-medium">{t('adaily.published')}</th>
              <th className="px-2 py-2.5 text-right font-medium">{t('adaily.started')}</th>
              <th className="px-2 py-2.5 text-right font-medium">{t('adaily.lessonDone')}</th>
              <th className="px-2 py-2.5 text-right font-medium">{t('adaily.quizPassed')}</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {DAILY_THEMES.map((th, i) => {
              const r = rows.get(th)
              return (
                <tr key={th} className="border-b border-sand/60 last:border-0" data-testid={`adaily-row-${th}`}>
                  <td className="px-4 py-2.5">
                    <span className="mr-1.5" aria-hidden>
                      {THEME_EMOJI[th]}
                    </span>
                    <span className="text-ink/45">{i + 1}.</span> {t(`daily.theme.${th}` as DictKey)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {r?.drafts ? <span className="rounded-md bg-sun/40 px-1.5 font-semibold text-ink">{r.drafts}</span> : <span className="text-ink/35">0</span>}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{r?.published ?? 0}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{r?.started ?? 0}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{r?.lesson_done ?? 0}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{th === 'food' ? '—' : (r?.quiz_passed ?? 0)}</td>
                  <td className="px-4 py-2.5 text-right">
                    {(r?.drafts ?? 0) + (r?.published ?? 0) > 0 ? (
                      <Link href={`/admin/daily/${th}`} className="whitespace-nowrap font-semibold text-indigo hover:underline" data-testid={`adaily-review-${th}`}>
                        {t('adaily.review')} →
                      </Link>
                    ) : (
                      <span className="text-xs text-ink/40">{t('adaily.noContent')}</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
      <p className="mt-2 text-xs text-ink/50">{t('adaily.draftHelp')}</p>

      <form action={adminDailySettingsAction} className="mt-6 space-y-4 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-sand">
        <h2 className="font-heading text-lg text-ink">{t('adaily.settings')}</h2>
        <div className="flex flex-wrap gap-4">
          {num('credits_lesson', t('adaily.cLesson'), s.credits_lesson, 0, 1000)}
          {num('credits_quiz', t('adaily.cQuiz'), s.credits_quiz, 0, 1000)}
          {num('pass_pct', t('adaily.pass'), s.pass_pct, 10, 100)}
        </div>
        <p className="text-xs text-ink/50">{t('adaily.creditsHelp')}</p>
        <SubmitButton className="rounded-full bg-indigo px-5 py-2 font-medium text-white" data-testid="adaily-save">
          {t('adaily.save')}
        </SubmitButton>
      </form>
    </div>
  )
}
