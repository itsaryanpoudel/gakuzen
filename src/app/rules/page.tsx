import { requireStudent } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { growthLabel } from '@/lib/labels'
import { JLPT_LEVELS, type Growth } from '@/lib/types'

export const dynamic = 'force-dynamic'

/**
 * Quiz rules, credit values and the growth-level table, all read live from
 * the admin settings — so this page updates itself when an admin changes
 * them.
 */
export default async function RulesPage() {
  const { supabase } = await requireStudent()
  const t = getT()

  const [{ data: levels }, { data: rules }, { data: settings }, { data: platform }, { data: summary }] =
    await Promise.all([
      supabase.from('growth_levels').select('level, name, min_lifetime_credits').order('level'),
      supabase.from('credit_rules').select('level, correct_reward, wrong_penalty, skip_penalty'),
      supabase.from('quiz_settings').select('scope, question_count, seconds_per_question, grammar_seconds'),
      supabase.from('platform_settings').select('daily_login_bonus').maybeSingle(),
      supabase.rpc('my_summary'),
    ])

  const ruleBy = new Map((rules ?? []).map((r) => [r.level as string, r]))
  const settingBy = new Map((settings ?? []).map((s) => [s.scope as string, s]))
  const growth = (summary as { growth?: Growth } | null)?.growth
  const myLevel = growth?.level ?? 1
  const myCredits = growth?.lifetime_credits ?? 0
  // Levels were made harder after this student reached their level: they keep it (0017).
  const myLevelMin = (levels ?? []).find((l) => l.level === myLevel)?.min_lifetime_credits ?? 0
  const keptLevel = myCredits < myLevelMin

  /** Correct answers needed to reach `credits` from zero at one JLPT level. */
  const estimate = (credits: number, level: string) => {
    const reward = ruleBy.get(level)?.correct_reward ?? 0
    if (credits === 0) return '0'
    if (reward <= 0) return '—'
    return Math.ceil(credits / reward).toLocaleString('en-US')
  }

  const th = 'py-2 pr-4 text-left text-xs font-normal text-ink/50'
  const td = 'py-2 pr-4'

  return (
    <section className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="font-heading text-3xl text-ink">{t('rules.title')}</h1>

      {/* How quizzes work */}
      <h2 className="mt-10 font-heading text-xl text-ink">{t('rules.quizTitle')}</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-ink/80">
        <li>{t('rules.lock')}</li>
        <li>{t('rules.skip')}</li>
        <li>{t('rules.timeout')}</li>
        <li>{t('rules.grammar')}</li>
        <li>{t('rules.shuffle')}</li>
        <li>{t('rules.notebook')}</li>
      </ul>

      <h3 className="mt-8 text-sm font-medium text-ink">{t('rules.settingsTitle')}</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr className="border-b border-sand">
              <th className={th}>{t('rules.level')}</th>
              <th className={`${th} text-right`}>{t('rules.questions')}</th>
              <th className={`${th} text-right`}>{t('rules.seconds')}</th>
              <th className={`${th} text-right`}>{t('rules.grammarSeconds')}</th>
            </tr>
          </thead>
          <tbody>
            {[...JLPT_LEVELS, 'ALL'].map((scope) => {
              const s = settingBy.get(scope)
              return (
                <tr key={scope} className="border-b border-sand/50">
                  <td className={td}>{scope === 'ALL' ? t('jlpt.allLevels') : `JLPT ${scope}`}</td>
                  <td className={`${td} text-right`}>{s?.question_count ?? '—'}</td>
                  <td className={`${td} text-right`}>{s?.seconds_per_question ?? '—'}</td>
                  <td className={`${td} text-right`}>{s?.grammar_seconds ?? '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Credits */}
      <h2 className="mt-12 font-heading text-xl text-ink">{t('rules.creditsTitle')}</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-ink/80">
        <li>{t('rules.spendable')}</li>
        <li>{t('rules.lifetime')}</li>
        <li>{t('rules.daily', { n: platform?.daily_login_bonus ?? 0 })}</li>
      </ul>
      <div className="mt-4 overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr className="border-b border-sand">
              <th className={th}>{t('rules.level')}</th>
              <th className={`${th} text-right`}>{t('rules.correct')}</th>
              <th className={`${th} text-right`}>{t('rules.wrong')}</th>
              <th className={`${th} text-right`}>{t('rules.skipCol')}</th>
            </tr>
          </thead>
          <tbody>
            {JLPT_LEVELS.map((lv) => {
              const r = ruleBy.get(lv)
              return (
                <tr key={lv} className="border-b border-sand/50">
                  <td className={td}>JLPT {lv}</td>
                  <td className={`${td} text-right text-correct`}>{r ? `+${r.correct_reward}` : '—'}</td>
                  <td className={`${td} text-right text-incorrect`}>{r ? `−${r.wrong_penalty}` : '—'}</td>
                  <td className={`${td} text-right text-ink/70`}>{r ? `−${r.skip_penalty}` : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Growth levels */}
      <h2 className="mt-12 font-heading text-xl text-ink">{t('rules.growthTitle')}</h2>
      <p className="mt-3 text-ink/80">{t('rules.growthIntro')}</p>
      <p className="mt-2 text-sm text-ink/60">{t('rules.yourCredits', { n: myCredits.toLocaleString('en-US') })}</p>
      {keptLevel && (
        <p className="mt-2 rounded-xl bg-indigo/10 px-3 py-2 text-sm text-ink/80" data-testid="kept-level">
          {t('rules.keptLevel', { level: growthLabel(myLevel, growth?.name ?? '', t('rules.level')) })}
        </p>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-sand">
              <th className={th} rowSpan={2}>
                {t('rules.level')}
              </th>
              <th className={`${th} text-right`} rowSpan={2}>
                {t('rules.creditsNeeded')}
              </th>
              <th className={`${th} pb-0 text-center`} colSpan={JLPT_LEVELS.length}>
                {t('rules.estimate')}
              </th>
            </tr>
            <tr className="border-b border-sand">
              {JLPT_LEVELS.map((lv) => (
                <th key={lv} className={`${th} pt-1 text-right`}>
                  {lv}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(levels ?? []).map((l) => {
              const mine = l.level === myLevel
              return (
                <tr key={l.level} className={`border-b border-sand/50 ${mine ? 'bg-indigo/10' : ''}`}>
                  <td className={`${td} ${mine ? 'font-medium text-ink' : 'text-ink/80'}`}>
                    {growthLabel(l.level, l.name, t('rules.level'))}
                    {mine && <span className="ml-2 text-xs text-indigo">← {t('rules.you')}</span>}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{l.min_lifetime_credits.toLocaleString('en-US')}</td>
                  {JLPT_LEVELS.map((lv) => (
                    <td key={lv} className={`${td} text-right tabular-nums text-ink/70`}>
                      {estimate(l.min_lifetime_credits, lv)}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ink/50">{t('rules.estimateNote')}</p>
    </section>
  )
}
