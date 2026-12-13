import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { Celebrations } from '@/components/celebrations'
import { JLPT_LEVELS } from '@/lib/types'
import { DECK_LOOK, FLASH_DECKS, type FlashSummary } from '@/lib/flashcards'

export const dynamic = 'force-dynamic'

export default async function FlashcardsPage({ searchParams }: { searchParams: { level?: string } }) {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_flashcards'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase, user } = await requireStudent()
  const t = getT()
  // Level: the one chosen, else the JLPT goal from My Page, else N5.
  let level = JLPT_LEVELS.includes(searchParams.level as never) ? (searchParams.level as string) : ''
  if (!level) {
    const { data: me } = await supabase.from('profiles').select('goal_level').eq('id', user.id).maybeSingle<{ goal_level: string | null }>()
    level = me?.goal_level && JLPT_LEVELS.includes(me.goal_level as never) ? me.goal_level : 'N5'
  }
  const { data, error } = await supabase.rpc('my_flashcard_summary')
  const summary = (data ?? { today: 0, decks: [] }) as FlashSummary
  const deck = (d: string) => summary.decks.find((x) => x.level === level && x.deck === d)
  const levelLearned = (lv: string) => summary.decks.filter((x) => x.level === lv).reduce((n, x) => n + x.learned, 0)

  return (
    <section className="mx-auto max-w-2xl px-4 py-5 sm:px-5 sm:py-10">
      {/* e.g. a 🔥 streak badge from today's 10th card */}
      <Celebrations lang={getLang()} userId={user.id} checkBadges />
      <h1 className="font-heading text-2xl text-ink sm:text-3xl">🎴 {t('fc.title')}</h1>
      <p className="mt-2 text-sm text-ink/60">{t('fc.intro')}</p>
      {error && <p className="mt-4 rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">{t('err.not_set_up')}</p>}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm shadow-sm ring-1 ring-sand">
        <span className="font-semibold text-ink" data-testid="fc-today">
          {t('fc.today', { n: summary.today })}
        </span>
        <span className="text-xs text-ink/55">{t('fc.streak')}</span>
      </div>

      <nav className="mt-4 grid grid-cols-5 gap-2" aria-label="JLPT">
        {JLPT_LEVELS.map((lv) => (
          <Link
            key={lv}
            href={`/flashcards?level=${lv}`}
            className={`rounded-xl px-2 py-2 text-center transition active:scale-95 ${
              lv === level ? 'bg-indigo text-white shadow-sm' : 'bg-white text-ink/70 ring-1 ring-sand hover:bg-sand/30'
            }`}
            aria-current={lv === level ? 'page' : undefined}
            data-testid={`fc-level-${lv}`}
          >
            <span className="block font-heading text-lg leading-tight">{lv}</span>
            <span className={`block text-[10px] ${lv === level ? 'text-white/80' : 'text-ink/45'}`}>✓ {levelLearned(lv)}</span>
          </Link>
        ))}
      </nav>

      <ul className="mt-4 space-y-3">
        {FLASH_DECKS.map((d) => {
          const s = deck(d)
          const look = DECK_LOOK[d]
          const toStudy = s ? s.missed + s.due + Math.min(s.new, 10) : 0
          const pct = s && s.total ? Math.round((100 * s.learned) / s.total) : 0
          return (
            <li key={d} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid={`fc-deck-${d}`}>
              <div className="flex items-center gap-3">
                <span lang="ja" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl ${look.tint} ${look.text}`} aria-hidden>
                  {look.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-heading text-lg leading-tight text-ink">
                    {level} · {t(`jlpt.${d}`)}
                  </p>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand/50">
                    <div className={`h-full rounded-full ${look.bar}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-ink/60" data-testid="fc-learned">
                    {t('fc.learnedBar', { learned: s?.learned ?? 0, total: s?.total ?? 0 })}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs" data-testid="fc-counts">
                {!!s?.missed && <span className="rounded-full bg-incorrect/10 px-2 py-0.5 font-semibold text-incorrect">{t('fc.missedN', { n: s.missed })}</span>}
                <span className="rounded-full bg-sun/20 px-2 py-0.5 font-semibold text-ink/80">{t('fc.dueNow', { n: s?.due ?? 0 })}</span>
                <span className="rounded-full bg-sand/50 px-2 py-0.5 text-ink/70">{t('fc.newN', { n: s?.new ?? 0 })}</span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {toStudy > 0 ? (
                  <Link
                    href={`/flashcards/study?level=${level}&deck=${d}`}
                    className="rounded-xl bg-indigo px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo/90 active:scale-[0.97]"
                    data-testid={`fc-study-${d}`}
                  >
                    {t('fc.study')} ({Math.min(toStudy, 20)}) →
                  </Link>
                ) : (
                  <span className="text-sm text-ink/50">{t('fc.empty')}</span>
                )}
                {!!s?.difficult && (
                  <Link href={`/flashcards/study?level=${level}&deck=${d}&mode=difficult`} className="rounded-xl px-3 py-2 text-sm text-indigo ring-1 ring-indigo/40 hover:bg-indigo/5" data-testid={`fc-difficult-${d}`}>
                    {t('fc.difficultN', { n: s.difficult })}
                  </Link>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
