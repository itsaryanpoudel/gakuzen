import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { saveAquariumSettingsAction } from '@/app/admin/actions'
import { SubmitButton } from '@/components/ui/submit-button'
import { FISH_EMOJI, type AquaSettings, type Level } from '@/lib/aquarium'

export const dynamic = 'force-dynamic'

interface Overview {
  settings: AquaSettings
  totals: { aquariums: number; alive: number; dead: number; dying: number; feeds: number; credits: number }
  aquariums: { username: string; name: string; alive: number; dead: number; feeds: number; last_fed_at: string | null; next_death: string | null }[]
  strongest: { username: string; word: string; level: Level; kg: number; golden: boolean; feeds: number; added_at: string; alive: boolean }[]
  dead_fish: { username: string; word: string; level: Level; feeds: number; added_at: string; died_at: string }[]
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' }) : '—'

function Box({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-sand">
      <p className={`font-heading text-2xl ${tone ?? 'text-ink'}`}>{value.toLocaleString('en')}</p>
      <p className="text-xs text-ink/60">{label}</p>
    </div>
  )
}

/** Admin → Aquarium: prices and times, and every student's aquarium (migration 0030). */
export default async function AdminAquariumPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const { data, error } = await supabase.rpc('admin_aquarium_overview')
  const o = (data ?? null) as Overview | null
  const s: AquaSettings = o?.settings ?? { fish_cost: 200, feed_cost: 3, feed_hours: 24, max_hours: 168 }

