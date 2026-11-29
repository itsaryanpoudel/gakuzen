import { getT } from '@/lib/i18n-server'
import { signOutAction } from '@/app/actions/account'
import { SubmitButton } from '@/components/ui/submit-button'

export default function SuspendedPage() {
  const t = getT()
  return (
    <section className="mx-auto max-w-md px-5 py-20">
      <h1 className="font-heading text-2xl text-ink">{t('suspended.title')}</h1>
      <p className="mt-4 text-ink/70">{t('auth.suspended')}</p>
      <form action={signOutAction} className="mt-8">
        <SubmitButton type="submit" className="text-sm text-indigo hover:underline">
          {t('nav.logout')}
        </SubmitButton>
      </form>
    </section>
  )
}
