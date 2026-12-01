import { requireAdmin } from '@/lib/auth'
import { Warning } from '@/components/admin/notice'
import { GrowthEditor } from '@/components/admin/growth-editor'

export default async function GrowthLevelsPage() {
  const { supabase } = await requireAdmin()
  const [{ data: levels }, { data: platform }] = await Promise.all([
    supabase.from('growth_levels').select('level, name, min_lifetime_credits').order('level'),
    supabase.from('platform_settings').select('growth_levels_confirmed').maybeSingle(),
  ])
  return (
    <div className="max-w-3xl">
      <h1 className="font-heading text-2xl text-ink">Growth Levels</h1>
      <p className="mt-2 text-sm text-ink/60">
        A student’s level is worked out from their lifetime growth credits, so it never goes down when credits are spent
        or deducted. Level 1 always starts at 0. Add or remove levels to change the maximum level.
      </p>
      <p className="mt-2 text-sm text-ink/60">
        Saving never lowers anyone’s level: every student keeps at least the level they have when you save, and moves
        up again once their credits reach the next level. The preview counts students this way.
      </p>
      <div className="mt-6">
        {!platform?.growth_levels_confirmed && (
          <Warning>
            <strong>Placeholder values.</strong> The level names (except “Master”) and thresholds have not been confirmed
            yet.
          </Warning>
        )}
      </div>
      <GrowthEditor initial={levels ?? []} confirmed={!!platform?.growth_levels_confirmed} />
    </div>
  )
}