  return (
    <div className="max-w-5xl">
      <h1 className="font-heading text-2xl text-ink">🐠 Aquarium</h1>
      <p className="mt-2 text-sm text-ink/60">
        Students put fish they caught in Kanji Fishing into their aquarium (on their My Page; friends can see it). Each fish
        must be fed with credits or it dies when its time runs out. Every feed makes the fish stronger. Times are shown in
        Japan time.
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {error && (
          <Warning>
            <strong>Database update needed.</strong> Run <code>0030_aquarium.sql</code> in the Supabase SQL Editor first.
          </Warning>
        )}
      </div>

      <form action={saveAquariumSettingsAction} className="rounded-2xl border border-sand bg-white p-5" data-testid="aquarium-settings-form">
        <h2 className="font-heading text-lg text-ink">Prices and times</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">Price to add a fish (credits)</span>
            <input name="fish_cost" type="number" min={0} max={100000} step={1} required defaultValue={s.fish_cost} className="input w-32" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">Price of one feed (credits)</span>
            <input name="feed_cost" type="number" min={0} max={10000} step={1} required defaultValue={s.feed_cost} className="input w-32" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">Time one feed gives (hours, 1–168)</span>
            <input name="feed_hours" type="number" min={1} max={168} step={1} required defaultValue={s.feed_hours} className="input w-32" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">Most time a fish can have ahead (hours, 1–720)</span>
            <input name="max_hours" type="number" min={1} max={720} step={1} required defaultValue={s.max_hours} className="input w-32" />
          </label>
        </div>
        <p className="mt-2 text-xs text-ink/50">
          New prices apply from the next tap. A new fish starts with the time of one feed. Changing the times does not change
          the time fish already have.
        </p>
        <SubmitButton className="mt-4 rounded-xl bg-indigo px-5 py-2.5 text-sm font-medium text-paper shadow-sm transition active:scale-[0.97]">
          Save aquarium settings
        </SubmitButton>
      </form>

      {o && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" data-testid="aquarium-totals">
            <Box label="Aquariums" value={o.totals.aquariums} />
            <Box label="Fish alive" value={o.totals.alive} tone="text-[#0CA678]" />
            <Box label="Dying (< 24 h)" value={o.totals.dying} tone="text-[#E8590C]" />
            <Box label="Dead fish" value={o.totals.dead} tone="text-coral" />
            <Box label="Feeds" value={o.totals.feeds} />
            <Box label="Credits spent" value={o.totals.credits} />
          </div>

          <h2 className="mt-8 font-heading text-lg text-ink">💪 Strongest fish</h2>
          <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
            <table className="w-full text-sm" data-testid="aquarium-strongest">
              <thead className="bg-sand/30 text-left text-xs text-ink/60">
                <tr><th className="p-2">#</th><th className="p-2">Fish</th><th className="p-2">Owner</th><th className="p-2">Feeds</th><th className="p-2">Weight</th><th className="p-2">Since</th><th className="p-2">State</th></tr>
              </thead>
              <tbody>
                {o.strongest.length === 0 && <tr><td colSpan={7} className="p-3 text-ink/50">No fish yet.</td></tr>}
                {o.strongest.map((f, i) => (
                  <tr key={`${f.username}-${f.word}-${i}`} className="border-t border-sand/60">
                    <td className="p-2 text-ink/50">{i + 1}</td>
                    <td className="p-2" lang="ja">{FISH_EMOJI[f.level]} {f.golden && '✨'}{f.word} <span className="text-xs text-ink/50">{f.level}</span></td>
                    <td className="p-2"><Link className="text-indigo hover:underline" href={`/u/${f.username}`}>@{f.username}</Link></td>
                    <td className="p-2 font-semibold">{f.feeds}</td>
                    <td className="p-2">{f.kg} kg</td>
                    <td className="p-2 text-ink/60">{when(f.added_at)}</td>
                    <td className="p-2">{f.alive ? <span className="text-[#0CA678]">alive</span> : <span className="text-coral">dead</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-8 font-heading text-lg text-ink">🐟 All aquariums</h2>
          <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
            <table className="w-full text-sm" data-testid="aquarium-list">
              <thead className="bg-sand/30 text-left text-xs text-ink/60">
                <tr><th className="p-2">Student</th><th className="p-2">Alive</th><th className="p-2">Dead</th><th className="p-2">Feeds</th><th className="p-2">Last fed</th><th className="p-2">Next fish dies</th></tr>
              </thead>
              <tbody>
                {o.aquariums.length === 0 && <tr><td colSpan={6} className="p-3 text-ink/50">No aquariums yet.</td></tr>}
                {o.aquariums.map((a) => (
                  <tr key={a.username} className="border-t border-sand/60">
                    <td className="p-2"><Link className="text-indigo hover:underline" href={`/u/${a.username}`}>{a.name || a.username}</Link> <span className="text-xs text-ink/50">@{a.username}</span></td>
                    <td className="p-2 text-[#0CA678]">{a.alive}</td>
                    <td className="p-2 text-coral">{a.dead}</td>
                    <td className="p-2">{a.feeds}</td>
                    <td className="p-2 text-ink/60">{when(a.last_fed_at)}</td>
                    <td className="p-2 text-ink/60">{when(a.next_death)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-8 font-heading text-lg text-ink">🪦 Dead fish (latest 100)</h2>
          <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
            <table className="w-full text-sm" data-testid="aquarium-dead">
              <thead className="bg-sand/30 text-left text-xs text-ink/60">
                <tr><th className="p-2">Fish</th><th className="p-2">Owner</th><th className="p-2">Feeds</th><th className="p-2">Added</th><th className="p-2">Died</th></tr>
              </thead>
              <tbody>
                {o.dead_fish.length === 0 && <tr><td colSpan={5} className="p-3 text-ink/50">No dead fish. 🎉</td></tr>}
                {o.dead_fish.map((f, i) => (
                  <tr key={`${f.username}-${f.died_at}-${i}`} className="border-t border-sand/60">
                    <td className="p-2" lang="ja">{FISH_EMOJI[f.level]} {f.word} <span className="text-xs text-ink/50">{f.level}</span></td>
                    <td className="p-2"><Link className="text-indigo hover:underline" href={`/u/${f.username}`}>@{f.username}</Link></td>
                    <td className="p-2">{f.feeds}</td>
                    <td className="p-2 text-ink/60">{when(f.added_at)}</td>
                    <td className="p-2 text-ink/60">{when(f.died_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
