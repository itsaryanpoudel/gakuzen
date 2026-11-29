import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { formatDate, growthLabel } from '@/lib/labels'
import { Notice } from '@/components/admin/notice'
import { adminAddToClassAction, adminDeleteClassAction, adminRemoveFromClassAction } from '@/app/admin/actions'
import { SubmitButton } from '@/components/ui/submit-button'

interface Row {
  student_id: string
  username: string
  first_name: string
  last_name: string
  email: string
  level: number
  level_name: string
  spendable_credits: number
  lifetime_credits: number
  completed_quizzes: number
  average_percent: number | null
  joined_at: string
}

export default async function AdminClassPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { ok?: string; error?: string }
}) {
  const { supabase } = await requireAdmin()
  const { data: info, error } = await supabase.rpc('teacher_class_info', { p_class: params.id })
  if (error || !info) notFound()
  const cls = info as { id: string; name: string; code: string; teacher_username: string }
  const { data } = await supabase.rpc('teacher_class_students', { p_class: cls.id })
  const students = (data ?? []) as Row[]

  return (
    <div>
      <Link href="/admin/classes" className="text-sm text-ink/50 hover:text-ink">
        ← Classes
      </Link>
      <h1 className="mt-2 font-heading text-2xl text-ink">{cls.name}</h1>
      <p className="mt-1 text-sm text-ink/60">
        Teacher: {cls.teacher_username} · Code: <span className="font-mono tracking-widest text-ink">{cls.code}</span>
      </p>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      <form action={adminAddToClassAction} className="flex max-w-lg items-end gap-3">
        <input type="hidden" name="id" value={cls.id} />
        <label className="block flex-1">
          <span className="mb-1 block text-xs text-ink/60">Add a student by username</span>
          <input name="username" required className="input" placeholder="aryan_poudel" />
        </label>
        <SubmitButton className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-4 py-2 text-sm text-paper">Add</SubmitButton>
      </form>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-sand text-left text-xs text-ink/50">
              <th className="py-2 pr-3">Student</th>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Email</th>
              <th className="py-2 pr-3">Level</th>
              <th className="py-2 pr-3 text-right">Quizzes</th>
              <th className="py-2 pr-3 text-right">Average</th>
              <th className="py-2 pr-3">In class since</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.student_id} className="border-b border-sand/50">
                <td className="py-2 pr-3">
                  <Link href={`/admin/students/${s.student_id}`} className="text-indigo hover:underline">
                    {s.username}
                  </Link>
                </td>
                <td className="py-2 pr-3">{`${s.first_name} ${s.last_name}`.trim() || '—'}</td>
                <td className="py-2 pr-3 text-ink/70">{s.email}</td>
                <td className="py-2 pr-3">{growthLabel(s.level, s.level_name)}</td>
                <td className="py-2 pr-3 text-right">{s.completed_quizzes}</td>
                <td className="py-2 pr-3 text-right">{s.average_percent != null ? `${s.average_percent}%` : '—'}</td>
                <td className="py-2 pr-3 text-ink/60">{formatDate(s.joined_at)}</td>
                <td className="py-2 text-right">
                  <form action={adminRemoveFromClassAction}>
                    <input type="hidden" name="id" value={cls.id} />
                    <input type="hidden" name="student" value={s.student_id} />
                    <SubmitButton className="text-xs text-ink/40 hover:text-incorrect">Remove</SubmitButton>
                  </form>
                </td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan={8} className="py-3 text-ink/50">No students in this class.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <form action={adminDeleteClassAction} className="mt-10 max-w-lg rounded-lg border border-incorrect/40 p-4">
        <input type="hidden" name="id" value={cls.id} />
        <label className="flex items-start gap-2 text-sm text-ink/70">
          <input type="checkbox" name="confirm" required className="mt-1 accent-incorrect" />
          Delete this class and its student list (students’ own data is kept).
        </label>
        <SubmitButton className="mt-3 rounded-lg border border-incorrect px-4 py-2 text-sm text-incorrect">Delete class</SubmitButton>
      </form>
    </div>
  )
}
