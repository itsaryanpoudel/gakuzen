import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { StaffDashboard } from '@/components/dashboard/staff-dashboard'

export const dynamic = 'force-dynamic'

/** Admin home: the dashboard (boxes chosen in Admin → Dashboard settings). */
export default async function AdminOverviewPage({ searchParams }: { searchParams: { days?: string } }) {
  await requireAdmin()
  const t = getT()
  return (
    <div>
      <StaffDashboard days={Number(searchParams.days) || 1} basePath="/admin" />
      <p className="mt-3 text-right text-xs">
        <Link href="/admin/dashboard-settings" className="font-semibold text-indigo" data-testid="dash-settings-link">
          ⚙️ {t('sd.settings')} →
        </Link>
      </p>
    </div>
  )
}
