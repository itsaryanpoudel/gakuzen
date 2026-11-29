import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { formatDate } from '@/lib/labels'
import { Notice } from '@/components/admin/notice'

const PAGE = 50

interface Row {
  id: string
  username: string
  email: string
  first_name: string
  last_name: string
  role: string
  status: string
  created_at: string
  last_sign_in_at: string | null
  completed_quizzes: number
  spendable_credits: number
  lifetime_credits: number
  total_count: number
}

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: { q?: string; page?: string; ok?: string; error?: string }
}) {
  const { supabase } = await requireAdmin()
  const q = (searchParams.q ?? '').trim()
  const page = Math.max(1, Number(searchParams.page) || 1)
  const { data, error } = await supabase.rpc('admin_list_students', {
    p_search: q || null,
    p_limit: PAGE,
    p_offset: (page - 1) * PAGE,
  })
  const rows = (data ?? []) as Row[]
  const total = rows[0] ? Number(rows[0].total_count) : 0
  const pages = Math.max(1, Math.ceil(total / PAGE))

  return (
    <div>
      <h1 className="font-heading text-2xl text-ink">Students</h1>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error ?? (error ? friendlyError(error) : undefined)} />
      </div>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Username, email or name" className="input max-w-sm" />
        <button className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-4 py-2 text-sm text-paper">Find</button>
      </form>
      <p className="mt-3 text-xs text-ink/50">{total} student{total === 1 ? '' : 's'}</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-sand text-left text-xs text-ink/50">
              <th className="py-2 pr-3">Username</th>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Email</th>
              <th className="py-2 pr-3">Joined</th>
              <th className="py-2 pr-3 text-right">Quizzes</th>
              <th className="py-2 pr-3 text-right">Balance</th>
              <th className="py-2 pr-3 text-right">Lifetime</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-sand/50">
                <td className="py-2 pr-3">
                  <Link href={`/admin/students/${r.id}`} className="text-indigo hover:underline">
                    {r.username}
                  </Link>
                  {r.role !== 'student' && <span className="ml-2 text-xs text-vermillion">{r.role}</span>}
                </td>
                <td className="py-2 pr-3 text-ink/80">{`${r.first_name} ${r.last_name}`.trim() || '—'}</td>
                <td className="py-2 pr-3 text-ink/80">{r.email}</td>
                <td className="py-2 pr-3 text-ink/60">{formatDate(r.created_at)}</td>
                <td className="py-2 pr-3 text-right">{r.completed_quizzes}</td>
                <td className="py-2 pr-3 text-right">{r.spendable_credits}</td>
                <td className="py-2 pr-3 text-right">{r.lifetime_credits}</td>
                <td className={`py-2 ${r.status === 'suspended' ? 'text-incorrect' : 'text-ink/60'}`}>{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-4 flex gap-2 text-sm">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={`/admin/students?q=${encodeURIComponent(q)}&page=${p}`} className={`rounded-lg px-2.5 py-1 ${p === page ? 'bg-indigo text-paper' : 'border border-sand'}`}>
              {p}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
