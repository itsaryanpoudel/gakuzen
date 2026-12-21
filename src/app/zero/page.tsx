import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { GakuzenSensei } from '@/components/zero/gakuzen-sensei'
import { LESSON_MARK, PART_EMOJI, ZERO_BUILT, ZERO_TOTAL, lessonKind, partOf, type PartId } from '@/lib/zero/course'
import { zeroText } from '@/lib/zero/text'
import { isOpen, isPassed, nextLesson, passedCount, playableUpTo, starTotal, zeroProgressFrom, type ZeroProgress } from '@/lib/zero/progress'

export const dynamic = 'force-dynamic'

const PARTS: PartId[] = [1, 2, 3, 4, 5, 6, 7]
const W = 320 // map column width
const STEP = 96 // height per stop

function lessonsOf(part: PartId) {
  return Array.from({ length: ZERO_TOTAL }, (_, i) => i + 1).filter((n) => partOf(n) === part)
}

type Stop = 'done' | 'open' | 'locked' | 'soon'

function stopState(p: ZeroProgress, n: number): Stop {
  if (isPassed(p, n)) return 'done'
  if (n > playableUpTo(p)) return 'soon'
  return isOpen(p, n) ? 'open' : 'locked'
}

export default async function ZeroMapPage() {
  const { supabase, user, profile } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const [{ data, error }, { data: me }, text] = await Promise.all([
    supabase.rpc('my_zero_progress'),
    supabase.from('profiles').select('first_name').eq('id', user.id).maybeSingle<{ first_name: string | null }>(),
    zeroText(lang),
  ])
  const p = zeroProgressFrom(data)
  const name = me?.first_name || profile.username
  const next = nextLesson(p)
  const passed = passedCount(p)
  const allDone = next === null
  const graduated = isPassed(p, ZERO_TOTAL)

  if (error) {
    return (
      <section className="mx-auto max-w-md px-4 py-10">
        <p className="rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">{t('err.not_set_up')}</p>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-md px-4 pb-16 pt-5" data-testid="zero-map">
      <h1 className="text-center font-heading text-2xl text-ink sm:text-3xl">🌱 {t('zero.title')}</h1>
      <p className="mt-1 text-center text-sm text-ink/60">{t('zero.tagline')}</p>

      {/* the sensei says hello */}
      <div className="mt-5 flex items-end gap-2">
        <GakuzenSensei pose={allDone ? 'cheer' : passed ? 'wave' : 'bow'} size={124} className="shrink-0" />
        <div className="relative mb-6 flex-1 animate-rise rounded-2xl bg-white px-4 py-3 text-[15px] leading-relaxed text-ink shadow-sm ring-1 ring-sand" data-testid="zero-hello">
          <span className="absolute -left-2 bottom-4 h-4 w-4 rotate-45 bg-white ring-1 ring-sand [clip-path:polygon(0_0,0_100%,100%_100%)]" aria-hidden />
          {!p.enabled
            ? t('zero.closed')
            : graduated
              ? t('zero.helloGrad', { name })
              : allDone
                ? t('zero.helloDone', { name })
                : passed === 0
                  ? t('zero.helloNew', { name })
                  : t('zero.hello', { name, n: next })}
        </div>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-2xl bg-white px-4 py-2.5 text-sm shadow-sm ring-1 ring-sand">
        <span className="whitespace-nowrap font-semibold text-ink" data-testid="zero-progress">
          {t('zero.progress', { n: passed, total: ZERO_TOTAL, stars: starTotal(p) })}
        </span>
        <span className="whitespace-nowrap text-xs text-ink/50">{t('zero.creditsNote', { n: p.credits.lesson, r: p.credits.review })}</span>
      </div>

      {p.enabled && next !== null && (
        <Link
          href={`/zero/lesson/${next}`}
          className="mt-4 block animate-nudge rounded-2xl bg-indigo py-4 text-center font-heading text-lg text-white shadow-sm [--halo:47_91_211] active:scale-[0.97]"
          data-testid="zero-continue-btn"
        >
          {passed === 0 ? t('zero.start') : t('zero.continueN', { n: next })} →
        </Link>
      )}

      {graduated && (
        <Link
          href="/zero/certificate"
          className="mt-4 block rounded-2xl bg-gradient-to-r from-[#FFD43B] to-[#F59F00] py-4 text-center font-heading text-lg text-ink shadow-sm active:scale-[0.97]"
          data-testid="zero-cert-btn"
        >
          {t('zero.cert.see')}
        </Link>
      )}

      {PARTS.map((part) => {
        const list = lessonsOf(part)
        const partDone = list.filter((n) => isPassed(p, n)).length
        const pts = list.map((_, i) => ({ x: W / 2 + Math.sin(i * 1.1) * 78, y: 50 + i * STEP }))
        const d = pts.map((pt, i) => (i === 0 ? `M ${pt.x} ${pt.y}` : `Q ${(pts[i - 1].x + pt.x) / 2 + (i % 2 ? 40 : -40)} ${(pts[i - 1].y + pt.y) / 2} ${pt.x} ${pt.y}`)).join(' ')
        return (
          <div key={part} className="mt-8" data-testid={`zero-part-${part}`}>
            <div className="flex items-center gap-3">
              <span lang="ja" className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo/10 font-heading text-lg text-indigo" aria-hidden>
                {PART_EMOJI[part]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/45">{part < 7 ? t('zero.part', { n: part }) : '🎓'}</p>
                <h2 className="font-heading text-lg leading-tight text-ink">{text.parts[part]}</h2>
              </div>
              <span className="text-xs font-semibold text-ink/50">
                {partDone}/{list.length}
              </span>
            </div>
            <div className="relative mx-auto mt-2" style={{ width: W, height: 50 + (list.length - 1) * STEP + 60 }}>
              <svg className="absolute inset-0" width={W} height={50 + (list.length - 1) * STEP + 60} aria-hidden>
                <path d={d} fill="none" stroke="#DCE3EF" strokeWidth={10} strokeLinecap="round" strokeDasharray="2 18" />
              </svg>
              {list.map((n, i) => {
                const st = stopState(p, n)
                const kind = lessonKind(n)
                const big = kind !== 'lesson'
                const size = big ? 74 : 62
                const stars = p.rows[n]?.stars ?? 0
                const look =
                  st === 'done'
                    ? big
                      ? 'bg-gradient-to-b from-[#FFD43B] to-[#F59F00] text-white'
                      : 'bg-gradient-to-b from-[#38D9A9] to-[#0CA678] text-white'
                    : st === 'open'
                      ? 'bg-gradient-to-b from-[#5C7CFA] to-[#2F5BD3] text-white ring-4 ring-indigo/25'
                      : st === 'soon'
                        ? 'border-2 border-dashed border-ink/15 bg-white/60 text-ink/30'
                        : 'bg-[#E9EDF4] text-ink/35'
                const inner = (
                  <>
                    <span lang="ja" className={`font-heading leading-none ${LESSON_MARK[n].length > 2 ? 'text-base' : LESSON_MARK[n].length > 1 ? 'text-xl' : 'text-[1.7rem]'}`}>
                      {LESSON_MARK[n]}
                    </span>
                    {st === 'locked' && <span className="absolute -bottom-1 -right-1 rounded-full bg-white px-1 text-xs shadow-sm">🔒</span>}
                  </>
                )
                const label = `${t('zero.lesson', { n })}: ${text.titles[n]}`
                return (
                  <div key={n} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: pts[i].x, top: pts[i].y }}>
                    {st === 'open' && p.enabled ? (
                      <Link
                        href={`/zero/lesson/${n}`}
                        aria-label={label}
                        className={`relative flex animate-nudge items-center justify-center rounded-full shadow-md [--halo:47_91_211] active:scale-95 ${look}`}
                        style={{ width: size, height: size }}
                        data-testid={`zero-stop-${n}`}
                        data-state={st}
                      >
                        {inner}
                      </Link>
                    ) : st === 'done' && p.enabled ? (
                      <Link
                        href={`/zero/lesson/${n}`}
                        aria-label={label}
                        className={`relative flex items-center justify-center rounded-full shadow-sm active:scale-95 ${look}`}
                        style={{ width: size, height: size }}
                        data-testid={`zero-stop-${n}`}
                        data-state={st}
                      >
                        {inner}
                      </Link>
                    ) : (
                      <span
                        aria-label={label}
                        title={st === 'soon' ? t('zero.soon') : t('zero.locked')}
                        className={`relative flex items-center justify-center rounded-full ${look}`}
                        style={{ width: size, height: size }}
                        data-testid={`zero-stop-${n}`}
                        data-state={st}
                      >
                        {inner}
                      </span>
                    )}
                    <span className="mt-1 max-w-[9rem] text-center text-[11px] leading-tight text-ink/60">
                      {st === 'done' ? (
                        <span className="tracking-tighter" aria-label={`${stars}/3`}>
                          {'⭐'.repeat(stars)}
                          <span className="opacity-25">{'⭐'.repeat(3 - stars)}</span>
                        </span>
                      ) : st === 'soon' ? (
                        t('zero.soon')
                      ) : (
                        <>
                          {n}. {kind === 'review' ? t('zero.review') : kind === 'grad' ? t('zero.grad') : text.titles[n].split(' — ')[0]}
                        </>
                      )}
                    </span>
                    {st === 'open' && p.enabled && (
                      <span className={`pointer-events-none absolute top-0 ${pts[i].x > W / 2 ? '-left-[4.5rem]' : '-right-[4.5rem]'}`} aria-hidden>
                        <GakuzenSensei pose="wave" size={64} />
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
      {ZERO_BUILT < ZERO_TOTAL && <p className="mt-6 text-center text-xs text-ink/45">{t('zero.moreSoon')}</p>}
    </section>
  )
}
