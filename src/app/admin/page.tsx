import { requireAdmin } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { BarChart } from '@/components/admin/bar-chart'

export default async function AdminOverviewPage({ searchParams }: { searchParams: { days?: string } }) {
  const { supabase } = await requireAdmin()
  const days = [7, 30, 90].includes(Number(searchParams.days)) ? Number(searchParams.days) : 30

  const [reports, students, questions, completed] = await Promise.all([
    supabase.rpc('admin_reports', { p_days: days }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('questions').select('id', { count: 'exact', head: true }).eq('is_active', true),
    supabase.from('quiz_sessions').select('id', { count: 'exact', head: true }).eq('status', 'completed'),
  ])
  if (reports.error) return <p className="text-incorrect">{friendlyError(reports.error)}</p>

  const rows = (reports.data ?? []) as { day: string; active_users: number; new_registrations: number; quizzes_completed: number }[]
  const label = (d: string) => d.slice(5)
  const card = (title: string, value: number | null) => (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4">
      <p className="text-xs text-ink/50">{title}</p>
      <p className="mt-1 font-heading text-2xl text-ink">{value ?? '—'}</p>
    </div>
  )

  return (
    <div>
      <h1 className="font-heading text-2xl text-ink">Overview & Reports</h1>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {card('Registered students', students.count)}
        {card('Active questions', questions.count)}
        {card('Quizzes completed (all time)', completed.count)}
        {card('Active today', rows[rows.length - 1] ? Number(rows[rows.length - 1].active_users) : 0)}
      </div>

      <div className="mt-8 flex items-center gap-2 text-sm">
        <span className="text-ink/50">Period:</span>
        {[7, 30, 90].map((d) => (
          <a key={d} href={`/admin?days=${d}`} className={`rounded-lg px-2.5 py-1 ${d === days ? 'bg-indigo text-paper' : 'border border-sand text-ink/70'}`}>
            {d} days
          </a>
        ))}
        <span className="ml-auto text-xs text-ink/40">Days are Japan time (Asia/Tokyo).</span>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <BarChart title="Daily active users" data={rows.map((r) => ({ label: label(r.day), value: Number(r.active_users) }))} />
        <BarChart title="New registrations" data={rows.map((r) => ({ label: label(r.day), value: Number(r.new_registrations) }))} />
        <BarChart title="Quizzes completed" data={rows.map((r) => ({ label: label(r.day), value: Number(r.quizzes_completed) }))} />
      </div>
      <p className="mt-3 text-xs text-ink/40">
        “Active” means the student opened their dashboard that day (the same visit that gives the daily login bonus).
      </p>
    </div>
  )
}
