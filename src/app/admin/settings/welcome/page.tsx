import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { saveWelcomeSettingsAction } from '@/app/admin/actions'
import { SubmitButton } from '@/components/ui/submit-button'
import { WelcomePreview } from '@/components/admin/welcome-preview'

interface WelcomeSettings {
  welcome_enabled: boolean
  welcome_seconds: number
  welcome_every_hours: number
}

export default async function WelcomeSettingsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const { data, error } = await supabase
    .from('platform_settings')
    .select('welcome_enabled, welcome_seconds, welcome_every_hours')
    .maybeSingle<WelcomeSettings>()
  // Before migration 0029 is run these columns don't exist yet.
  const missing = !!error
  const s: WelcomeSettings = { welcome_enabled: data?.welcome_enabled ?? true, welcome_seconds: data?.welcome_seconds ?? 4, welcome_every_hours: data?.welcome_every_hours ?? 3 }

  return (
    <div className="max-w-2xl">
      <h1 className="font-heading text-2xl text-ink">Welcome Animation</h1>
      <p className="mt-2 text-sm text-ink/60">
        The full-screen “Welcome to Gakuzen” animation students see on their home page (dashboard). It plays at most once
        in the chosen number of hours for each account, on any phone or computer (the first home page visit after that
        time). Students can always tap it or press Skip to end it early. When the daily login bonus is due too, the
        bonus pop-up comes after it. These settings apply to everyone.
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {missing && (
          <Warning>
            <strong>Database update needed.</strong> Run <code>0029_welcome_settings.sql</code> in the Supabase SQL Editor
            first; until then the animation uses 4 seconds and every 3 hours.
          </Warning>
        )}
      </div>
      <form action={saveWelcomeSettingsAction} className="rounded-2xl border border-sand bg-white p-5" data-testid="welcome-settings-form">
        <label className="flex items-center gap-3 text-sm font-medium text-ink">
          <input type="checkbox" name="welcome_enabled" defaultChecked={s.welcome_enabled} className="h-5 w-5 accent-indigo" />
          Show the welcome animation
        </label>
        <p className="ml-8 mt-1 text-xs text-ink/50">Turn off to stop it for everyone (the daily bonus pop-up still shows).</p>

        <label className="mt-5 block">
          <span className="mb-1 block text-sm text-ink/70">How long it lasts (seconds, 2–10)</span>
          <input
            id="welcome_seconds"
            name="welcome_seconds"
            type="number"
            min={2}
            max={10}
            step={1}
            required
            defaultValue={s.welcome_seconds}
            className="input w-28"
          />
        </label>

        <label className="mt-5 block">
          <span className="mb-1 block text-sm text-ink/70">Play it at most once every … hours (1–168; 24 = once a day, 168 = once a week)</span>
          <input
            name="welcome_every_hours"
            type="number"
            min={1}
            max={168}
            step={1}
            required
            defaultValue={s.welcome_every_hours}
            className="input w-28"
          />
        </label>

        <SubmitButton className="mt-6 rounded-xl bg-indigo px-5 py-2.5 text-sm font-medium text-paper shadow-sm transition active:scale-[0.97]">
          Save welcome settings
        </SubmitButton>
      </form>

      <WelcomePreview inputId="welcome_seconds" fallback={s.welcome_seconds} />
    </div>
  )
}
