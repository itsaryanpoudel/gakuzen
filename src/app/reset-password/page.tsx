import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { PasswordForm } from '@/components/password-form'

export const dynamic = 'force-dynamic'

/** Reached from the password-reset email (via /auth/callback, which logs the user in). */
export default async function ResetPasswordPage() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <h1 className="font-heading text-2xl text-ink">Choose a new password</h1>
      {user ? (
        <div className="mt-8">
          <PasswordForm
            labels={{
              newPassword: 'New password',
              confirm: 'Confirm new password',
              submit: 'Save new password',
              done: 'Password updated.',
            }}
            onDoneHref="/dashboard"
          />
        </div>
      ) : (
        <p className="mt-6 text-ink/70">
          This reset link has expired or was opened in a different browser.{' '}
          <Link href="/forgot-password" className="text-indigo hover:underline">
            Request a new link
          </Link>
          .
        </p>
      )}
    </section>
  )
}
