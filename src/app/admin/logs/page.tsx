import { requireAdmin } from '@/lib/auth'

interface Log {
  id: number
  admin_username: string | null
  action: string
  target_user_id: string | null
  target_username: string | null
  reason: string | null
  details: Record<string, unknown>
  created_at: string
}

export default async function AdminLogsPage() {
  const { supabase } = await requireAdmin()
  const { data } = await supabase.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(300)
  const logs = (data ?? []) as Log[]

  return (
    <div>
      <h1 className="font-heading text-2xl text-ink">Admin Log</h1>
      <p className="mt-2 text-sm text-ink/60">Every administrator change: who, when, what and why. Entries cannot be edited or deleted from the site.</p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-sand text-left text-xs text-ink/50">
              <th className="py-2 pr-3">When (Japan time)</th>
              <th className="py-2 pr-3">Admin</th>
              <th className="py-2 pr-3">Action</th>
              <th className="py-2 pr-3">Student</th>
              <th className="py-2 pr-3">Reason</th>
              <th className="py-2">Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-b border-sand/50 align-top">
                <td className="py-2 pr-3 whitespace-nowrap text-ink/60">{new Date(l.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Tokyo' })}</td>
                <td className="py-2 pr-3">{l.admin_username ?? '—'}</td>
                <td className="py-2 pr-3">{l.action.replace(/_/g, ' ')}</td>
                <td className="py-2 pr-3">{l.target_username ?? '—'}</td>
                <td className="py-2 pr-3 text-ink/70">{l.reason ?? ''}</td>
                <td className="py-2">
                  <details>
                    <summary className="cursor-pointer text-xs text-indigo">Show</summary>
                    <pre className="mt-1 max-w-md overflow-x-auto whitespace-pre-wrap text-xs text-ink/70">{JSON.stringify(l.details, null, 2)}</pre>
                  </details>
                </td>
              </tr>
            ))}
            {logs.length === 0 && (
              <tr>
                <td colSpan={6} className="py-3 text-ink/50">No admin actions yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
