import { redirect } from 'next/navigation'
import { requireTeacher } from '@/lib/auth'
import { ActivityPage } from '@/components/dashboard/activity-page'

export const dynamic = 'force-dynamic'

/** Teacher dashboard → Live activity → "See all" (their own classes). */
export default async function TeacherActivityPage({ searchParams }: { searchParams: { days?: string; kind?: string; before?: string } }) {
  const { profile, viewAs } = await requireTeacher()
  if (profile.role === 'admin' && !viewAs) redirect('/admin/activity')
  return (
    <section className="mx-auto max-w-3xl px-4 py-5 sm:px-5 sm:py-8">
      <ActivityPage
        path="/teacher/activity"
        dashboardHref="/teacher"
        days={Number(searchParams.days) || 7}
        kind={searchParams.kind ?? null}
        before={searchParams.before ?? null}
        viewAs={viewAs?.role ?? null}
      />
    </section>
  )
}
