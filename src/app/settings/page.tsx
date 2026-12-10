import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { joinClassAction, leaveClassAction, saveCountryAction, saveProfileExtrasAction, saveSettingsAction } from '@/app/actions/account'
import { ProfileExtrasForm } from '@/components/profile-extras-form'
import { loadExamDates } from '@/lib/jlpt-exams-server'
import { examCalendar } from '@/lib/jlpt-exams'
import { LOCALES } from '@/lib/i18n'
import { CountryField } from '@/components/country-field'
import { PasswordForm } from '@/components/password-form'
import { SubmitButton } from '@/components/ui/submit-button'
import { PushToggle } from '@/components/push-toggle'
import { RedeemCoupon } from '@/components/redeem-coupon'

export const dynamic = 'force-dynamic'

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: { saved?: string; error?: string; classOk?: string; classError?: string; countrySaved?: string; countryError?: string; mypageSaved?: string; mypageError?: string }
}) {
  const { supabase, user, profile, viewAs } = await requireStudent()
  const t = getT()
  const [{ data: classData }, { data: me }, { data: extras }, exams, { data: friendPref }] = await Promise.all([
    supabase.rpc('my_classes'),
    supabase.from('profiles').select('country_code').eq('id', user.id).maybeSingle<{ country_code: string | null }>(),
    supabase
      .from('profiles')
      .select('goal_level, goal_date, bio')
      .eq('id', user.id)
      .maybeSingle<{ goal_level: string | null; goal_date: string | null; bio: string | null }>(),
    loadExamDates(supabase),
    // "Allow friend requests" (migration 0019; the switch is hidden without it)
    supabase.from('profiles').select('allow_friend_requests').eq('id', user.id).maybeSingle<{ allow_friend_requests: boolean }>(),
  ])
  // The next four JLPT exams (saved dates first, estimated ones marked).
  const lang = getLang()
  const examOptions = examCalendar(exams)
    .filter((e) => e.date >= new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10))
    .slice(0, 4)
    .map((e) => ({
      date: e.date,
      label:
        new Date(`${e.date}T00:00:00+09:00`).toLocaleDateString(LOCALES[lang], {
          timeZone: 'Asia/Tokyo',
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }) + (e.estimated ? ` ${t('settings.estimated')}` : ''),
    }))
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

      {extras !== undefined && (
        <div id="mypage" className="mt-6 scroll-mt-24 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand">
          <h2 className="mb-4 font-heading text-lg text-ink">{t('settings.profileTitle')}</h2>
          {searchParams.mypageSaved && <p className="mb-3 text-sm text-correct">{t('settings.profileSaved')}</p>}
          {searchParams.mypageError && <p className="mb-3 text-sm text-incorrect">{searchParams.mypageError}</p>}
          <ProfileExtrasForm
            action={saveProfileExtrasAction}
            initial={{
              goal_level: extras?.goal_level ?? null,
              goal_date: extras?.goal_date ?? null,
              bio: extras?.bio ?? null,
            }}
            examOptions={examOptions}
            labels={{
              goalLevel: t('settings.goalLevel'),
              noGoal: t('settings.noGoal'),
              goalExam: t('settings.goalExam'),
              bio: t('settings.bio'),
              bioPlaceholder: t('settings.bioPlaceholder'),
              save: t('settings.profileSave'),
            }}
          />
        </div>
      )}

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
        {friendPref && (
          <label className="flex items-start gap-3">
            <input type="hidden" name="friend_setting" value="1" />
            <input
              type="checkbox"
              name="allow_friend_requests"
              defaultChecked={friendPref.allow_friend_requests}
              className="mt-1 h-4 w-4 accent-indigo"
              data-testid="allow-friend-requests"
            />
            <span>
              <span className="block text-sm text-ink">{t('settings.friendRequests')}</span>
              <span className="block text-xs text-ink/50">{t('settings.friendRequestsHelp')}</span>
            </span>
          </label>
        )}
        {searchParams.saved && <p className="text-sm text-correct">{t('settings.saved')}</p>}
        {searchParams.error && <p className="text-sm text-incorrect">{searchParams.error}</p>}
        <SubmitButton type="submit" className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper hover:bg-indigo/90">
          {t('settings.save')}
        </SubmitButton>
      </form>

      <RedeemCoupon lang={lang} preview={Boolean(viewAs)} />

      <PushToggle publicKey={process.env.VAPID_PUBLIC_KEY || null} preview={Boolean(viewAs)} lang={lang} />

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
        {viewAs ? (
          <p className="text-sm text-ink/60" data-testid="password-preview">{t('settings.passwordPreview')}</p>
        ) : (
          <PasswordForm lang={getLang()} />
        )}
      </div>
    </section>
  )
}
