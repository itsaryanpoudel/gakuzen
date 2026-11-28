import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { LEARNING_SECTIONS } from '@/lib/constants'

export default async function DashboardPage() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const firstName = (user.user_metadata?.first_name as string | undefined) ?? user.email

  async function signOutAction() {
    'use server'
    const supabase = createClient()
    await supabase.auth.signOut()
    redirect('/login')
  }

  return (
    <section className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-heading text-2xl text-ink">Welcome back, {firstName}</h1>

      <div className="mt-6 rounded-sm border border-sand/60 p-5">
        <p className="text-sm text-ink/60">Growth level</p>
        <p className="mt-1 font-heading text-lg text-ink">Level 1 — Beginner</p>
        <div className="mt-3 h-2 w-full rounded-full bg-sand/50">
          <div className="h-2 w-[4%] rounded-full bg-indigo" />
        </div>
        <p className="mt-2 text-xs text-ink/50">
          Level progress will appear here once the credit system is connected.
        </p>
      </div>

      <h2 className="mt-10 font-heading text-lg text-ink">Learning sections</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-3">
        {LEARNING_SECTIONS.map((section) =>
          section.status === 'available' ? (
            <li key={section.slug}>
              <Link
                href={`/dashboard/${section.slug}`}
                className="block h-full rounded-sm border border-sand/60 p-5 hover:border-indigo"
              >
                <p className="font-heading text-ink">{section.name}</p>
                <p className="mt-1 text-sm text-ink/60">{section.description}</p>
              </Link>
            </li>
          ) : (
            <li key={section.slug}>
              <div className="h-full rounded-sm border border-dashed border-sand/60 p-5 opacity-60">
                <p className="font-heading text-ink">{section.name}</p>
                <p className="mt-1 text-sm text-ink/60">{section.description}</p>
                <p className="mt-3 text-xs font-medium text-ink/50">Coming soon</p>
              </div>
            </li>
          )
        )}
      </ul>

      <div className="mt-10 flex flex-wrap gap-6 text-sm text-ink/60">
        <span>Study Notebook (coming soon)</span>
        <span>My Profile (coming soon)</span>
        <span>Leaderboard (coming soon)</span>
        <span>Account Settings (coming soon)</span>
      </div>

      <form action={signOutAction} className="mt-10">
        <button type="submit" className="text-sm text-ink/50 hover:text-ink">
          Log out
        </button>
      </form>
    </section>
  )
}
