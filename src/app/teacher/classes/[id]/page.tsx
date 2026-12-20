import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireTeacher } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { formatDate, growthLabel } from '@/lib/labels'
import { Notice } from '@/components/admin/notice'
import { deleteClassAction, newClassCodeAction, removeStudentAction, renameClassAction } from '../../actions'
import { SubmitButton } from '@/components/ui/submit-button'

import { ZERO_TOTAL } from '@/lib/zero/course'

export const dynamic = 'force-dynamic'

interface Row {
  student_id: string
  username: string
  first_name: string
  last_name: string
  email: string
  status: string
  level: number
  level_name: string
  spendable_credits: number
  lifetime_credits: number
  completed_quizzes: number
  average_percent: number | null
  last_quiz_at: string | null
}

export default async function TeacherClassPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { ok?: string; error?: string }
}) {
  const { supabase } = await requireTeacher()
  const t = getT()
  const lang = getLang()
  const { data: info, error } = await supabase.rpc('teacher_class_info', { p_class: params.id })
  if (error || !info) notFound()
  const cls = info as { id: string; name: string; code: string }
  const [{ data }, zeroRes] = await Promise.all([
    supabase.rpc('teacher_class_students', { p_class: cls.id }),
    supabase.rpc('teacher_class_zero', { p_class: cls.id }), // Japanese Zero Course (0055); column hidden without it
  ])
  const students = (data ?? []) as Row[]
  const zero = zeroRes.error
    ? null
    : new Map(((zeroRes.data ?? []) as { student_id: string; passed: number; stars: number }[]).map((z) => [z.student_id, z]))

  return (
    <section className="mx-auto max-w-6xl px-5 py-10">
      <Link href="/teacher" className="text-sm text-ink/50 hover:text-ink">
        {t('teacher.back')}
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl text-ink">{cls.name}</h1>
        <Link
          href={`/teacher/messages/new?class=${cls.id}`}
          className="rounded-xl bg-vermillion px-4 py-2 text-sm font-medium text-white shadow-sm transition active:scale-[0.97]"
        >
          {t('msg.sendToClass')}
        </Link>
      </div>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      <div className="flex flex-wrap items-center gap-6 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-5">
        <div>
          <p className="text-xs text-ink/50">{t('teacher.code')}</p>
          <p lang="en" className="font-mono text-3xl tracking-[0.3em] text-ink">{cls.code}</p>
        </div>
        <p className="max-w-sm text-sm text-ink/60">{t('teacher.shareHow')}</p>
      </div>

      <h2 className="mt-10 font-heading text-xl text-ink">
        {t('teacher.students')} <span className="text-base text-ink/50">({students.length})</span>
      </h2>
      {students.length === 0 ? (
        <p className="mt-4 text-ink/60">{t('teacher.noStudents')}</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[880px] text-sm">
            <thead>
              <tr className="border-b border-sand text-left text-xs text-ink/50">
                <th className="py-2 pr-3">{t('teacher.name')}</th>
                <th className="py-2 pr-3">{t('community.username')}</th>
                <th className="py-2 pr-3">{t('teacher.email')}</th>
                <th className="py-2 pr-3">{t('teacher.level')}</th>
                <th className="py-2 pr-3 text-right">{t('teacher.credits')}</th>
                <th className="py-2 pr-3 text-right">{t('teacher.quizzes')}</th>
                <th className="py-2 pr-3 text-right">{t('teacher.average')}</th>
                <th className="py-2 pr-3">{t('teacher.lastQuiz')}</th>
                {zero && <th className="py-2 pr-3">🌱 {t('teacher.zero')}</th>}
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.student_id} className="border-b border-sand/50">
                  <td className="py-2 pr-3">
                    <Link href={`/teacher/students/${s.student_id}`} className="text-indigo hover:underline">
                      {`${s.first_name} ${s.last_name}`.trim() || s.username}
                    </Link>
                    {s.status === 'suspended' && <span className="ml-2 text-xs text-incorrect">{t('teacher.suspended')}</span>}
                  </td>
                  <td className="py-2 pr-3 text-ink/70">{s.username}</td>
                  <td className="py-2 pr-3 break-all text-ink/70">{s.email}</td>
                  <td className="py-2 pr-3 text-ink/80">{growthLabel(s.level, s.level_name, t('rules.level'))}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {s.spendable_credits} / {s.lifetime_credits}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{s.completed_quizzes}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{s.average_percent != null ? `${s.average_percent}%` : '—'}</td>
                  <td className="py-2 pr-3 text-ink/60">{s.last_quiz_at ? formatDate(s.last_quiz_at, lang) : '—'}</td>
                  {zero && (
                    <td className="whitespace-nowrap py-2 pr-3 text-ink/70" data-testid="teacher-zero">
                      {zero.get(s.student_id)?.passed
                        ? t('teacher.zeroCell', { n: zero.get(s.student_id)?.passed ?? 0, total: ZERO_TOTAL, stars: zero.get(s.student_id)?.stars ?? 0 })
                        : '—'}
                    </td>
                  )}
                  <td className="py-2 text-right">
                    <form action={removeStudentAction}>
                      <input type="hidden" name="id" value={cls.id} />
                      <input type="hidden" name="student" value={s.student_id} />
                      <SubmitButton className="text-xs text-ink/40 hover:text-incorrect">{t('teacher.remove')}</SubmitButton>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        <form action={renameClassAction} className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4">
          <input type="hidden" name="id" value={cls.id} />
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">{t('teacher.rename')}</span>
            <input name="name" required maxLength={80} defaultValue={cls.name} className="input" />
          </label>
          <SubmitButton className="mt-3 rounded-lg border border-indigo px-4 py-2 text-sm text-indigo">{t('teacher.rename')}</SubmitButton>
        </form>
        <form action={newClassCodeAction} className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4">
          <input type="hidden" name="id" value={cls.id} />
          <p className="text-sm text-ink/70">{t('teacher.newCodeHelp')}</p>
          <SubmitButton className="mt-3 rounded-lg border border-indigo px-4 py-2 text-sm text-indigo">{t('teacher.newCode')}</SubmitButton>
        </form>
        <form action={deleteClassAction} className="rounded-lg border border-incorrect/40 p-4">
          <input type="hidden" name="id" value={cls.id} />
          <label className="flex items-start gap-2 text-sm text-ink/70">
            <input type="checkbox" name="confirm" required className="mt-1 accent-incorrect" />
            {t('teacher.deleteConfirm')}
          </label>
          <SubmitButton className="mt-3 rounded-lg border border-incorrect px-4 py-2 text-sm text-incorrect">{t('teacher.deleteClass')}</SubmitButton>
        </form>
      </div>
    </section>
  )
}
