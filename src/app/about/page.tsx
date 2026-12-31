import type { Metadata } from 'next'
import Link from 'next/link'
import { getSessionUser } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { SITE_NAME, SITE_NAME_JA } from '@/lib/constants'
import { SITE_URL } from '@/lib/site-url'
import { HeroCanvas } from '@/components/about/hero-canvas'
import { KanjiDraw } from '@/components/about/kanji-draw'
import { KanaOrigin } from '@/components/about/kana-origin'
import { AboutMotion, StickyCta } from '@/components/about/about-motion'
import { GakuzenSensei } from '@/components/zero/gakuzen-sensei'

const QUESTIONS = 6500
const BADGES = 64
/** The founder's signature on the About page (owner chose: first name only, Sensei art instead of a photo). */
const FOUNDER_NAME = 'Aryan'
/** The owner's studio that makes Gakuzen (owner, 2026-12-31). A name, so it is not translated. */
const STUDIO_NAME = 'Threecut Studio'

export function generateMetadata(): Metadata {
  const t = getT()
  const title = t('about.metaTitle')
  const description = t('about.metaDesc')
  return {
    title,
    description,
    alternates: { canonical: '/about' },
    keywords: ['Gakuzen', '学善', 'JLPT', 'JLPT N5', 'JLPT N4', 'JLPT N3', 'JLPT N2', 'JLPT N1', 'learn Japanese', 'kanji', 'Japanese vocabulary', 'Japanese grammar', 'Japanese for Nepali', 'learn Japanese from zero', 'hiragana', 'katakana', 'Japanese for work in Japan', 'how to apply for JLPT'],
    openGraph: { title, description, url: '/about', siteName: SITE_NAME, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  }
}

/** A short "what is this" block with a feature title, text and a little animated demo. */
function Feature({ n, title, body, demo, flip }: { n: number; title: string; body: string; demo: React.ReactNode; flip?: boolean }) {
  return (
    <div className="grid items-center gap-6 md:grid-cols-2 md:gap-12" data-testid="about-feature">
      <div className={flip ? 'md:order-2' : ''} data-reveal={flip ? 'right' : 'left'}>
        <span className="font-heading text-sm font-bold text-quiz">0{n}</span>
        <h3 className="mt-1 font-heading text-2xl leading-snug text-ink sm:text-3xl">{title}</h3>
        <p className="mt-3 text-base leading-relaxed text-ink/70">{body}</p>
      </div>
      <div className={flip ? 'md:order-1' : ''} data-reveal={flip ? 'left' : 'right'}>
        {demo}
      </div>
    </div>
  )
}

const demoBox = 'relative mx-auto flex h-60 w-full max-w-sm items-center justify-center overflow-hidden rounded-3xl shadow-xl ring-1 ring-black/5 sm:h-64'

export default async function AboutPage() {
  const t = getT()
  const lang = getLang()
  let loggedIn = false
  try {
    loggedIn = !!(await getSessionUser()).user
  } catch {
    loggedIn = false
  }

  const faq = [1, 2, 3, 4, 5, 6, 7].map((i) => ({
    q: t(`about.q${i}` as 'about.q1'),
    a: t(`about.a${i}` as 'about.a1'),
  }))

  // What search engines read about the site (schema.org): who we are, this page, and the questions below.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'EducationalOrganization'],
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        alternateName: [SITE_NAME_JA, 'Gakuzen 学善'],
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/brand/logo-mark.png`,
        description: t('about.metaDesc'),
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: SITE_NAME,
        alternateName: SITE_NAME_JA,
        url: `${SITE_URL}/`,
        inLanguage: ['en', 'ja', 'ne'],
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'AboutPage',
        '@id': `${SITE_URL}/about#page`,
        url: `${SITE_URL}/about`,
        name: t('about.metaTitle'),
        description: t('about.metaDesc'),
        inLanguage: lang,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/about#faq`,
        mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    ],
  }

  const join = loggedIn ? (
    <Link href="/dashboard" className="about-shine relative overflow-hidden rounded-2xl bg-quiz px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-quiz/30 transition hover:bg-quiz-dark active:scale-[0.97]" data-testid="about-cta-dashboard">
      {t('about.ctaDash')} →
    </Link>
  ) : (
    <>
      <Link
        href="/register"
        className="about-shine relative overflow-hidden rounded-2xl bg-quiz px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-quiz/30 transition hover:bg-quiz-dark active:scale-[0.97]"
        data-testid="about-cta-register"
      >
        {t('about.ctaJoin')} →
      </Link>
      <Link
        href="/login"
        className="rounded-2xl bg-white/85 px-6 py-3.5 text-base font-semibold text-ink shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:bg-white active:scale-[0.97]"
        data-testid="about-cta-login"
      >
        {t('about.ctaLogin')}
      </Link>
    </>
  )

  return (
    <div className="overflow-x-clip" data-testid="about-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <AboutMotion />

      {/* ---------- 1. Hero: 3D Fuji, torii and sakura behind the headline */}
      <section id="about-hero" className="about-sky relative flex min-h-[88svh] items-end overflow-hidden sm:min-h-[82vh]">
        <HeroCanvas />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-paper via-paper/50 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] bg-[radial-gradient(70%_60%_at_25%_75%,rgba(243,246,251,0.85),transparent_70%)] sm:bg-[radial-gradient(45%_55%_at_22%_68%,rgba(243,246,251,0.8),transparent_70%)]" />
        <div className="relative mx-auto w-full max-w-5xl px-5 pb-12 pt-40 sm:pb-16">
          <p className="about-rise inline-flex items-center gap-2 rounded-full bg-white/75 px-3 py-1 text-xs font-bold uppercase tracking-wider text-quiz shadow-sm backdrop-blur" lang="ja">
            {t('about.eyebrow')}
          </p>
          <h1 className="about-rise mt-4 max-w-xl font-heading text-4xl leading-[1.12] text-ink sm:text-[3.4rem]" style={{ animationDelay: '120ms' }}>
            {t('about.h1')}
          </h1>
          <p className="about-rise mt-5 max-w-xl text-lg leading-relaxed text-ink/75 sm:text-xl" style={{ animationDelay: '240ms' }}>
            {t('about.lead')}
          </p>
          <div className="about-rise mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: '360ms' }}>
            {join}
          </div>
          <ul className="about-rise mt-6 flex flex-wrap gap-2 text-xs font-semibold text-ink/70" style={{ animationDelay: '480ms' }}>
            {[`🆓 ${t('about.chipFree')}`, `🎌 ${t('about.chipLevels')}`, `🌏 ${t('about.chipLangs')}`].map((c) => (
              <li key={c} className="rounded-full bg-white/70 px-3 py-1 ring-1 ring-black/5 backdrop-blur">
                {c}
              </li>
            ))}
          </ul>
          <p className="mt-10 hidden items-center gap-2 text-sm text-ink/50 sm:flex">
            <span className="about-bounce" aria-hidden>
              ↓
            </span>
            {t('about.scroll')}
          </p>
        </div>
      </section>

      {/* ---------- 2. The name: 学善 written stroke by stroke */}
      <section className="px-5 py-16 sm:py-24" aria-labelledby="about-name">
        <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2">
          <div data-reveal="left">
            <KanjiDraw again={t('about.nameAgain')} strokesLabel={t('about.nameStrokes')} />
          </div>
          <div data-reveal="right">
            <h2 id="about-name" className="font-heading text-3xl text-ink sm:text-4xl">
              {t('about.nameTitle')}
            </h2>
            <ul className="mt-5 space-y-2">
              <li className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-sand">
                <span className="font-heading text-3xl text-quiz" lang="ja">
                  学
                </span>
                <span className="font-semibold text-ink">{t('about.nameGaku')}</span>
              </li>
              <li className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-sand">
                <span className="font-heading text-3xl text-quiz" lang="ja">
                  善
                </span>
                <span className="font-semibold text-ink">{t('about.nameZen')}</span>
              </li>
            </ul>
            <p className="mt-5 leading-relaxed text-ink/70">{t('about.nameBody')}</p>
          </div>
        </div>
      </section>

      {/* ---------- 3. Numbers */}
      <section className="bg-navy px-5 py-12 text-white" aria-label="Gakuzen in numbers">
        <ul className="mx-auto grid max-w-5xl grid-cols-2 gap-6 text-center sm:grid-cols-5">
          {[
            { n: QUESTIONS, s: '+', label: t('about.statQ') },
            { n: 5, s: '', label: t('about.statLv') },
            { n: BADGES, s: '', label: t('about.statBadges') },
            { n: 3, s: '', label: t('about.statLangs') },
            { n: 0, s: '', label: t('about.statFree') },
          ].map((x, i) => (
            <li key={x.label} className={i === 4 ? 'col-span-2 sm:col-span-1' : ''} data-reveal>
              <p className="font-heading text-4xl font-bold text-[#ffd34d] sm:text-5xl" data-count={x.n || undefined} data-suffix={x.s} data-testid="about-stat">
                {x.n.toLocaleString('en-US')}
                {x.s}
              </p>
              <p className="mt-1 text-sm text-white/75">{x.label}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- 4. Did you know: kana come from kanji */}
      <section className="bg-gradient-to-b from-[#fff4ef] to-paper px-5 py-16 sm:py-24" aria-labelledby="about-kana">
        <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-[1fr_auto]">
          <div data-reveal="left">
            <h2 id="about-kana" className="font-heading text-3xl text-ink sm:text-4xl">
              {t('about.kanaTitle')}
            </h2>
            <p className="mt-4 max-w-xl leading-relaxed text-ink/70">{t('about.kanaBody')}</p>
          </div>
          <div data-reveal="right">
            <KanaOrigin fromLabel={t('about.kanaFrom')} />
          </div>
        </div>
      </section>

      {/* ---------- 5. Features with little live demos */}
      <section className="px-5 py-16 sm:py-24" aria-labelledby="about-features">
        <div className="mx-auto max-w-5xl">
          <div className="text-center" data-reveal>
            <h2 id="about-features" className="font-heading text-3xl text-ink sm:text-4xl">
              {t('about.featTitle')}
            </h2>
            <p className="mt-3 text-ink/60">{t('about.featSub')}</p>
          </div>
          <div className="mt-14 space-y-20 sm:space-y-28">
            <Feature
              n={1}
              title={t('about.fZeroTitle')}
              body={t('about.fZeroBody')}
              demo={
                <div className={`${demoBox} bg-gradient-to-br from-[#f3f0ff] to-[#ffe3ec]`} aria-hidden data-testid="about-demo-zero">
                  <div className="flex items-end gap-3">
                    {[
                      { k: 'あ', c: 'from-[#FF8FAB] to-[#E64980]' },
                      { k: 'ア', c: 'from-[#B197FC] to-[#7048E8]' },
                      { k: '一', c: 'from-[#63E6BE] to-[#0CA678]' },
                      { k: '文', c: 'from-[#74C0FC] to-[#1C7ED6]' },
                    ].map((x, i) => (
                      <div key={x.k} className="flex flex-col items-center gap-1">
                        <span
                          className={`about-badge flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${x.c} font-heading text-3xl text-white shadow-md`}
                          style={{ animationDelay: `${i * 0.35}s` }}
                          lang="ja"
                        >
                          {x.k}
                        </span>
                        <span className="text-[10px] font-bold text-ink/50">
                          {t('about.demoLesson')} {[1, 14, 22, 43][i]}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="absolute inset-x-0 bottom-6 flex justify-center">
                    <span className="about-float rounded-full bg-gradient-to-r from-[#FFD43B] to-[#F59F00] px-4 py-1.5 text-sm font-black text-white shadow-lg">
                      🎓 {t('about.demoCert')}
                    </span>
                  </div>
                </div>
              }
            />
            <Feature
              n={2}
              flip
              title={t('about.f1Title')}
              body={t('about.f1Body')}
              demo={
                <div className={`${demoBox} bg-gradient-to-br from-[#eef3ff] to-[#dfe8ff]`} aria-hidden>
                  <div className="w-64 rounded-2xl bg-white p-4 shadow-lg">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-indigo/10 px-2 py-0.5 text-[11px] font-black text-indigo">N4 · 漢字</span>
                      <svg viewBox="0 0 36 36" className="h-8 w-8 -rotate-90">
                        <circle cx="18" cy="18" r="15" fill="none" stroke="#DCE3EF" strokeWidth="4" />
                        <circle className="about-timer" cx="18" cy="18" r="15" fill="none" stroke="#2F5BD3" strokeWidth="4" strokeLinecap="round" pathLength={1} />
                      </svg>
                    </div>
                    <p className="mt-2 text-center font-heading text-4xl text-ink" lang="ja">
                      先生
                    </p>
                    <p className="text-center text-[11px] text-ink/50">{t('about.demoQuizQ')}</p>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-semibold" lang="ja">
                      <span className="rounded-xl px-2 py-2 text-center ring-1 ring-sand">せいせい</span>
                      <span className="about-pick rounded-xl px-2 py-2 text-center">せんせい</span>
                      <span className="rounded-xl px-2 py-2 text-center ring-1 ring-sand">さきせい</span>
                      <span className="rounded-xl px-2 py-2 text-center ring-1 ring-sand">せんしょう</span>
                    </div>
                  </div>
                  <span className="about-plus absolute right-8 top-8 rounded-full bg-correct px-3 py-1 text-sm font-black text-white shadow">+1 ✓</span>
                </div>
              }
            />
            <Feature
              n={3}
              title={t('about.fDailyTitle')}
              body={t('about.fDailyBody')}
              demo={
                <div className={`${demoBox} bg-gradient-to-br from-[#fff4e6] to-[#ffe8cc]`} aria-hidden data-testid="about-demo-daily">
                  <div className="mt-8 grid grid-cols-5 gap-2.5">
                    {['🔢', '👋', '🦺', '🆘', '🤝', '🏥', '🏠', '🚃', '🍙', '💴'].map((e, i) => (
                      <span
                        key={e}
                        className="about-float flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-2xl shadow-md"
                        style={{ animationDelay: `${-i * 0.3}s` }}
                      >
                        {e}
                      </span>
                    ))}
                  </div>
                  <span className="absolute left-1/2 top-5 -translate-x-1/2 rounded-full bg-white/85 px-3 py-1 font-heading text-sm text-[#C2410C] shadow-sm" lang="ja">
                    日常生活
                  </span>
                </div>
              }
            />
            <Feature
              n={4}
              flip
              title={t('about.f2Title')}
              body={t('about.f2Body')}
              demo={
                <div className={`${demoBox} bg-gradient-to-br from-[#fff3e0] to-[#ffe2c2]`} style={{ perspective: '900px' }} aria-hidden>
                  <div className="about-flip relative h-40 w-56">
                    <div className="about-face absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-white shadow-xl ring-1 ring-black/5">
                      <span className="font-heading text-6xl text-ink" lang="ja">
                        猫
                      </span>
                      <span className="mt-1 text-[11px] font-bold uppercase tracking-wide text-ink/40">N5</span>
                    </div>
                    <div className="about-face about-back absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-sun text-white shadow-xl">
                      <span className="font-heading text-4xl" lang="ja">
                        ねこ
                      </span>
                      <span className="mt-1 text-lg font-semibold">🐈 {t('about.demoCard')}</span>
                    </div>
                  </div>
                  <span className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-[#b45309] shadow-sm">🔥 7</span>
                </div>
              }
            />
            <Feature
              n={5}
              title={t('about.f3Title')}
              body={t('about.f3Body')}
              demo={
                <div className={`${demoBox} bg-gradient-to-b from-[#0b3d66] via-[#11699c] to-[#0b4f7c]`} aria-hidden>
                  <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-2xl bg-white px-4 py-1.5 text-center shadow-lg">
                    <p className="text-[9px] font-bold uppercase text-ink/45">{t('about.demoTap')}</p>
                    <p className="font-heading text-3xl text-ink" lang="ja">
                      魚
                    </p>
                  </div>
                  {[
                    { r: 'さかな', top: '48%', d: '7s', delay: '0s', c: '#ffd34d', gold: true },
                    { r: 'うお', top: '64%', d: '9s', delay: '-3s', c: '#ff8fab' },
                    { r: 'しま', top: '80%', d: '8s', delay: '-5s', c: '#7dffb6' },
                  ].map((f) => (
                    <div key={f.r} className="about-swim absolute left-0 flex flex-col items-center" style={{ top: f.top, animationDuration: f.d, animationDelay: f.delay }}>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold shadow ${f.gold ? 'bg-[#ffd34d] text-[#5a3d00]' : 'bg-white text-ink'}`} lang="ja">
                        {f.r}
                      </span>
                      <span className="about-wiggle text-3xl" style={{ filter: `drop-shadow(0 0 6px ${f.c})` }}>
                        🐟
                      </span>
                    </div>
                  ))}
                  <div className="about-hook absolute right-10 top-0 flex flex-col items-center">
                    <span className="h-24 w-px bg-white/70" />
                    <span className="-mt-1 text-lg text-white">⌐</span>
                  </div>
                </div>
              }
            />
            <Feature
              n={6}
              flip
              title={t('about.f4Title')}
              body={t('about.f4Body')}
              demo={
                <div className={`${demoBox} bg-gradient-to-br from-[#2a1b54] to-[#7048E8]`} aria-hidden>
                  <div className="w-64 space-y-4 text-white">
                    <p className="text-center font-heading text-4xl">⚔️</p>
                    {[
                      { who: t('about.demoYou'), cls: 'about-race-a bg-gradient-to-r from-[#ffd34d] to-[#ff8a3d]' },
                      { who: t('about.demoFriend'), cls: 'about-race-b bg-gradient-to-r from-[#7dffb6] to-[#38d9a9]' },
                    ].map((p) => (
                      <div key={p.who}>
                        <p className="mb-1 text-xs font-bold text-white/80">{p.who}</p>
                        <div className="h-4 overflow-hidden rounded-full bg-white/15">
                          <div className={`h-full rounded-full ${p.cls}`} />
                        </div>
                      </div>
                    ))}
                    <p className="text-center text-xs font-bold text-white/70">60 s · kg</p>
                  </div>
                </div>
              }
            />
            <Feature
              n={7}
              title={t('about.f5Title')}
              body={t('about.f5Body')}
              demo={
                <div className={`${demoBox} bg-gradient-to-br from-[#f3f0ff] to-[#e5dbff]`} aria-hidden>
                  <div className="relative mr-4 h-32 w-32">
                    <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                      <circle cx="60" cy="60" r="50" fill="none" stroke="#DCE3EF" strokeWidth="12" />
                      <circle className="about-ring" cx="60" cy="60" r="50" fill="none" stroke="#7048E8" strokeWidth="12" strokeLinecap="round" pathLength={1} />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-[10px] font-bold uppercase text-ink/45">{t('about.demoLevel')}</span>
                      <span className="font-heading text-4xl text-ink">12</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {['🎯', '🔥', '🎣', '👑'].map((b, i) => (
                      <span
                        key={b}
                        className="about-badge flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#FFD43B] to-[#F59F00] text-2xl shadow-md"
                        style={{ animationDelay: `${i * 0.35}s` }}
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              }
            />
            <Feature
              n={8}
              flip
              title={t('about.f6Title')}
              body={t('about.f6Body')}
              demo={
                <div className={`${demoBox} bg-gradient-to-br from-[#e6fcf5] to-[#c3fae8]`} aria-hidden>
                  <div className="grid grid-cols-3 gap-3 text-center text-xs font-bold text-ink/70">
                    {[
                      { e: '🤝', l: t('about.demoFriends') },
                      { e: '🏫', l: t('about.demoClass') },
                      { e: '📣', l: t('about.demoEvents') },
                    ].map((x, i) => (
                      <div key={x.l} className="about-bob flex flex-col items-center gap-1 rounded-2xl bg-white p-3 shadow-md" style={{ animationDelay: `${-i * 2}s` }}>
                        <span className="text-3xl">{x.e}</span>
                        {x.l}
                      </div>
                    ))}
                  </div>
                  {[20, 45, 70, 85].map((l, i) => (
                    <span key={l} className="about-bubble absolute bottom-2 h-2.5 w-2.5 rounded-full bg-mint/40" style={{ left: `${l}%`, animationDelay: `${i * 0.7}s` }} />
                  ))}
                </div>
              }
            />
          </div>
        </div>
      </section>

      {/* ---------- 6. Three steps + phone */}
      <section className="bg-white px-5 py-16 sm:py-24" aria-labelledby="about-steps">
        <div className="mx-auto max-w-5xl">
          <h2 id="about-steps" className="text-center font-heading text-3xl text-ink sm:text-4xl" data-reveal>
            {t('about.stepsTitle')}
          </h2>
          <ol className="mt-10 grid gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <li key={i} className="rounded-3xl bg-paper p-6 ring-1 ring-sand" data-reveal style={{ transitionDelay: `${(i - 1) * 120}ms` }}>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-quiz font-heading text-lg font-bold text-white">{i}</span>
                <h3 className="mt-4 font-heading text-xl text-ink">{t(`about.s${i}Title` as 'about.s1Title')}</h3>
                <p className="mt-1 text-sm text-ink/65">{t(`about.s${i}Body` as 'about.s1Body')}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex items-center gap-4 rounded-3xl bg-gradient-to-r from-indigo to-grape p-6 text-white" data-reveal>
            <span className="text-4xl" aria-hidden>
              📱
            </span>
            <div>
              <h3 className="font-heading text-xl">{t('about.appTitle')}</h3>
              <p className="mt-1 text-sm text-white/85">{t('about.appBody')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 7. Questions (also read by search engines) */}
      <section className="px-5 py-16 sm:py-24" aria-labelledby="about-faq">
        <div className="mx-auto max-w-3xl">
          <h2 id="about-faq" className="text-center font-heading text-3xl text-ink sm:text-4xl" data-reveal>
            {t('about.faqTitle')}
          </h2>
          <div className="mt-8 space-y-3">
            {faq.map((f) => (
              <details key={f.q} className="group rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand open:ring-quiz/30" data-reveal data-testid="about-faq">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink">
                  {f.q}
                  <span className="text-xl text-quiz transition group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 leading-relaxed text-ink/70">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- 7b. A note from the founder (first name only; Sensei art, no photo) */}
      <section className="bg-white px-5 py-16 sm:py-24" aria-labelledby="about-founder" data-testid="about-founder">
        <div className="mx-auto max-w-3xl" data-reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#fffaf0] to-[#fdf1dc] p-6 shadow-sm ring-1 ring-[#f1dfbd] sm:p-10">
            <span className="pointer-events-none absolute -right-4 -top-6 font-heading text-[9rem] leading-none text-quiz/[0.06]" lang="ja" aria-hidden>
              善
            </span>
            <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:gap-8">
              <GakuzenSensei pose="bow" size={128} className="shrink-0" label={t('about.founderArt')} />
              <div className="text-center sm:text-left">
                <p className={`font-bold text-quiz ${lang === 'ne' ? 'text-sm' : 'text-xs uppercase tracking-[0.18em]'}`}>{t('about.founderEyebrow')}</p>
                <h2 id="about-founder" className="mt-2 font-heading text-3xl text-ink sm:text-4xl">
                  {t('about.founderTitle')}
                </h2>
                <div className="mt-5 space-y-4 text-left leading-relaxed text-ink/75">
                  <p>{t('about.founderP1')}</p>
                  <p>{t('about.founderP2')}</p>
                  <p className="font-semibold text-ink">{t('about.founderP3')}</p>
                </div>
                <div className="mt-6 flex flex-col items-center gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="text-center sm:text-left">
                    <p className="font-heading text-3xl text-ink" data-testid="about-founder-name">
                      {FOUNDER_NAME}
                    </p>
                    <p className="text-sm text-ink/55">{t('about.founderRole')}</p>
                    <p className="mt-1 text-sm font-semibold text-ink/70" data-testid="about-studio">
                      {t('about.studio', { studio: STUDIO_NAME })}
                    </p>
                  </div>
                  <Link
                    href="/contact"
                    className="rounded-full bg-quiz px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-quiz/90 focus:outline-none focus-visible:ring-4 focus-visible:ring-quiz/30"
                  >
                    ✉️ {t('about.founderContact')}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 8. Final call to action */}
      <section id="about-join" className="relative overflow-hidden px-5 pb-24 pt-16 sm:pb-28" aria-labelledby="about-final">
        <div className="about-glow pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(200,16,46,0.18),transparent_65%)]" />
        <div className="relative mx-auto max-w-3xl text-center" data-reveal>
          <p className="font-heading text-7xl text-quiz sm:text-8xl" lang="ja" aria-hidden>
            あ
          </p>
          <h2 id="about-final" className="mt-2 font-heading text-3xl text-ink sm:text-5xl">
            {t('about.finalTitle')}
          </h2>
          <p className="mt-4 text-lg text-ink/70">{t('about.finalBody')}</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">{join}</div>
          <p className="mt-10 text-[11px] text-ink/40">
            {t('about.credit')}{' '}
            <a href="http://kanjivg.tagaini.net" className="underline" rel="noopener" target="_blank">
              kanjivg.tagaini.net
            </a>
          </p>
        </div>
      </section>

      {!loggedIn && (
        <StickyCta>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">🌸 {t('about.stickyText')}</span>
          <Link href="/login" className="shrink-0 rounded-xl px-3 py-2 text-sm font-semibold text-white/80 hover:text-white">
            {t('about.ctaLogin')}
          </Link>
          <Link href="/register" className="shrink-0 rounded-xl bg-quiz px-4 py-2 text-sm font-bold text-white hover:bg-quiz-dark" data-testid="about-sticky-register">
            {t('about.ctaJoin')}
          </Link>
        </StickyCta>
      )}
    </div>
  )
}
