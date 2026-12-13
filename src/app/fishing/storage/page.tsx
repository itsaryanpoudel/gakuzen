import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { kg, type FishLevel, type FishStorage } from '@/lib/fishing'

export const dynamic = 'force-dynamic'

const LEVELS: FishLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1']
const SHOW = 120

/** My fish storage (migration 0023): every fish I caught, with its kanji, reading and weight. */
export default async function FishStoragePage() {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_fishing'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase } = await requireStudent()
  const t = getT()
  const { data } = await supabase.rpc('my_fish_storage', { p_limit: SHOW, p_offset: 0 })
  const st = (data as FishStorage | null) ?? { fish: 0, kg: 0, levels: [], heaviest: null, list: [] }
  const byLevel = new Map(st.levels.map((l) => [l.level, l]))
  const h = st.heaviest

  return (
    <section className="mx-auto max-w-md px-4 py-5 sm:py-8" data-testid="fish-storage-page">
      <Link href="/fishing" className="text-sm font-semibold text-indigo hover:underline" data-testid="fish-storage-back">
        ← {t('fish.stBack')}
      </Link>
      <Link href="/aquarium" className="float-right text-sm font-semibold text-[#0B7285] hover:underline" data-testid="fish-storage-aquarium">
        {t('fish.aquariumLink')} →
      </Link>

      <div className="mt-3 overflow-hidden rounded-3xl bg-gradient-to-b from-[#0b3d66] via-[#11699c] to-[#19a0c9] p-5 text-white shadow-xl">
        <h1 className="font-heading text-3xl leading-tight">🧺 {t('fish.stTitle')}</h1>
        <p className="mt-1 text-sm text-white/85">{t('fish.stIntro')}</p>
        <p className="mt-3 font-heading text-3xl" data-testid="fish-storage-total">
          {t('fish.stTotal', { n: st.fish, kg: kg(st.kg) })}
        </p>
      </div>

      {st.fish === 0 ? (
        <div className="mt-4 rounded-2xl bg-white p-5 text-center shadow-sm ring-1 ring-sand" data-testid="fish-storage-empty">
          <p className="text-4xl" aria-hidden>
            🎣
          </p>
          <p className="mt-2 text-sm text-ink/60">{t('fish.stEmpty')}</p>
          <Link href="/fishing" className="mt-3 inline-block rounded-2xl bg-gradient-to-r from-[#ffb02e] to-[#ff6b3d] px-5 py-2.5 font-black text-white shadow">
            {t('fish.stGo')}
          </Link>
        </div>
      ) : (
        <>
          <h2 className="mt-5 font-heading text-lg text-ink">{t('fish.stByLevel')}</h2>
          <div className="mt-2 grid grid-cols-5 gap-1.5 text-center" data-testid="fish-storage-levels">
            {LEVELS.map((lv) => {
              const l = byLevel.get(lv)
              return (
                <div key={lv} className={`rounded-xl p-2 ring-1 ${l ? 'bg-white ring-sand' : 'bg-white/50 text-ink/40 ring-sand/60'}`}>
                  <p className="text-xs font-black text-indigo">{lv}</p>
                  <p className="font-heading text-lg text-ink">{l?.fish ?? 0}</p>
                  <p className="text-[10px] text-ink/50">{kg(l?.kg ?? 0)} kg</p>
                </div>
              )
            })}
          </div>

          {h && (
            <>
              <h2 className="mt-5 font-heading text-lg text-ink">{t('fish.stHeaviest')}</h2>
              <div className="mt-2 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#fff7cf] to-[#ffe08a] p-4 shadow-sm ring-1 ring-[#f5c84c]" data-testid="fish-storage-heaviest">
                <span className="text-4xl" aria-hidden>
                  {h.golden ? '🌟' : '🐟'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading text-2xl text-ink" lang="ja">
                    {h.word}
                  </p>
                  <p className="text-sm text-ink/70" lang="ja">
                    {h.reading}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-heading text-2xl text-ink">{kg(h.kg)} kg</p>
                  <p className="text-xs font-black text-indigo">{h.level}</p>
                </div>
              </div>
            </>
          )}

          <h2 className="mt-5 font-heading text-lg text-ink">{t('fish.stLatest')}</h2>
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="fish-storage-list">
            {st.list.map((f, i) => (
              <li
                key={`${f.at}-${i}`}
                className={`rounded-2xl p-3 shadow-sm ring-1 ${f.golden ? 'bg-gradient-to-br from-[#fff7cf] to-[#ffe08a] ring-[#f5c84c]' : 'bg-white ring-sand'}`}
                data-testid="fish-storage-item"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="rounded-full bg-indigo/10 px-1.5 py-0.5 text-[10px] font-black text-indigo">{f.level}</span>
                  <span className="text-xs font-bold text-ink/70">
                    {f.golden ? '✨ ' : ''}
                    {kg(f.kg)} kg
                  </span>
                </div>
                <p className="mt-1 truncate font-heading text-2xl text-ink" lang="ja">
                  {f.word}
                </p>
                <p className="truncate text-xs text-ink/60" lang="ja">
                  {f.reading}
                </p>
              </li>
            ))}
          </ul>
          {st.list.length < st.fish && <p className="mt-3 text-center text-xs text-ink/50">{t('fish.stShowing', { n: st.list.length })}</p>}
        </>
      )}
    </section>
  )
}
