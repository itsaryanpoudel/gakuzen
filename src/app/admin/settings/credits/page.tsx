import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { saveCreditRulesAction } from '@/app/admin/actions'
import { SubmitButton } from '@/components/ui/submit-button'

const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1']

export default async function CreditSettingsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const [{ data: rules }, { data: platform }] = await Promise.all([
    supabase.from('credit_rules').select('*'),
    supabase.from('platform_settings').select('*').maybeSingle(),
  ])
  const by = new Map((rules ?? []).map((r) => [r.level, r]))

  return (
    <div className="max-w-3xl">
      <h1 className="font-heading text-2xl text-ink">Credit Settings</h1>
      <p className="mt-2 text-sm text-ink/60">
        These rules apply to every student. Penalties are entered as positive numbers (2 means “minus 2”). The skip
        penalty must be smaller than the wrong-answer penalty. A time-out currently costs the same as a skip. Changes
        apply from now on; credits already given or taken are not changed.
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {!platform?.credit_values_confirmed && (
          <Warning>
            <strong>Placeholder values.</strong> These numbers were filled in for testing and have not been confirmed
            yet. Enter the final values and tick “These are the confirmed values” when saving.
          </Warning>
        )}
      </div>
      <form action={saveCreditRulesAction}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-sand text-left text-xs text-ink/50">
              <th className="py-2">Level</th>
              <th className="py-2">Correct answer (+)</th>
              <th className="py-2">Wrong answer (−)</th>
              <th className="py-2">Skip / time-out (−)</th>
            </tr>
          </thead>
          <tbody>
            {LEVELS.map((lv) => {
              const r = by.get(lv)
              return (
                <tr key={lv} className="border-b border-sand/50">
                  <td className="py-2 pr-4 font-medium text-ink">JLPT {lv}</td>
                  {(['correct', 'wrong', 'skip'] as const).map((k) => (
                    <td key={k} className="py-2 pr-4">
                      <input
                        name={`${lv}_${k}`}
                        type="number"
                        min={0}
                        max={10000}
                        required
                        defaultValue={k === 'correct' ? r?.correct_reward : k === 'wrong' ? r?.wrong_penalty : r?.skip_penalty}
                        className="input w-24"
                      />
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
        <label className="mt-6 block max-w-xs">
          <span className="mb-1 block text-sm text-ink/70">Daily login bonus (+), once per day (Japan time)</span>
          <input name="daily_login_bonus" type="number" min={0} max={10000} required defaultValue={platform?.daily_login_bonus ?? 5} className="input w-28" />
        </label>
        {!platform?.credit_values_confirmed && (
          <label className="mt-4 flex items-center gap-2 text-sm text-ink/70">
            <input type="checkbox" name="confirmed" className="accent-indigo" /> These are the confirmed values
          </label>
        )}
        <SubmitButton className="mt-6 rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper">Save credit settings</SubmitButton>
      </form>
    </div>
  )
}
