import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { saveRolePermissionsAction } from '@/app/admin/actions'
import { getT } from '@/lib/i18n-server'
import { friendlyError } from '@/lib/errors'
import type { DictKey } from '@/lib/i18n'

export const dynamic = 'force-dynamic'

interface Data {
  roles: { key: string; name: string }[]
  perms: { key: string; grp: 'use' | 'manage' }[]
  ticks: { role: string; perm: string }[]
}
interface Blocked {
  id: string
  username: string
  role: string
  perms: string[]
  since: string
}

/** Admin → Roles & Permissions (migration 0046): one tick table, admin only. */
export default async function AdminPermissionsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const [{ data, error }, { data: blockedData }] = await Promise.all([
    supabase.rpc('admin_role_permissions'),
    supabase.rpc('admin_blocked_people'),
  ])
  const d = (data ?? { roles: [], perms: [], ticks: [] }) as Data
  const roles = d.roles.filter((r) => r.key !== 'admin')
  const has = new Set(d.ticks.map((x) => `${x.role}:${x.perm}`))
  const blocked = (blockedData ?? []) as Blocked[]
  const label = (k: string) => t(`perm.${k}` as DictKey)
  const roleName = (r: { key: string; name: string }) =>
    ['student', 'senior', 'teacher', 'subadmin', 'admin'].includes(r.key) ? t(`role.${r.key}` as DictKey) : r.name

  return (
    <div className="max-w-4xl" data-testid="admin-permissions">
      <h1 className="font-heading text-2xl text-ink">🔐 {t('anav.permissions')}</h1>
      <p className="mt-1 text-sm text-ink/60">{t('aperm.intro')}</p>
      <p className="mt-1 text-xs text-ink/50">{t('aperm.staffNote')}</p>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {error ? <Warning>{friendlyError(error)}</Warning> : null}
      </div>

      <form action={saveRolePermissionsAction} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand sm:p-5">
        {roles.map((r) => (
          <input key={r.key} type="hidden" name="role" value={r.key} />
        ))}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="text-left text-xs text-ink/60">
                <th className="py-2 pr-2" />
                {roles.map((r) => (
                  <th key={r.key} className="px-2 py-2 text-center">{roleName(r)}</th>
                ))}
                <th className="px-2 py-2 text-center text-vermillion">{t('role.admin')}</th>
              </tr>
            </thead>
            {(['use', 'manage'] as const).map((grp) => (
              <tbody key={grp}>
                <tr>
                  <th colSpan={roles.length + 2} className="pb-1 pt-4 text-left font-heading text-base text-ink">
                    {grp === 'use' ? `📚 ${t('perm.use')}` : `🛠️ ${t('perm.manage')}`}
                  </th>
                </tr>
                {d.perms
                  .filter((p) => p.grp === grp)
                  .map((p) => (
                    <tr key={p.key} className="border-t border-sand/60">
                      <td className="py-2 pr-2 text-ink">{label(p.key)}</td>
                      {roles.map((r) => (
                        <td key={r.key} className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            name={`t:${r.key}`}
                            value={p.key}
                            defaultChecked={has.has(`${r.key}:${p.key}`)}
                            className="h-5 w-5 accent-indigo"
                            data-testid={`tick-${r.key}-${p.key}`}
                          />
                        </td>
                      ))}
                      <td className="px-2 py-2 text-center">
                        <input type="checkbox" checked disabled readOnly className="h-5 w-5 accent-vermillion" />
                      </td>
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        </div>
        <SubmitButton className="mt-4 rounded-full bg-indigo px-5 py-2 font-medium text-white" data-testid="perm-save">
          {t('aperm.save')}
        </SubmitButton>
      </form>

      <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand" data-testid="blocked-people">
        <h2 className="font-heading text-lg text-ink">🔒 {t('aperm.blocked')}</h2>
        {blocked.length === 0 ? (
          <p className="mt-2 text-sm text-ink/60">{t('aperm.noneBlocked')}</p>
        ) : (
          <ul className="mt-3 divide-y divide-sand/60 text-sm">
            {blocked.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link href={`/admin/students/${b.id}#blocks`} className="font-semibold text-indigo hover:underline">
                  @{b.username}
                </Link>
                <span className="text-ink/70">{b.perms.map(label).join(' · ')}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
