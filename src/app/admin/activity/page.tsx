import { requireAdmin } from '@/lib/auth'
import { ActivityPage } from '@/components/dashboard/activity-page'

export const dynamic = 'force-dynamic'

/** Admin → Dashboard → Live activity → "See all". */
export default async function AdminActivityPage({ searchParams }: { searchParams: { days?: string; kind?: string; before?: string } }) {
  await requireAdmin()
  return (
    <ActivityPage
      path="/admin/activity"
      dashboardHref="/admin"
      days={Number(searchParams.days) || 7}
      kind={searchParams.kind ?? null}
      before={searchParams.before ?? null}
    />
  )
}
