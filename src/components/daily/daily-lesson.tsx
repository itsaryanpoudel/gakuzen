'use client'

import Link from 'next/link'
import { useMemo, useRef, useState, useTransition } from 'react'
import { makeT, type DictKey, type Lang } from '@/lib/i18n'
import { Celebrations, Confetti } from '@/components/celebrations'
import { useJaVoice } from '@/components/zero/use-voice'
import { dailyReadPartAction } from '@/app/actions/daily'
import {
  THEME_EMOJI,
  exampleIn,
  meaningIn,
  noteIn,
  partTitle,
  sayOf,
  type DailyItem,
  type DailyPart,
  type DailyTheme,
  type ThemeProgress,
} from '@/lib/daily/themes'

function Speak({ onClick, label, small = false, testid = 'daily-sound' }: { onClick: () => void; label: string; small?: boolean; testid?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-indigo/10 text-indigo transition hover:bg-indigo/20 active:scale-90 ${small ? 'h-8 w-8 text-base' : 'h-11 w-11 text-xl'}`}
      data-testid={testid}
    >
      🔊
    </button>
  )
}

function ItemCard({ item, lang, listen, speak, isAdmin }: { item: DailyItem; lang: Lang; listen: boolean; speak: (s: string) => void; isAdmin: boolean }) {
  const t = makeT(lang)
  const [shown, setShown] = useState(false)
  const hide = listen && !shown
  const ex = exampleIn(item, lang)
  const note = noteIn(item, lang)
  return (
    <li className="relative rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="daily-item" data-status={item.status}>
      {isAdmin && item.status === 'draft' && (
        <span className="absolute right-3 top-3 rounded-md bg-sun px-1.5 py-0.5 text-[10px] font-bold text-ink" data-testid="daily-draft-badge">
          {t('daily.draft')}
        </span>
      )}
      <div className="flex items-start gap-3">
        <Speak onClick={() => speak(sayOf(item))} label={t('daily.listen')} />
        <div className="min-w-0 flex-1">
          {hide ? (
            <button
              type="button"
              onClick={() => setShown(true)}
              className="rounded-lg bg-indigo/5 px-3 py-1.5 text-sm font-semibold text-indigo"
              data-testid="daily-reveal"
            >
              👀 {t('daily.show')}
            </button>
          ) : (
            <>
              <p lang="ja" className="font-heading text-2xl leading-tight text-ink" data-testid="daily-ja">
                {item.ja}
              </p>
              {item.kana && item.kana !== item.ja && (
                <p lang="ja" className="text-sm text-ink/55">
                  {item.kana}
                </p>
              )}
            </>
          )}
          <p className="mt-1 text-[15px] font-semibold text-ink/80" data-testid="daily-meaning">
            {meaningIn(item, lang)}
          </p>
        </div>
      </div>
      {item.example_ja && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-paper px-3 py-2">
          <Speak onClick={() => speak(item.example_ja!)} label={t('daily.listenExample')} small testid="daily-sound-ex" />
          <div className="min-w-0 flex-1 text-sm">
            {hide ? <p className="tracking-widest text-ink/30">・・・・・</p> : <p lang="ja" className="text-ink">{item.example_ja}</p>}
            {ex && <p className="text-ink/55">{ex}</p>}
          </div>
        </div>
      )}
      {note && <p className="mt-2 text-xs leading-relaxed text-ink/60">💡 {note}</p>}
    </li>
  )
}

/** Themes whose lesson shows a red "this does not replace the real rules" note. */
const SAFETY_NOTE: Partial<Record<DailyTheme, DictKey>> = {
  factory_safety: 'daily.safetyNoteWork',
  disaster: 'daily.safetyNoteDisaster',
  health: 'daily.safetyNoteHealth',
}

export function DailyLesson({
  lang,
  theme,
  parts,
  hasQuiz,
  initialRead,
  progress,
  isAdmin,
  credits,
  userId,
}: {
  lang: Lang
  theme: DailyTheme
  parts: DailyPart[]
  hasQuiz: boolean
  initialRead: string[]
  progress: ThemeProgress | null
  isAdmin: boolean
  credits: number
  userId: string
}) {
  const t = makeT(lang)
  const voice = useJaVoice()
  const [read, setRead] = useState<Set<string>>(() => new Set(initialRead))
  const livePart = (p: DailyPart) => p.items.some((i) => i.status === 'published')
  const firstOpen = parts.find((p) => !read.has(p.id))?.id ?? null
  const [openId, setOpenId] = useState<string | null>(firstOpen)
  const [listen, setListen] = useState(false)
  const [pct, setPct] = useState(progress?.pct ?? 0)
  const [lessonDone, setLessonDone] = useState(progress?.lesson_done ?? false)
  const [gain, setGain] = useState(0)
  const [fire, setFire] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const refs = useRef<Record<string, HTMLDivElement | null>>({})
  const drafts = useMemo(() => parts.reduce((n, p) => n + p.items.filter((i) => i.status === 'draft').length, 0), [parts])
  const name = t(`daily.theme.${theme}` as DictKey)
  const total = parts.filter(livePart).length
  const readCount = parts.filter((p) => livePart(p) && read.has(p.id)).length

  const done = (part: DailyPart) => {
    setError(null)
    start(async () => {
      const r = await dailyReadPartAction(part.id)
      if (!r.ok) {
        setError(r.error ?? t('err.generic'))
        return
      }
      const next = new Set(read).add(part.id)
      setRead(next)
      if (typeof r.pct === 'number') setPct(r.pct)
      if (r.lesson_done && !lessonDone) {
        setLessonDone(true)
        setFire((f) => f + 1)
      }
      if (r.credits) setGain(r.credits)
      const after = parts.find((p) => !next.has(p.id) && livePart(p))
      setOpenId(after?.id ?? null)
      bringToTop(after ? after.id : '__end')
    })
  }

  // Put the next part's title just under the sticky header, so the student
  // starts that part fresh from its first word. iPhone Safari can stop a
  // smooth scroll half-way when the page changes under it (the part above
  // folds shut, the server data refreshes), so look again and snap there.
  const bringToTop = (key: string) => {
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    const target = () => {
      const el = refs.current[key]
      if (!el) return null
      const header = document.querySelector('header')
      const offset = (header ? header.getBoundingClientRect().bottom : 0) + 8
      return { now: el.getBoundingClientRect().top - offset, abs: el.getBoundingClientRect().top + window.scrollY - offset }
    }
    // Never pull the page back once the student scrolls by themselves.
    let userMoved = false
    const stop = () => { userMoved = true }
    window.addEventListener('touchstart', stop, { once: true, passive: true })
    window.addEventListener('wheel', stop, { once: true, passive: true })
    window.setTimeout(() => {
      window.removeEventListener('touchstart', stop)
      window.removeEventListener('wheel', stop)
    }, 2000)
    const go = (smooth: boolean) => {
      if (userMoved) return
      const t = target()
      if (t && Math.abs(t.now) > 4) window.scrollTo({ top: Math.max(0, t.abs), behavior: smooth ? 'smooth' : 'auto' })
    }
    requestAnimationFrame(() => requestAnimationFrame(() => go(true)))
    window.setTimeout(() => go(false), 900)
    window.setTimeout(() => go(false), 1800)
  }

  return (
    <section className="mx-auto max-w-2xl px-4 pb-16 pt-4" data-testid="daily-lesson">
      <Confetti fire={fire} />
      {gain > 0 && <Celebrations lang={lang} userId={userId} checkBadges />}
      <Link href="/daily" className="text-sm text-ink/60 hover:text-ink">
        ← {t('daily.title')}
      </Link>
      <div className="mt-2 flex items-center gap-3">
        <span className="text-4xl" aria-hidden>
          {THEME_EMOJI[theme]}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-2xl leading-tight text-ink">{name}</h1>
          <p className="text-xs text-ink/55">{t('daily.partsRead', { n: readCount, total })}</p>
        </div>
        <span className="font-heading text-2xl tabular-nums text-indigo" data-testid="daily-lesson-pct">
          {pct}%
        </span>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-sand/60">
        <div className="h-full rounded-full bg-gradient-to-r from-[#5C7CFA] to-[#2F5BD3] transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>

      {isAdmin && drafts > 0 && (
        <p className="mt-3 rounded-xl border border-sun bg-sun/15 px-3 py-2 text-xs text-ink" data-testid="daily-admin-preview">
          {t('daily.adminPreview', { n: drafts })}{' '}
          <Link href={`/admin/daily/${theme}`} className="font-semibold text-indigo underline">
            {t('daily.adminReview')}
          </Link>
        </p>
      )}

      {SAFETY_NOTE[theme] && parts.length > 0 && (
        <p className="mt-3 flex gap-2 rounded-xl border border-[#FFC9C9] bg-[#FFF5F5] px-3 py-2 text-xs leading-relaxed text-[#A61E1E]" data-testid="daily-safety-note">
          <span aria-hidden>⚠️</span>
          <span>{t(SAFETY_NOTE[theme]!)}</span>
        </p>
      )}

      {parts.length === 0 ? (
        <p className="mt-8 text-center text-sm text-ink/50" data-testid="daily-empty">
          {t('daily.nothingYet')}
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setListen((v) => !v)}
              aria-pressed={listen}
              className={`rounded-full px-4 py-2 text-sm font-semibold shadow-sm ring-1 transition active:scale-95 ${listen ? 'bg-indigo text-white ring-indigo' : 'bg-white text-ink ring-sand'}`}
              data-testid="daily-listen-toggle"
            >
              👂 {t('daily.listenOnly')}
            </button>
            <span className="text-xs text-ink/50">{listen ? t('daily.listenOnlyOn') : t('daily.listenOnlyOff')}</span>
          </div>
          <p className="mt-2 text-xs text-ink/50" data-testid={voice.ready ? 'daily-sound-tip' : 'daily-no-voice'}>
            {voice.ready ? `🔊 ${t('zero.soundTip')}` : t('zero.noVoice')}
          </p>

          <ol className="mt-4 space-y-3">
            {parts.map((part, i) => {
              const isOpen = openId === part.id
              const isRead = read.has(part.id)
              return (
                <li key={part.id}>
                  <div ref={(el) => { refs.current[part.id] = el }} className="scroll-mt-20" />
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : part.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left shadow-sm ring-1 transition ${isOpen ? 'bg-indigo/5 ring-indigo/30' : 'bg-white ring-sand'}`}
                    aria-expanded={isOpen}
                    data-testid="daily-part"
                    data-read={isRead ? '1' : '0'}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-heading text-sm ${isRead ? 'bg-correct text-white' : 'bg-indigo/10 text-indigo'}`}
                    >
                      {isRead ? '✓' : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-heading text-base leading-tight text-ink">{partTitle(part, lang)}</span>
                      <span className="text-xs text-ink/50">{t('daily.words', { n: part.items.length })}</span>
                    </span>
                    <span className="text-ink/40" aria-hidden>
                      {isOpen ? '▲' : '▼'}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="mt-3 animate-rise">
                      <ul className="grid gap-3 sm:grid-cols-2">
                        {part.items.map((it) => (
                          <ItemCard key={it.id} item={it} lang={lang} listen={listen} speak={voice.speak} isAdmin={isAdmin} />
                        ))}
                      </ul>
                      {livePart(part) ? (
                        <button
                          type="button"
                          onClick={() => done(part)}
                          disabled={pending}
                          className="mt-4 w-full rounded-2xl bg-correct py-3.5 font-heading text-lg text-white shadow-sm transition active:scale-[0.97] disabled:opacity-60"
                          data-testid="daily-part-done"
                        >
                          {isRead ? t('daily.partAgain') : t('daily.partDone')}
                        </button>
                      ) : (
                        <p className="mt-4 text-center text-xs text-ink/50">{t('daily.draftPart')}</p>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </>
      )}

      {error && <p className="mt-4 rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">{error}</p>}
      {gain > 0 && (
        <p className="mt-4 animate-rise rounded-xl bg-correct/10 px-4 py-2 text-center text-sm font-semibold text-correct" data-testid="daily-credits">
          {t('daily.creditsGot', { n: gain })}
        </p>
      )}

      <div ref={(el) => { refs.current.__end = el }} className="scroll-mt-20" />
      {total > 0 &&
        (hasQuiz ? (
          lessonDone ? (
            <div className="mt-6 animate-rise rounded-2xl bg-white p-5 text-center shadow-sm ring-1 ring-sand" data-testid="daily-lesson-complete">
              <p className="font-heading text-lg text-ink">🎉 {t('daily.lessonComplete')}</p>
              <p className="mt-1 text-sm text-ink/60">
                {progress?.quiz_passed || pct >= 100 ? t('daily.quizPassedNote', { n: progress?.quiz_best ?? 0 }) : t('daily.quizNext')}
              </p>
              <Link
                href={`/daily/${theme}/quiz`}
                className="mt-4 block animate-nudge rounded-2xl bg-vermillion py-4 font-heading text-lg text-white shadow-sm [--halo:224_49_49] active:scale-[0.97]"
                data-testid="daily-quiz-btn"
              >
                📝 {progress?.quiz_passed ? t('daily.quizAgain') : t('daily.quizStart')}
              </Link>
            </div>
          ) : (
            <p className="mt-6 rounded-2xl border-2 border-dashed border-ink/15 px-4 py-3 text-center text-sm text-ink/50" data-testid="daily-quiz-locked">
              🔒 {t('daily.quizLocked', { n: credits })}
            </p>
          )
        ) : (
          lessonDone && (
            <p className="mt-6 animate-rise rounded-2xl bg-correct/10 px-4 py-4 text-center font-heading text-lg text-correct" data-testid="daily-lesson-complete">
              🎉 {t('daily.themeComplete')}
            </p>
          )
        ))}
    </section>
  )
}
