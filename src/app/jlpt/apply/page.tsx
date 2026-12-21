import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES, type DictKey } from '@/lib/i18n'
import { applyStatus, loadGuideExam, JLPT_OFFICIAL, JLPT_OFFICIAL_EN, MYJLPT } from '@/lib/jlpt-guide'

export const dynamic = 'force-dynamic'

/**
 * "How to apply for the JLPT": the steps (which do not change) are text;
 * the numbers that change every exam (application period, fee, voucher,
 * results) come from Admin → JLPT Exam Dates (migration 0057). Two tabs:
 * in Japan (MyJLPT) and outside Japan (local organisers).
 */
export default async function JlptApplyPage({ searchParams }: { searchParams: { where?: string } }) {
  const { supabase } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const abroad = searchParams.where === 'abroad'
  const exam = await loadGuideExam(supabase)

  const day = (d: string, withDay = true) =>
    new Date(`${d}T00:00:00+09:00`).toLocaleDateString(LOCALES[lang], {
      timeZone: 'Asia/Tokyo',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      ...(withDay ? { weekday: 'short' } : {}),
    })
  const unknown = <span className="text-ink/45">{t('apply.unknown')}</span>
  const status = exam ? applyStatus(exam) : 'unknown'
  const statusText =
    !exam || status === 'unknown'
      ? t('apply.stUnknown')
      : status === 'open'
        ? t('apply.stOpen', { date: day(exam.applyUntil!, false) })
        : status === 'soon'
          ? t('apply.stSoon', { date: day(exam.applyFrom!, false) })
          : t('apply.stClosed')
  const statusCls =
    status === 'open'
      ? 'bg-correct/10 text-correct ring-correct/30'
      : status === 'soon'
        ? 'bg-sun/15 text-ink ring-sun/40'
        : status === 'closed'
          ? 'bg-incorrect/10 text-incorrect ring-incorrect/30'
          : 'bg-sand/30 text-ink/70 ring-sand'

  const jpSteps = [1, 2, 3, 4, 5, 6, 7]
  const abSteps = [1, 2, 3, 4]
  const stepIcons = abroad ? ['🌏', '💬', '📅', '🎉'] : ['📅', '👤', '✍️', '💴', '📮', '✏️', '🎉']
  const vars = { morning: exam?.morning ?? '09:10', afternoon: exam?.afternoon ?? '15:10' }

  const tab = (on: boolean, href: string, label: string, id: string) => (
    <Link
      href={href}
      replace
      scroll={false}
      className={`flex-1 rounded-xl py-2.5 text-center text-sm font-semibold transition ${on ? 'bg-white text-indigo shadow-sm' : 'text-ink/60 hover:text-ink'}`}
      aria-current={on ? 'page' : undefined}
      data-testid={id}
    >
      {label}
    </Link>
  )

  const row = (label: string, value: React.ReactNode, id: string) => (
    <div className="flex items-start justify-between gap-3 border-t border-sand/50 py-2.5 first:border-t-0" data-testid={id}>
      <dt className="shrink-0 text-sm text-ink/60">{label}</dt>
      <dd className="text-right text-sm font-semibold text-ink">{value}</dd>
    </div>
  )

  return (
    <section className="mx-auto max-w-2xl px-4 py-5 sm:px-5 sm:py-10" data-testid="jlpt-apply">
      <Link href="/jlpt" className="text-sm text-indigo hover:underline">
        ← {t('apply.back')}
      </Link>
      <h1 className="mt-3 font-heading text-2xl text-ink sm:text-3xl">📝 {t('apply.title')}</h1>
      <p className="mt-1 text-sm text-ink/65">{t('apply.intro')}</p>

      <div className="mt-5 flex gap-1 rounded-2xl bg-sand/40 p-1" role="tablist">
        {tab(!abroad, '/jlpt/apply', `🗾 ${t('apply.tabJapan')}`, 'apply-tab-japan')}
        {tab(abroad, '/jlpt/apply?where=abroad', `🌏 ${t('apply.tabAbroad')}`, 'apply-tab-abroad')}
      </div>

      {!abroad && exam && (
        <div className="mt-5 animate-fade-in rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-5" data-testid="apply-next">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo/70">{t('apply.next')}</p>
          <p className="mt-1 font-heading text-xl text-ink" data-testid="apply-exam-date">
            {day(exam.date)} {exam.estimated && <span className="text-sm text-sun">{t('apply.estimated')}</span>}
          </p>
          <p className={`mt-3 rounded-xl px-3 py-2 text-sm font-semibold ring-1 ${statusCls}`} data-testid="apply-status" data-status={status}>
            {statusText}
          </p>
          <dl className="mt-3">
            {row(
              t('apply.period'),
              exam.applyFrom && exam.applyUntil ? t('apply.range', { from: day(exam.applyFrom, false), until: day(exam.applyUntil, false) }) : unknown,
              'apply-period',
            )}
            {row(t('apply.fee'), exam.feeYen != null ? t('apply.yen', { n: exam.feeYen.toLocaleString(LOCALES[lang]) }) : unknown, 'apply-fee')}
            {row(t('apply.voucher'), exam.voucherFrom ? t('apply.around', { date: day(exam.voucherFrom, false) }) : unknown, 'apply-voucher')}
            {row(t('apply.results'), exam.resultsFrom ? t('apply.from', { date: day(exam.resultsFrom, false) }) : unknown, 'apply-results')}
          </dl>
          {exam.note && (
            <p className="mt-3 rounded-xl bg-indigo/5 px-3 py-2 text-sm text-ink/80" data-testid="apply-note">
              <span className="font-semibold text-indigo">{t('apply.adminNote')}:</span> {exam.note}
            </p>
          )}
        </div>
      )}

      {abroad && (
        <p className="mt-5 animate-fade-in rounded-2xl bg-sun/10 px-4 py-3 text-sm text-ink/80 ring-1 ring-sun/30" data-testid="apply-abroad-note">
          {t('apply.abroadDates')}
        </p>
      )}

      <h2 className="mt-7 font-heading text-lg text-ink">{t('apply.steps')}</h2>
      <ol className="relative mt-3 space-y-3" data-testid="apply-steps">
        <span aria-hidden className="absolute bottom-4 left-[1.15rem] top-4 w-0.5 bg-indigo/15" />
        {(abroad ? abSteps : jpSteps).map((n, i) => {
          const key = `apply.${abroad ? 'ab' : 'jp'}${n}` as const
          return (
            <li
              key={key}
              className="relative flex animate-slide-in gap-3"
              style={{ animationDelay: `${i * 70}ms` }}
              data-testid="apply-step"
            >
              <span className="z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo text-sm font-bold text-white shadow-sm ring-4 ring-paper">
                {n}
              </span>
              <div className="min-w-0 flex-1 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-sand">
                <p className="font-semibold text-ink">
                  <span aria-hidden className="mr-1">{stepIcons[i]}</span>
                  {t(`${key}.t` as DictKey)}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink/75">{t(`${key}.b` as DictKey, vars)}</p>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="mt-7 rounded-2xl bg-incorrect/5 p-4 ring-1 ring-incorrect/20" data-testid="apply-caution">
        <p className="text-sm font-semibold text-ink">⚠️ {t('apply.caution')}</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <a
            href={lang === 'ja' ? JLPT_OFFICIAL : JLPT_OFFICIAL_EN}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-indigo px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm active:scale-[0.98]"
            data-testid="apply-official"
          >
            🔗 {t('apply.official')}
          </a>
          {!abroad && (
            <a
              href={MYJLPT}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-white px-4 py-2.5 text-center text-sm font-semibold text-indigo ring-1 ring-indigo/30 active:scale-[0.98]"
              data-testid="apply-myjlpt"
            >
              🔗 {t('apply.myjlpt')}
            </a>
          )}
        </div>
      </div>
    </section>
  )
}
