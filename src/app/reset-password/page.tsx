import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getLang, getT } from '@/lib/i18n-server'
import { PasswordForm } from '@/components/password-form'

export const dynamic = 'force-dynamic'

/** Reached from the password-reset email (via /auth/callback, which logs the user in). */
export default async function ResetPasswordPage() {
  const t = getT()
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <h1 className="font-heading text-2xl text-ink">{t('reset.title')}</h1>
      {user ? (
        <div className="mt-8">
          <PasswordForm lang={getLang()} submitKey="reset.submit" onDoneHref="/dashboard" />
        </div>
      ) : (
        <p className="mt-6 text-ink/70">
          {t('reset.expired')}{' '}
          <Link href="/forgot-password" className="text-indigo hover:underline">
            {t('reset.requestNew')}
          </Link>
        </p>
      )}
    </section>
  )
}
