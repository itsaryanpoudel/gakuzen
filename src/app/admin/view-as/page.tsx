import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { startViewAsAction } from '@/app/actions/view-as'

export const dynamic = 'force-dynamic'

interface Role {
  key: string
  name: string
  description: string
  sort: number
}

const ICON: Record<string, string> = { student: '🎒', teacher: '🧑‍🏫' }

export default async function AdminViewAsPage({ searchParams }: { searchParams: { error?: string } }) {
  const { supabase } = await requireAdmin()
  // Every role in the database except admin — roles added later appear here automatically.
  const { data, error } = await supabase.from('roles').select('key, name, description, sort').neq('key', 'admin').order('sort')
  const roles = (data ?? []) as Role[]

  return (
    <div className="max-w-3xl">
      <h1 className="font-heading text-2xl text-ink">👁 View As</h1>
      <p className="mt-2 text-sm text-ink/70">
        See the website exactly as another role sees it: the same menus, dashboard, pages and buttons. It&apos;s a preview
        only:
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/70">
        <li>You stay logged in as yourself, and your admin rights are not changed.</li>
        <li>Pages show your own account&apos;s data (for example, as a teacher you have no classes).</li>
        <li>
          Anything that would save or change data is <strong>switched off</strong> (starting a quiz, saving settings,
          sending messages…).
        </li>
        <li>A purple bar at the top shows what you&apos;re previewing, with an <strong>Exit View As</strong> button.</li>
      </ul>

      <div className="mt-6">
        <Notice error={searchParams.error ?? (error ? 'Roles could not be loaded. Has migration 0012 been run in Supabase?' : undefined)} />
      </div>

      <ul className="grid gap-3 sm:grid-cols-2" data-testid="view-as-roles">
        {roles.map((r) => (
          <li key={r.key} className="flex flex-col rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand">
            <p className="font-heading text-lg text-ink">
              <span aria-hidden>{ICON[r.key] ?? '👤'}</span> {r.name}
            </p>
            {r.description && <p className="mt-1 flex-1 text-sm text-ink/60">{r.description}</p>}
            <form action={startViewAsAction} className="mt-3">
              <input type="hidden" name="role" value={r.key} />
              <SubmitButton
                className="w-full rounded-xl bg-grape px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-grape/90 active:scale-[0.98]"
                data-testid={`view-as-${r.key}`}
              >
                View as {r.name}
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>
      {roles.length === 0 && !error && <p className="text-sm text-ink/60">No roles found.</p>}
    </div>
  )
}
