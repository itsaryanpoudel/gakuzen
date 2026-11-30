import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { ConfirmSubmit } from '@/components/events/confirm-submit'
import { deletePopupAction, setPopupStatusAction } from './actions'
import {
  POPUP_STATES,
  STATE_LABEL,
  STATE_STYLE,
  audienceText,
  displayText,
  type PopupRow,
  type PopupState,
  type RoleOption,
} from '@/lib/popups'

export const dynamic = 'force-dynamic'

export default async function AdminPopupsPage({ searchParams }: { searchParams: { ok?: string; error?: string; state?: string } }) {
  const { supabase } = await requireAdmin()
  const [{ data, error }, { data: roleData }] = await Promise.all([
    supabase.rpc('admin_list_popups'),
    supabase.from('roles').select('key, name').order('sort'),
  ])
  const rows = (data ?? []) as PopupRow[]
  const roles = (roleData ?? []) as RoleOption[]
  const filter = (POPUP_STATES as string[]).includes(searchParams.state ?? '') ? (searchParams.state as PopupState) : null
  const shown = filter ? rows.filter((r) => r.state === filter) : rows
  const count = (s: PopupState) => rows.filter((r) => r.state === s).length

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl text-ink">Popup Announcements</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink/60">
            Short messages that pop up after login, for everyone or for chosen roles — with an optional link button. Each user
            closes a popup once; it doesn&apos;t come back after logging out (time-based popups can also show again on every
            login until they end). Times are Japan time.
          </p>
        </div>
        <Link href="/admin/popups/new" className="rounded-xl bg-indigo px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo/90" data-testid="popup-new">
          ＋ New popup
        </Link>
      </div>

      <div className="mt-5">
        <Notice ok={searchParams.ok} error={searchParams.error ?? (error ? 'Popups could not be loaded. Has migration 0012 been run in Supabase?' : undefined)} />
      </div>

      <nav className="flex flex-wrap gap-2 text-sm" data-testid="popup-filters">
        <Link href="/admin/popups" className={`rounded-full px-3 py-1 ${!filter ? 'bg-ink text-white' : 'bg-white ring-1 ring-sand text-ink/70'}`}>
          All ({rows.length})
        </Link>
        {POPUP_STATES.map((s) => (
          <Link key={s} href={`/admin/popups?state=${s}`} className={`rounded-full px-3 py-1 ${filter === s ? 'bg-ink text-white' : 'bg-white ring-1 ring-sand text-ink/70'}`}>
            {STATE_LABEL[s]} ({count(s)})
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-white px-4 py-6 text-center text-sm text-ink/60 ring-1 ring-sand">
          {rows.length === 0 ? 'No popups yet. Press “＋ New popup” to write the first one.' : 'Nothing here.'}
        </p>
      ) : (
        <ul className="mt-4 space-y-3" data-testid="popup-list">
          {shown.map((r) => (
            <li key={r.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid={`popup-row-${r.id}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${STATE_STYLE[r.state]}`} data-testid="popup-state">
                    {STATE_LABEL[r.state]}
                  </span>
                  <p className="mt-1.5 font-semibold text-ink">{r.title ?? <span className="font-normal italic text-ink/50">(no title)</span>}</p>
                  <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-sm text-ink/70">{r.message}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link href={`/admin/popups/${r.id}`} className="rounded-lg px-3 py-1.5 text-sm text-indigo ring-1 ring-indigo/40 hover:bg-indigo/5">
                    Edit
                  </Link>
                  {r.status !== 'draft' && (
                    <form action={setPopupStatusAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value={r.status === 'off' ? 'published' : 'off'} />
                      <SubmitButton className="rounded-lg px-3 py-1.5 text-sm text-ink/70 ring-1 ring-sand hover:bg-sand/30" data-testid="popup-toggle">
                        {r.status === 'off' ? 'Turn on' : 'Turn off'}
                      </SubmitButton>
                    </form>
                  )}
                  <form action={deletePopupAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <ConfirmSubmit
                      message="Delete this popup? Its seen/closed records are deleted too. This can't be undone."
                      className="rounded-lg px-3 py-1.5 text-sm text-incorrect ring-1 ring-incorrect/40 hover:bg-incorrect/5"
                      data-testid="popup-delete"
                    >
                      Delete
                    </ConfirmSubmit>
                  </form>
                </div>
              </div>
              <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-ink/60 sm:grid-cols-2">
                <div>
                  <dt className="inline font-semibold text-ink/70">Who: </dt>
                  <dd className="inline">{audienceText(r.audience_roles, roles)}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold text-ink/70">When: </dt>
                  <dd className="inline">{displayText(r)}</dd>
                </div>
                {r.link_url && (
                  <div className="sm:col-span-2">
                    <dt className="inline font-semibold text-ink/70">Button: </dt>
                    <dd className="inline break-all">
                      “{r.link_label ?? 'Read more'}” → {r.link_url}
                    </dd>
                  </div>
                )}
                <div className="sm:col-span-2" data-testid="popup-stats">
                  <dt className="inline font-semibold text-ink/70">Seen by: </dt>
                  <dd className="inline">
                    {r.reached} of {r.audience_size} users · closed by {r.closed}
                    {r.link_url ? ` · link pressed by ${r.clicked}` : ''}
                    {r.frequency === 'every_login' ? ` · shown ${r.times_shown} times in all` : ''}
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
