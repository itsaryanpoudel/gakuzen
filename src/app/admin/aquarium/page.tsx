import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { saveAquariumSellAction, saveAquariumSettingsAction, saveDecorItemAction } from '@/app/admin/actions'
import { SubmitButton } from '@/components/ui/submit-button'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES, type Lang } from '@/lib/i18n'
import { FISH_EMOJI, type AquaSell, type AquaSettings, type Level } from '@/lib/aquarium'

export const dynamic = 'force-dynamic'

interface Overview {
  settings: AquaSettings
  /** migration 0038; missing before it is run */
  sell?: Omit<AquaSell, 'sold_today'>
  totals: { aquariums: number; alive: number; dead: number; dying: number; feeds: number; credits: number; sold?: number; sold_credits?: number }
  aquariums: { username: string; name: string; alive: number; dead: number; feeds: number; last_fed_at: string | null; next_death: string | null }[]
  strongest: { username: string; word: string; level: Level; kg: number; golden: boolean; feeds: number; added_at: string; alive: boolean; sold?: boolean }[]
  dead_fish: { username: string; word: string; level: Level; feeds: number; added_at: string; died_at: string }[]
}

const when = (iso: string | null, lang: Lang) =>
  iso ? new Date(iso).toLocaleString(LOCALES[lang], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' }) : '—'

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
  const t = getT()
  const lang = getLang()
  const w = (iso: string | null) => when(iso, lang)
  const [{ data, error }, { data: decorData }] = await Promise.all([
    supabase.rpc('admin_aquarium_overview'),
    supabase.rpc('admin_aquarium_decor'), // migration 0040; no table without it
  ])
  const decor = (decorData ?? null) as { key: string; kind: string; price: number; active: boolean; bought: number; placed: number; credits: number }[] | null
  const tt = t as unknown as (k: string) => string
  const o = (data ?? null) as Overview | null
  const s: AquaSettings = o?.settings ?? { fish_cost: 200, feed_cost: 3, feed_hours: 24, max_hours: 168 }

  return (
    <div className="max-w-5xl">
      <h1 className="font-heading text-2xl text-ink">{t('aaq.title')}</h1>
      <p className="mt-2 text-sm text-ink/60">
        {t('aaq.intro')}
      </p>
      <div className="mt-6">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {error && (
          <Warning>
            <strong>{t('adm.dbNeeded')}</strong> {t('adm.runFirst', { file: '0030_aquarium.sql' })}
          </Warning>
        )}
      </div>

      <form action={saveAquariumSettingsAction} className="rounded-2xl border border-sand bg-white p-5" data-testid="aquarium-settings-form">
        <h2 className="font-heading text-lg text-ink">{t('aaq.prices')}</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">{t('aaq.fishCost')}</span>
            <input name="fish_cost" type="number" min={0} max={100000} step={1} required defaultValue={s.fish_cost} className="input w-32" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">{t('aaq.feedCost')}</span>
            <input name="feed_cost" type="number" min={0} max={10000} step={1} required defaultValue={s.feed_cost} className="input w-32" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">{t('aaq.feedHours')}</span>
            <input name="feed_hours" type="number" min={1} max={168} step={1} required defaultValue={s.feed_hours} className="input w-32" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-ink/70">{t('aaq.maxHours')}</span>
            <input name="max_hours" type="number" min={1} max={720} step={1} required defaultValue={s.max_hours} className="input w-32" />
          </label>
        </div>
        <p className="mt-2 text-xs text-ink/50">
          {t('aaq.note')}
        </p>
        <SubmitButton className="mt-4 rounded-xl bg-indigo px-5 py-2.5 text-sm font-medium text-paper shadow-sm transition active:scale-[0.97]">
          {t('aaq.save')}
        </SubmitButton>
      </form>

      {o?.sell && (
        <form action={saveAquariumSellAction} className="mt-6 rounded-2xl border border-sand bg-white p-5" data-testid="aquarium-sell-form">
          <h2 className="font-heading text-lg text-ink">{t('aaq.sellTitle')}</h2>
          <p className="mt-1 text-sm text-ink/60">{t('aaq.sellIntro')}</p>
          <p className="mt-4 text-sm font-semibold text-ink">{t('aaq.sellFish')}</p>
          <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-5">
            {(['N5', 'N4', 'N3', 'N2', 'N1'] as const).map((k) => (
              <label key={k} className="block">
                <span className="mb-1 block text-sm text-ink/70">{k}</span>
                <input name={`sell_${k}`} type="number" min={0} max={100000} step={1} required defaultValue={o.sell?.prices[k] ?? 0} className="input w-full" data-testid={`sell-${k}`} />
              </label>
            ))}
          </div>
          <p className="mt-4 text-sm font-semibold text-ink">{t('aaq.sellCreatures')}</p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(['common', 'rare', 'epic', 'legendary'] as const).map((k) => (
              <label key={k} className="block">
                <span className="mb-1 block text-sm text-ink/70">{t(`adm.rar.${k}`)}</span>
                <input name={`sell_${k}`} type="number" min={0} max={100000} step={1} required defaultValue={o.sell?.prices[k] ?? 0} className="input w-full" data-testid={`sell-${k}`} />
              </label>
            ))}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm text-ink/70">{t('aaq.goldenX')}</span>
              <input name="sell_golden_x" type="number" min={1} max={10} step={1} required defaultValue={o.sell.golden_x} className="input w-32" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-ink/70">{t('aaq.perDay')}</span>
              <input name="sell_per_day" type="number" min={-1} max={100} step={1} required defaultValue={o.sell.per_day} className="input w-32" data-testid="sell-per-day" />
              <span className="mt-1 block text-xs text-ink/50">{t('aaq.perDayHint')}</span>
            </label>
          </div>
          <SubmitButton className="mt-4 rounded-xl bg-indigo px-5 py-2.5 text-sm font-medium text-paper shadow-sm transition active:scale-[0.97]" data-testid="sell-save">
            {t('aaq.sellSave')}
          </SubmitButton>
        </form>
      )}

      {decor && decor.length > 0 && (
        <div className="mt-6 rounded-2xl border border-sand bg-white p-5" data-testid="aquarium-decor-admin">
          <h2 className="font-heading text-lg text-ink">{t('aaq.decTitle')}</h2>
          <p className="mt-1 text-sm text-ink/60">{t('aaq.decIntro')}</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-xs text-ink/60">
                  <th className="py-1.5 pr-2">{t('aaq.decItem')}</th>
                  <th className="py-1.5 pr-2">{t('aaq.decPrice')}</th>
                  <th className="py-1.5 pr-2">{t('aaq.decOn')}</th>
                  <th className="py-1.5 pr-2 text-right">{t('aaq.decBought')}</th>
                  <th className="py-1.5 pr-2 text-right">{t('aaq.decPlaced')}</th>
                  <th className="py-1.5 pr-2 text-right">{t('aaq.decCredits')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {decor.map((d) => {
                  const form = `decor-form-${d.key}`
                  return (
                    <tr key={d.key} className="border-t border-sand/70" data-testid={`decor-row-${d.key}`}>
                      <td className="py-1.5 pr-2 text-ink">{tt(`dec.item.${d.key}`)}</td>
                      <td className="py-1.5 pr-2">
                        <form id={form} action={saveDecorItemAction}>
                          <input type="hidden" name="key" value={d.key} />
                        </form>
                        <input form={form} name="price" type="number" min={0} max={100000} step={1} required defaultValue={d.price} className="input w-24" data-testid={`decor-price-${d.key}`} />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input form={form} name="active" type="checkbox" defaultChecked={d.active} className="h-4 w-4" data-testid={`decor-active-${d.key}`} />
                      </td>
                      <td className="py-1.5 pr-2 text-right tabular-nums">{d.bought}</td>
                      <td className="py-1.5 pr-2 text-right tabular-nums">{d.placed}</td>
                      <td className="py-1.5 pr-2 text-right tabular-nums">{d.credits.toLocaleString()}</td>
                      <td className="py-1.5">
                        <SubmitButton form={form} className="rounded-lg bg-indigo px-3 py-1.5 text-xs font-medium text-paper" data-testid={`decor-save-${d.key}`}>
                          {t('aaq.decSave')}
                        </SubmitButton>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {o && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4" data-testid="aquarium-totals">
            <Box label={t('aaq.bAquariums')} value={o.totals.aquariums} />
            <Box label={t('aaq.bAlive')} value={o.totals.alive} tone="text-[#0CA678]" />
            <Box label={t('aaq.bDying')} value={o.totals.dying} tone="text-[#E8590C]" />
            <Box label={t('aaq.bDead')} value={o.totals.dead} tone="text-coral" />
            <Box label={t('aaq.bFeeds')} value={o.totals.feeds} />
            <Box label={t('aaq.bCredits')} value={o.totals.credits} />
            {o.totals.sold !== undefined && <Box label={t('aaq.bSold')} value={o.totals.sold} tone="text-[#E67700]" />}
            {o.totals.sold_credits !== undefined && <Box label={t('aaq.bSoldCredits')} value={o.totals.sold_credits} tone="text-[#E67700]" />}
          </div>

          <h2 className="mt-8 font-heading text-lg text-ink">{t('aaq.strongest')}</h2>
          <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
            <table className="w-full text-sm" data-testid="aquarium-strongest">
              <thead className="bg-sand/30 text-left text-xs text-ink/60">
                <tr><th className="p-2">#</th><th className="p-2">{t('afr.thFish')}</th><th className="p-2">{t('aaq.thOwner')}</th><th className="p-2">{t('aaq.bFeeds')}</th><th className="p-2">{t('aaq.thWeight')}</th><th className="p-2">{t('aaq.thSince')}</th><th className="p-2">{t('aaq.thState')}</th></tr>
              </thead>
              <tbody>
                {o.strongest.length === 0 && <tr><td colSpan={7} className="p-3 text-ink/50">{t('aaq.noFish')}</td></tr>}
                {o.strongest.map((f, i) => (
                  <tr key={`${f.username}-${f.word}-${i}`} className="border-t border-sand/60">
                    <td className="p-2 text-ink/50">{i + 1}</td>
                    <td className="p-2" lang="ja">{FISH_EMOJI[f.level]} {f.golden && '✨'}{f.word} <span className="text-xs text-ink/50">{f.level}</span></td>
                    <td className="p-2"><Link className="text-indigo hover:underline" href={`/u/${f.username}`}>@{f.username}</Link></td>
                    <td className="p-2 font-semibold">{f.feeds}</td>
                    <td className="p-2">{f.kg} kg</td>
                    <td className="p-2 text-ink/60">{w(f.added_at)}</td>
                    <td className="p-2">{f.sold ? <span className="text-[#E67700]">💰 {t('aaq.sold')}</span> : f.alive ? <span className="text-[#0CA678]">{t('aaq.alive')}</span> : <span className="text-coral">{t('aaq.dead')}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-8 font-heading text-lg text-ink">{t('aaq.all')}</h2>
          <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
            <table className="w-full text-sm" data-testid="aquarium-list">
              <thead className="bg-sand/30 text-left text-xs text-ink/60">
                <tr><th className="p-2">{t('aaq.thStudent')}</th><th className="p-2">{t('aaq.thAlive')}</th><th className="p-2">{t('aaq.thDead')}</th><th className="p-2">{t('aaq.bFeeds')}</th><th className="p-2">{t('aaq.thLastFed')}</th><th className="p-2">{t('aaq.thNextDies')}</th></tr>
              </thead>
              <tbody>
                {o.aquariums.length === 0 && <tr><td colSpan={6} className="p-3 text-ink/50">{t('aaq.noAq')}</td></tr>}
                {o.aquariums.map((a) => (
                  <tr key={a.username} className="border-t border-sand/60">
                    <td className="p-2"><Link className="text-indigo hover:underline" href={`/u/${a.username}`}>{a.name || a.username}</Link> <span className="text-xs text-ink/50">@{a.username}</span></td>
                    <td className="p-2 text-[#0CA678]">{a.alive}</td>
                    <td className="p-2 text-coral">{a.dead}</td>
                    <td className="p-2">{a.feeds}</td>
                    <td className="p-2 text-ink/60">{w(a.last_fed_at)}</td>
                    <td className="p-2 text-ink/60">{w(a.next_death)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-8 font-heading text-lg text-ink">{t('aaq.deadTitle')}</h2>
          <div className="mt-2 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
            <table className="w-full text-sm" data-testid="aquarium-dead">
              <thead className="bg-sand/30 text-left text-xs text-ink/60">
                <tr><th className="p-2">{t('afr.thFish')}</th><th className="p-2">{t('aaq.thOwner')}</th><th className="p-2">{t('aaq.bFeeds')}</th><th className="p-2">{t('aaq.thAdded')}</th><th className="p-2">{t('aaq.thDied')}</th></tr>
              </thead>
              <tbody>
                {o.dead_fish.length === 0 && <tr><td colSpan={5} className="p-3 text-ink/50">{t('aaq.noDead')}</td></tr>}
                {o.dead_fish.map((f, i) => (
                  <tr key={`${f.username}-${f.died_at}-${i}`} className="border-t border-sand/60">
                    <td className="p-2" lang="ja">{FISH_EMOJI[f.level]} {f.word} <span className="text-xs text-ink/50">{f.level}</span></td>
                    <td className="p-2"><Link className="text-indigo hover:underline" href={`/u/${f.username}`}>@{f.username}</Link></td>
                    <td className="p-2">{f.feeds}</td>
                    <td className="p-2 text-ink/60">{w(f.added_at)}</td>
                    <td className="p-2 text-ink/60">{w(f.died_at)}</td>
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
