import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { joinClassAction, leaveClassAction, saveCountryAction, saveSettingsAction } from '@/app/actions/account'
import { CountryField } from '@/components/country-field'
import { PasswordForm } from '@/components/password-form'
import { SubmitButton } from '@/components/ui/submit-button'

export const dynamic = 'force-dynamic'

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: { saved?: string; error?: string; classOk?: string; classError?: string; countrySaved?: string; countryError?: string }
}) {
  const { supabase, user, profile } = await requireStudent()
  const t = getT()
  const [{ data: classData }, { data: me }] = await Promise.all([
    supabase.rpc('my_classes'),
    supabase.from('profiles').select('country_code').eq('id', user.id).maybeSingle<{ country_code: string | null }>(),
  ])
  const classes = (classData ?? []) as { class_id: string; name: string; teacher_username: string }[]

  return (
    <section className="mx-auto max-w-xl px-5 py-12">
      <h1 className="font-heading text-3xl text-ink">{t('settings.title')}</h1>

      <div className="mt-8 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-5 text-sm">
        <h2 className="font-heading text-lg text-ink">{t('settings.account')}</h2>
        <dl className="mt-3 grid grid-cols-3 gap-y-2">
          <dt className="text-ink/50">{t('settings.username')}</dt>
          <dd className="col-span-2 text-ink">{profile.username}</dd>
          <dt className="text-ink/50">{t('settings.email')}</dt>
          <dd className="col-span-2 break-all text-ink">{user.email}</dd>
        </dl>
      </div>

      <form id="country" action={saveCountryAction} className="mt-6 scroll-mt-24 space-y-3 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-5">
        <h2 className="font-heading text-lg text-ink">{t('settings.country')}</h2>
        <p className="text-xs text-ink/60">{t('settings.countryHelp')}</p>
        <CountryField
          lang={getLang()}
          initial={me?.country_code ?? null}
          labels={{ choose: t('register.countryChoose'), search: t('register.countrySearch'), none: t('register.countryNone') }}
        />
        {searchParams.countrySaved && <p className="text-sm text-correct">{t('settings.countrySaved')}</p>}
        {searchParams.countryError && <p className="text-sm text-incorrect">{searchParams.countryError}</p>}
        <SubmitButton type="submit" className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper hover:bg-indigo/90">
          {t('settings.countrySave')}
        </SubmitButton>
      </form>

      <form action={saveSettingsAction} className="mt-6 space-y-5 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-5">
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
        <SubmitButton type="submit" className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper hover:bg-indigo/90">
          {t('settings.save')}
        </SubmitButton>
      </form>

      <div id="classes" className="mt-6 scroll-mt-24 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-5">
        <h2 className="font-heading text-lg text-ink">{t('classes.title')}</h2>
        <p className="mt-2 text-xs text-ink/60">{t('classes.intro')}</p>
        {searchParams.classOk && <p className="mt-3 text-sm text-correct">{searchParams.classOk}</p>}
        {searchParams.classError && <p className="mt-3 text-sm text-incorrect">{searchParams.classError}</p>}
        <form action={joinClassAction} className="mt-4 flex items-end gap-3">
          <label className="block flex-1">
            <span className="mb-1.5 block text-sm text-ink/70">{t('classes.code')}</span>
            <input name="code" required maxLength={12} autoComplete="off" className="input font-mono uppercase tracking-widest" />
          </label>
          <SubmitButton type="submit" className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper hover:bg-indigo/90">
            {t('classes.join')}
          </SubmitButton>
        </form>
        {classes.length === 0 ? (
          <p className="mt-4 text-sm text-ink/50">{t('classes.none')}</p>
        ) : (
          <ul className="mt-4 divide-y divide-sand/60 border-y border-sand/60">
            {classes.map((c) => (
              <li key={c.class_id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <span className="text-ink">{c.name}</span>
                  <span className="ml-2 text-xs text-ink/50">{t('classes.teacher', { name: c.teacher_username })}</span>
                </span>
                <form action={leaveClassAction}>
                  <input type="hidden" name="id" value={c.class_id} />
                  <SubmitButton type="submit" className="text-xs text-ink/40 hover:text-incorrect">
                    {t('classes.leave')}
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-5">
        <h2 className="mb-4 font-heading text-lg text-ink">{t('settings.password')}</h2>
        <PasswordForm lang={getLang()} />
      </div>
    </section>
  )
}
