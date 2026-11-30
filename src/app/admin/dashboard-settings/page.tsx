import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { friendlyError } from '@/lib/errors'
import { Notice } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { roleLabel } from '@/lib/staff-dashboard'
import type { DictKey } from '@/lib/i18n'
import { saveDashboardSettingsAction } from './actions'

export const dynamic = 'force-dynamic'

interface Settings {
  widgets: { key: string; admin_only: boolean }[]
  roles: { key: string; name: string; enabled: string[] }[]
}

/**
 * Admin → Dashboard settings: which boxes each role sees on its dashboard.
 * Rows = boxes, columns = roles (students have their own Home page, so they
 * are not listed). Admin-only boxes can't be ticked for other roles.
 */
export default async function DashboardSettingsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const { data, error } = await supabase.rpc('admin_dashboard_settings')
  if (error) return <p className="text-incorrect">{friendlyError(error)}</p>
  const s = data as Settings

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-heading text-2xl text-ink">⚙️ {t('sd.st.title')}</h1>
        <Link href="/admin" className="text-sm text-indigo">
          {t('sd.st.open')} →
        </Link>
      </div>
      <p className="mt-2 max-w-3xl text-sm text-ink/60">{t('sd.st.intro')}</p>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      <form action={saveDashboardSettingsAction} className="mt-4">
        {s.roles.map((r) => (
          <input key={r.key} type="hidden" name="roles" value={r.key} />
        ))}
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-sand">
          <table className="w-full min-w-[34rem] text-sm" data-testid="dash-settings">
            <thead>
              <tr className="border-b border-sand/70 text-left text-xs text-ink/55">
                <th className="px-4 py-3 font-semibold">{t('sd.st.box')}</th>
                {s.roles.map((r) => (
                  <th key={r.key} className="px-3 py-3 text-center font-semibold" data-testid={`dash-col-${r.key}`}>
                    {roleLabel(r.key, r.name, t as (k: DictKey) => string)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.widgets.map((w) => (
                <tr key={w.key} className="border-b border-sand/40 last:border-0">
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-ink">
                      {t(`sd.w.${w.key}` as DictKey)}
                      {w.admin_only && (
                        <span className="ml-2 rounded-full bg-vermillion/10 px-2 py-px text-[10px] font-bold text-[#C2410C]">🔒 {t('sd.st.adminOnly')}</span>
                      )}
                    </p>
                    <p className="text-xs text-ink/50">{t(`sd.wd.${w.key}` as DictKey)}</p>
                  </td>
                  {s.roles.map((r) => {
                    const locked = w.admin_only && r.key !== 'admin'
                    return (
                      <td key={r.key} className="px-3 py-2.5 text-center">
                        {locked ? (
                          <span className="text-ink/25" title={t('sd.st.adminOnly')} aria-label={t('sd.st.adminOnly')}>
                            🔒
                          </span>
                        ) : (
                          <input
                            type="checkbox"
                            name={`w_${r.key}`}
                            value={w.key}
                            defaultChecked={r.enabled.includes(w.key)}
                            className="h-5 w-5 accent-indigo"
                            aria-label={`${roleLabel(r.key, r.name, t as (k: DictKey) => string)}: ${t(`sd.w.${w.key}` as DictKey)}`}
                            data-testid={`dash-check-${r.key}-${w.key}`}
                          />
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SubmitButton
          className="mt-4 rounded-xl bg-indigo px-6 py-2.5 text-sm font-semibold text-paper shadow-sm transition hover:bg-indigo/90 active:scale-[0.97]"
          data-testid="dash-settings-save"
        >
          {t('sd.st.save')}
        </SubmitButton>
      </form>
    </div>
  )
}
