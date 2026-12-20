import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { saveZeroSettingsAction } from '@/app/actions/zero'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'
import { ZERO_BUILT, ZERO_TOTAL } from '@/lib/zero/course'

export const dynamic = 'force-dynamic'

interface Overview {
  settings: { enabled: boolean; max_lesson: number; credits_lesson: number; credits_review: number; credits_grad: number } | null
  started: number
  graduated: number
  signups: { zero: number; jlpt: number; none: number }
  lessons: { lesson: number; passed: number; stuck: number }[]
}
interface StudentRow {
  student_id: string
  username: string
  first_name: string | null
  last_name: string | null
  start_path: string | null
  passed: number
  stars: number
  last_at: string | null
}

// Chart colours (dataviz palette, slots 1 and 2): passed = blue, stuck = orange.
const PASSED = '#257de0'
const STUCK = '#f47230'

/** Admin → Zero Course (migration 0055): on/off, credits, where learners stop, and who is learning. */
export default async function AdminZeroPage({ searchParams }: { searchParams: { ok?: string; error?: string; q?: string } }) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const loc = LOCALES[getLang()]
  const q = (searchParams.q ?? '').trim().slice(0, 60)
  const [ovRes, stRes] = await Promise.all([
    supabase.rpc('admin_zero_overview'),
    supabase.rpc('admin_zero_students', { p_search: q || null, p_limit: 100 }),
  ])
  const ov = (ovRes.data ?? null) as Overview | null
  const s = ov?.settings ?? { enabled: true, max_lesson: ZERO_BUILT, credits_lesson: 2, credits_review: 5, credits_grad: 20 }
  const students = (stRes.data ?? []) as StudentRow[]
  const lessons = (ov?.lessons ?? []).filter((l) => l.lesson <= Math.max(ZERO_BUILT, s.max_lesson))
  const max = Math.max(1, ...lessons.map((l) => l.passed + l.stuck))
  const day = (d: string | null) => (d ? new Date(d).toLocaleDateString(loc, { year: 'numeric', month: 'short', day: 'numeric' }) : '—')
  const pathLabel = (p: string | null) => (p === 'zero' ? '🌱' : p === 'jlpt' ? '🎯' : '—')

  const tile = (label: string, value: number, id: string) => (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid={`azero-${id}`}>
      <p className="text-xs text-ink/60">{label}</p>
      <p className="mt-1 font-heading text-3xl tabular-nums text-ink">{value}</p>
    </div>
  )
  const num = (name: string, label: string, value: number) => (
    <label className="block">
      <span className="mb-1 block text-xs text-ink/60">{label}</span>
      <input type="number" name={name} min={0} max={1000} required defaultValue={value}
        className="input w-28 py-1.5 text-sm tabular-nums" data-testid={`azero-${name}`} />
    </label>
  )

  return (
    <div className="max-w-4xl" data-testid="admin-zero">
      <h1 className="font-heading text-2xl text-ink">🌱 {t('anav.zero')}</h1>
      <p className="mt-1 text-sm text-ink/60">
        {t('azero.intro', { n: ZERO_BUILT, total: ZERO_TOTAL })}{' '}
        <Link href="/zero" className="text-indigo underline">{t('azero.open')}</Link>
      </p>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {ovRes.error ? <Warning>{friendlyError(ovRes.error)}</Warning> : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tile(t('azero.started'), ov?.started ?? 0, 'started')}
        {tile(t('azero.graduated'), ov?.graduated ?? 0, 'graduated')}
        {tile(t('azero.signZero'), ov?.signups.zero ?? 0, 'sign-zero')}
        {tile(t('azero.signJlpt'), ov?.signups.jlpt ?? 0, 'sign-jlpt')}
      </div>
      <p className="mt-2 text-xs text-ink/50">{t('azero.signNone', { n: ov?.signups.none ?? 0 })}</p>

      <form id="settings" action={saveZeroSettingsAction} className="mt-6 space-y-4 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-sand">
        <h2 className="font-heading text-lg text-ink">{t('azero.settings')}</h2>
        <label className="flex items-center gap-3">
          <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="h-5 w-5 accent-indigo" data-testid="azero-enabled" />
          <span>
            <b>{t('azero.enabled')}</b>
            <span className="block text-xs text-ink/60">{t('azero.enabledHelp')}</span>
          </span>
        </label>
        <div className="flex flex-wrap gap-4">
          {num('credits_lesson', t('azero.cLesson'), s.credits_lesson)}
          {num('credits_review', t('azero.cReview'), s.credits_review)}
          {num('credits_grad', t('azero.cGrad'), s.credits_grad)}
        </div>
        <p className="text-xs text-ink/50">{t('azero.creditsHelp')}</p>
        <SubmitButton className="rounded-full bg-indigo px-5 py-2 font-medium text-white" data-testid="azero-save">{t('azero.save')}</SubmitButton>
      </form>

      <section className="mt-6 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-sand" data-testid="azero-chart">
        <h2 className="font-heading text-lg text-ink">{t('azero.where')}</h2>
        <p className="mt-1 text-xs text-ink/60">{t('azero.whereHelp')}</p>
        <div className="mt-3 flex gap-4 text-xs text-ink/70" aria-hidden>
          <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: PASSED }} />{t('azero.passed')}</span>
          <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: STUCK }} />{t('azero.stuck')}</span>
        </div>
        <ul className="mt-3 space-y-1.5">
          {lessons.map((l) => {
            const tip = `${t('zero.lesson', { n: l.lesson })}: ${t('azero.passed')} ${l.passed} · ${t('azero.stuck')} ${l.stuck}`
            return (
              <li key={l.lesson} className="grid grid-cols-[5rem_1fr_4rem] items-center gap-2" title={tip} data-testid={`azero-row-${l.lesson}`}>
                <span className="whitespace-nowrap text-xs tabular-nums text-ink/60">{t('zero.lesson', { n: l.lesson })}</span>
                <span className="flex h-3 items-center gap-[2px]">
                  {l.passed > 0 && <span className="h-full rounded-[4px]" style={{ width: `${(l.passed / max) * 100}%`, background: PASSED }} />}
                  {l.stuck > 0 && <span className="h-full rounded-[4px]" style={{ width: `${(l.stuck / max) * 100}%`, background: STUCK }} />}
                </span>
                <span className="text-right text-xs tabular-nums text-ink/80">
                  {l.passed} <span className="text-ink/40">/</span> {l.stuck}
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="mt-6 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-sand">
        <h2 className="font-heading text-lg text-ink">{t('azero.learners')}</h2>
        <form className="mt-3 flex flex-wrap items-end gap-2" role="search">
          <label className="block min-w-[10rem] flex-1">
            <span className="mb-1 block text-xs text-ink/60">{t('azero.search')}</span>
            <input name="q" defaultValue={q} className="input py-1.5 text-sm" data-testid="azero-q" />
          </label>
          <button className="rounded-xl bg-ink px-4 py-2 text-sm text-paper transition active:scale-[0.97]">{t('azero.find')}</button>
          {q && <Link href="/admin/zero" className="px-2 py-2 text-sm text-indigo hover:underline">{t('azero.clear')}</Link>}
        </form>
        {stRes.error ? <Warning>{friendlyError(stRes.error)}</Warning> : null}
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm" data-testid="azero-students">
            <thead>
              <tr className="border-b border-sand text-left text-xs text-ink/50">
                <th className="py-2 pr-3">{t('azero.colUser')}</th>
                <th className="py-2 pr-3">{t('azero.colPath')}</th>
                <th className="py-2 pr-3 text-right">{t('azero.colPassed')}</th>
                <th className="py-2 pr-3 text-right">⭐</th>
                <th className="py-2">{t('azero.colLast')}</th>
              </tr>
            </thead>
            <tbody>
              {students.map((u) => (
                <tr key={u.student_id} className="border-b border-sand/50">
                  <td className="py-2 pr-3">
                    <Link href={`/admin/students/${u.student_id}`} className="text-indigo hover:underline">{u.username}</Link>
                    <span className="block text-xs text-ink/50">{[u.first_name, u.last_name].filter(Boolean).join(' ')}</span>
                  </td>
                  <td className="py-2 pr-3">{pathLabel(u.start_path)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{u.passed} / {ZERO_TOTAL}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{u.stars}</td>
                  <td className="whitespace-nowrap py-2 text-ink/70">{day(u.last_at)}</td>
                </tr>
              ))}
              {students.length === 0 && (
                <tr><td colSpan={5} className="py-4 text-ink/50">{t('azero.none')}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
