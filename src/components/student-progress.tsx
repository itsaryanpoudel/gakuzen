import Link from 'next/link'
import { formatDate, growthLabel, scopeLabel, categoryLabel, signed } from '@/lib/labels'
import type { Lang, T } from '@/lib/i18n'
import type { Growth, NotebookEntry, QuizSessionRow } from '@/lib/types'
import { JLPT_LEVELS } from '@/lib/types'

/**
 * A student's progress (used by the teacher view). Shows growth level,
 * credits, quiz stats, JLPT progress, score distribution, quiz history and
 * Study Notebook.
 */
export function StudentProgress({
  t,
  lang,
  growth,
  spendable,
  sessions,
  notebook,
  quizHref,
}: {
  t: T
  lang: Lang
  growth: Growth
  spendable: number
  sessions: QuizSessionRow[]
  notebook: NotebookEntry[]
  quizHref: (sessionId: string) => string
}) {
  const completed = sessions.filter((s) => s.status === 'completed' && s.mode === 'standard')
  const pct = (s: QuizSessionRow) => (100 * s.correct_count) / Math.max(1, s.question_count)
  const avg = completed.length ? Math.round((10 * completed.reduce((a, s) => a + pct(s), 0)) / completed.length) / 10 : null
  const best = completed.length ? Math.round(10 * Math.max(...completed.map(pct))) / 10 : null
  const dist = new Map<string, number>()
  for (const s of completed) dist.set(`${s.correct_count}/${s.question_count}`, (dist.get(`${s.correct_count}/${s.question_count}`) ?? 0) + 1)
  const ratio = (k: string) => {
    const [a, b] = k.split('/').map(Number)
    return b ? a / b + b / 1e6 : 0
  }

  const card = (label: string, value: string | number) => (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4">
      <p className="text-xs text-ink/50">{label}</p>
      <p className="mt-1 font-heading text-2xl text-ink">{value}</p>
    </div>
  )

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="col-span-2 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4">
          <p className="text-xs text-ink/50">{t('dash.growthLevel')}</p>
          <p className="mt-1 font-heading text-xl text-ink">{growthLabel(growth.level, growth.name, t('rules.level'))}</p>
        </div>
        {card(t('teacher.balance'), spendable)}
        {card(t('teacher.lifetime'), growth.lifetime_credits ?? 0)}
        {card(t('teacher.quizzes'), completed.length)}
        {card(t('teacher.average'), avg != null ? `${avg}%` : '—')}
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="font-heading text-lg text-ink">{t('section.jlpt')}</h2>
          <ul className="mt-3 grid grid-cols-3 gap-2 text-sm">
            {[...JLPT_LEVELS, 'ALL'].map((lv) => {
              const list = completed.filter((s) => s.scope === lv)
              const a = list.length ? Math.round(list.reduce((x, s) => x + pct(s), 0) / list.length) : null
              return (
                <li key={lv} className="rounded-lg bg-sand/20 px-3 py-2">
                  <p className="text-xs text-ink/50">{lv === 'ALL' ? t('jlpt.allLevels') : lv}</p>
                  <p className="text-ink">{list.length ? `${list.length} · ${a}%` : '—'}</p>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-sm text-ink/60">
            {t('teacher.best')}: {best != null ? `${best}%` : '—'}
          </p>
        </div>
        <div>
          <h2 className="font-heading text-lg text-ink">{t('profile.distribution')}</h2>
          {dist.size === 0 ? (
            <p className="mt-3 text-sm text-ink/60">{t('teacher.empty')}</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm">
              {Array.from(dist.entries())
                .sort((a, b) => ratio(b[0]) - ratio(a[0]))
                .map(([k, n]) => (
                  <li key={k}>
                    <span className="inline-block w-14 tabular-nums">{k}</span> {t('profile.times', { n })}
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>

      <h2 className="mt-10 font-heading text-lg text-ink">{t('teacher.history')}</h2>
      {sessions.length === 0 ? (
        <p className="mt-3 text-sm text-ink/60">{t('teacher.empty')}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-sand text-left text-xs text-ink/50">
                <th className="py-2 pr-3">{t('teacher.date')}</th>
                <th className="py-2 pr-3">{t('teacher.quiz')}</th>
                <th className="py-2 pr-3">{t('teacher.status')}</th>
                <th className="py-2 pr-3 text-right">{t('teacher.score')}</th>
                <th className="py-2 pr-3 text-right">{t('teacher.breakdown')}</th>
                <th className="py-2 text-right">{t('rules.creditsTitle')}</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className="border-b border-sand/50">
                  <td className="py-2 pr-3 text-ink/60">{formatDate(s.started_at, lang)}</td>
                  <td className="py-2 pr-3">
                    <Link href={quizHref(s.id)} className="text-indigo hover:underline">
                      {s.mode === 'notebook' ? t('nav.notebook') : `${scopeLabel(s.scope, t)} · ${categoryLabel(s.category, t)}`}
                    </Link>
                  </td>
                  <td className="py-2 pr-3 text-ink/60">{t(`teacher.status.${s.status}`)}</td>
                  <td className="py-2 pr-3 text-right">
                    {s.correct_count}/{s.question_count}
                  </td>
                  <td className="py-2 pr-3 text-right text-ink/60">
                    {s.correct_count} / {s.wrong_count} / {s.skipped_count} / {s.timeout_count}
                  </td>
                  <td className="py-2 text-right">{signed(s.credits_change)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mt-10 font-heading text-lg text-ink">
        {t('nav.notebook')} <span className="text-base text-ink/50">({notebook.length})</span>
      </h2>
      {notebook.length === 0 ? (
        <p className="mt-3 text-sm text-ink/60">{t('teacher.empty')}</p>
      ) : (
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {notebook.map((n) => (
            <li key={n.id} className="rounded-lg bg-sand/15 px-3 py-2">
              <span lang="ja" className="font-heading text-base">
                {n.prompt}
              </span>{' '}
              → {n.correct_answer}
              <span className="ml-2 text-xs text-ink/50">
                {n.level} · {n.reason === 'missed' ? t('notebook.missed') : t('notebook.saved')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
