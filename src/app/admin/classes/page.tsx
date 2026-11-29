import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { formatDate } from '@/lib/labels'
import { Notice } from '@/components/admin/notice'
import { adminCreateClassAction } from '@/app/admin/actions'
import { SubmitButton } from '@/components/ui/submit-button'

interface ClassRow {
  id: string
  name: string
  code: string
  teacher_id: string
  teacher_username: string
  members: number
  created_at: string
}

export default async function AdminClassesPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const [{ data }, { data: teachers }] = await Promise.all([
    supabase.rpc('admin_list_classes'),
    supabase.from('profiles').select('id, username, role').in('role', ['teacher', 'admin']).order('username'),
  ])
  const classes = (data ?? []) as ClassRow[]

  return (
    <div>
      <h1 className="font-heading text-2xl text-ink">Classes</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink/60">
        Teachers can see the progress, name, email, level and credits of the students in their own classes — nothing
        else, and they can’t change anything. Students join with the class code (Settings → My classes), or you can add
        them here. To make someone a teacher, open them in Students and change their role.
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      <form action={adminCreateClassAction} className="grid max-w-2xl gap-3 rounded-lg bg-sand/15 p-4 sm:grid-cols-5 sm:items-end">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs text-ink/60">Teacher</span>
          <select name="teacher" required className="input" defaultValue="">
            <option value="" disabled>
              Choose…
            </option>
            {(teachers ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.username} {t.role === 'admin' ? '(admin)' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs text-ink/60">Class name</span>
          <input name="name" required maxLength={80} className="input" />
        </label>
        <SubmitButton className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-4 py-2 text-sm text-paper">Create class</SubmitButton>
      </form>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-sand text-left text-xs text-ink/50">
              <th className="py-2 pr-3">Class</th>
              <th className="py-2 pr-3">Teacher</th>
              <th className="py-2 pr-3">Code</th>
              <th className="py-2 pr-3 text-right">Students</th>
              <th className="py-2">Created</th>
            </tr>
          </thead>
          <tbody>
            {classes.map((c) => (
              <tr key={c.id} className="border-b border-sand/50">
                <td className="py-2 pr-3">
                  <Link href={`/admin/classes/${c.id}`} className="text-indigo hover:underline">
                    {c.name}
                  </Link>
                </td>
                <td className="py-2 pr-3">
                  <Link href={`/admin/students/${c.teacher_id}`} className="hover:underline">
                    {c.teacher_username}
                  </Link>
                </td>
                <td className="py-2 pr-3 font-mono tracking-widest">{c.code}</td>
                <td className="py-2 pr-3 text-right">{c.members}</td>
                <td className="py-2 text-ink/60">{formatDate(c.created_at)}</td>
              </tr>
            ))}
            {classes.length === 0 && (
              <tr>
                <td colSpan={5} className="py-3 text-ink/50">No classes yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
