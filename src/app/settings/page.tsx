import { requireStudent } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { saveSettingsAction } from '@/app/actions/account'
import { PasswordForm } from '@/components/password-form'

export const dynamic = 'force-dynamic'

export default async function SettingsPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  const { user, profile } = await requireStudent()
  const t = getT()

  return (
    <section className="mx-auto max-w-xl px-5 py-12">
      <h1 className="font-heading text-3xl text-ink">{t('settings.title')}</h1>

      <div className="mt-8 rounded-sm border border-sand/60 p-5 text-sm">
        <h2 className="font-heading text-lg text-ink">{t('settings.account')}</h2>
        <dl className="mt-3 grid grid-cols-3 gap-y-2">
          <dt className="text-ink/50">{t('settings.username')}</dt>
          <dd className="col-span-2 text-ink">{profile.username}</dd>
          <dt className="text-ink/50">{t('settings.email')}</dt>
          <dd className="col-span-2 break-all text-ink">{user.email}</dd>
        </dl>
      </div>

      <form action={saveSettingsAction} className="mt-6 space-y-5 rounded-sm border border-sand/60 p-5">
        <label className="block">
          <span className="mb-1.5 block text-sm text-ink/70">{t('settings.language')}</span>
          <select name="lang" defaultValue={profile.preferred_language} className="input">
            <option value="en">English</option>
            <option value="ja">日本語 (Japanese)</option>
            <option value="ne">नेपाली (Nepali)</option>
          </select>
        </label>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="show_in_community" defaultChecked={profile.show_in_community} className="mt-1 h-4 w-4 accent-indigo" />
          <span>
            <span className="block text-sm text-ink">{t('settings.community')}</span>
            <span className="block text-xs text-ink/50">{t('settings.communityHelp')}</span>
          </span>
        </label>
        {searchParams.saved && <p className="text-sm text-correct">{t('settings.saved')}</p>}
        {searchParams.error && <p className="text-sm text-incorrect">{searchParams.error}</p>}
        <button type="submit" className="rounded-sm bg-indigo px-5 py-2.5 text-sm font-medium text-paper hover:bg-indigo/90">
          {t('settings.save')}
        </button>
      </form>

      <div className="mt-6 rounded-sm border border-sand/60 p-5">
        <h2 className="mb-4 font-heading text-lg text-ink">{t('settings.password')}</h2>
        <PasswordForm
          labels={{
            newPassword: t('settings.newPassword'),
            confirm: t('settings.confirmPassword'),
            submit: t('settings.updatePassword'),
            done: t('settings.passwordUpdated'),
          }}
        />
      </div>
    </section>
  )
}
