import Link from 'next/link'
import { requireTeacher } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { Notice } from '@/components/admin/notice'
import { createClassAction } from '../actions'
import { SubmitButton } from '@/components/ui/submit-button'
import { StaffDashboard } from '@/components/dashboard/staff-dashboard'

export const dynamic = 'force-dynamic'

export default async function TeacherHomePage({ searchParams }: { searchParams: { ok?: string; error?: string; days?: string } }) {
  const { supabase, profile, viewAs } = await requireTeacher()
  const t = getT()
  const { data } = await supabase.rpc('teacher_classes')
  const classes = (data ?? []) as { id: string; name: string; code: string; members: number }[]

  return (
    <section className="mx-auto max-w-6xl px-4 py-5 sm:px-5 sm:py-8">
      {/* The teacher's dashboard (counted from their own classes). An admin
          sees theirs on /admin; during View As this shows the previewed role's. */}
      {(profile.role !== 'admin' || viewAs) && (
        <div className="mb-10">
          <StaffDashboard days={Number(searchParams.days) || 1} basePath="/teacher" viewAs={viewAs?.role ?? null} />
        </div>
      )}
      <h1 className="font-heading text-3xl text-ink">{t('teacher.title')}</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink/60">{t('teacher.intro')}</p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
      </div>

      <Link
        href="/teacher/messages"
        className="mb-8 flex items-center gap-4 rounded-2xl bg-gradient-to-r from-vermillion to-sun p-4 text-white shadow-sm transition active:scale-[0.98]"
      >
        <span className="text-3xl" aria-hidden="true">📣</span>
        <span className="min-w-0 flex-1">
          <span className="block font-heading text-lg">{t('msg.openMessages')}</span>
          <span className="block text-sm text-white/90">{t('msg.openMessagesHint')}</span>
        </span>
        <span aria-hidden="true" className="text-xl">→</span>
      </Link>

      <form action={createClassAction} className="flex max-w-xl flex-wrap items-end gap-3">
        <label className="block flex-1">
          <span className="mb-1 block text-sm text-ink/70">{t('teacher.newClass')}</span>
          <input name="name" required maxLength={80} className="input" placeholder="N3 …" />
        </label>
        <SubmitButton className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper hover:bg-indigo/90">
          {t('teacher.create')}
        </SubmitButton>
      </form>

      {classes.length === 0 ? (
        <p className="mt-10 text-ink/60">{t('teacher.noClasses')}</p>
      ) : (
        <ul className="mt-10 grid gap-4 sm:grid-cols-2">
          {classes.map((c) => (
            <li key={c.id}>
              <Link href={`/teacher/classes/${c.id}`} className="block rounded-2xl bg-white shadow-sm ring-1 ring-sand p-5 transition hover:ring-indigo active:scale-[0.98]">
                <p className="font-heading text-lg text-ink">{c.name}</p>
                <p className="mt-2 text-sm text-ink/60">
                  {t('teacher.code')}: <span lang="en" className="font-mono tracking-widest text-ink">{c.code}</span>
                </p>
                <p className="mt-1 text-sm text-ink/60">{t('teacher.members', { n: c.members })}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
