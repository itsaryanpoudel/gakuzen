import Link from 'next/link'
import type { ReactNode } from 'react'
import { LOCALES, format, type Lang } from '@/lib/i18n'
import { LEGAL_UPDATED, getLegalTexts, type LegalBlock, type LegalKind } from '@/lib/i18n/legal'

// Colours per page: Privacy = teal → blue, Terms = deep navy → indigo.
const THEMES = {
  privacy: {
    hero: 'from-[#0B5E57] via-[#0E8F87] to-[#1D6FD1] shadow-[#0E8F87]/20',
    kanji: '守',
    floats: ['🔒', '🌸', '🛡️'],
    chip: 'bg-mint/10',
    dot: 'bg-mint',
    note: 'bg-mint/10 ring-mint/25',
    cta: 'from-[#0E8F87] to-[#0B5E57] shadow-[#0E8F87]/20',
    ctaText: 'text-[#0B5E57]',
  },
  terms: {
    hero: 'from-ink via-[#26357A] to-indigo shadow-indigo/20',
    kanji: '約',
    floats: ['📜', '🤝', '🌸'],
    chip: 'bg-indigo/10',
    dot: 'bg-indigo',
    note: 'bg-indigo/5 ring-indigo/20',
    cta: 'from-indigo to-grape shadow-indigo/20',
    ctaText: 'text-indigo',
  },
} as const

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\((\/[^)\s]*)\)/g

/** Turns **bold** and [text](/page) inside a sentence into bold text and links. */
function rich(text: string, tone: 'dark' | 'light' = 'dark'): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of Array.from(text.matchAll(INLINE))) {
    const at = m.index ?? 0
    if (at > last) out.push(text.slice(last, at))
    if (m[1] !== undefined) {
      out.push(
        <strong key={at} className={tone === 'dark' ? 'font-semibold text-ink' : 'font-semibold text-white'}>
          {m[1]}
        </strong>,
      )
    } else {
      out.push(
        <Link
          key={at}
          href={m[3]}
          className={
            tone === 'dark'
              ? 'font-semibold text-indigo underline decoration-indigo/30 underline-offset-2 transition hover:decoration-indigo'
              : 'font-semibold text-white underline decoration-white/50 underline-offset-2 transition hover:decoration-white'
          }
        >
          {m[2]}
        </Link>,
      )
    }
    last = at + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

/** The same text without the ** and [link](…) marks (for the browser tab description). */
export function plainText(text: string): string {
  return text.replace(INLINE, (_, bold, label) => bold ?? label)
}

function Block({ block, theme }: { block: LegalBlock; theme: (typeof THEMES)[LegalKind] }) {
  if ('p' in block) return <p>{rich(block.p)}</p>
  if ('note' in block) {
    return (
      <p className={`flex gap-3 rounded-2xl px-4 py-3 text-ink/80 ring-1 ${theme.note}`} data-testid="legal-note">
        <span aria-hidden>💡</span>
        <span>{rich(block.note)}</span>
      </p>
    )
  }
  if ('cards' in block) {
    return (
      <ul className="grid gap-3 sm:grid-cols-2" data-testid="legal-cards">
        {block.cards.map((c) => (
          <li key={c.title} className="rounded-2xl bg-paper p-4 ring-1 ring-sand/70">
            <h3 className="flex items-center gap-2 font-semibold text-ink">
              <span className="text-xl" aria-hidden>
                {c.emoji}
              </span>
              {c.title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink/70">{rich(c.text)}</p>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div>
      {block.lead && <p className="mb-3">{rich(block.lead)}</p>}
      <ul className="space-y-2.5">
        {block.list.map((item, i) => (
          <li key={i} className="flex gap-3">
            <span className={`mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full ${theme.dot}`} aria-hidden />
            <span className="min-w-0">{rich(item)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The Privacy Policy and Terms pages (same layout, own colours): a header
 * with a switch between the two pages and the "Last updated" date, four
 * "at a glance" cards, a list of contents (a fold-out box on phones, a list
 * that stays in view on computers), numbered sections, and a Contact box.
 */
export function LegalPage({ kind, lang }: { kind: LegalKind; lang: Lang }) {
  const texts = getLegalTexts(lang)
  const doc = texts[kind]
  const ui = texts.ui
  const theme = THEMES[kind]
  const other: LegalKind = kind === 'privacy' ? 'terms' : 'privacy'
  const date = new Date(`${LEGAL_UPDATED}T00:00:00Z`).toLocaleDateString(LOCALES[lang], { dateStyle: 'long', timeZone: 'UTC' })
  const num = (n: number) => n.toLocaleString(LOCALES[lang])

  const toc = (
    <ol className="space-y-0.5">
      {doc.sections.map((s, i) => (
        <li key={s.id}>
          <a
            href={`#${s.id}`}
            className="flex items-start gap-2.5 rounded-xl px-3 py-2 text-sm text-ink/70 transition hover:bg-sand/40 hover:text-ink"
            data-testid="legal-toc-link"
          >
            <span className="w-5 shrink-0 text-right tabular-nums text-ink/35">{num(i + 1)}</span>
            <span>{s.title}</span>
          </a>
        </li>
      ))}
    </ol>
  )

  const pill = (on: boolean) =>
    `flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition active:scale-95 ${
      on ? 'bg-white text-ink shadow-sm' : 'text-white/85 hover:bg-white/10 hover:text-white'
    }`

  return (
    <div id="top" className="pb-14" data-testid={`legal-${kind}`}>
      {/* Header */}
      <section className="px-4 pt-5 sm:px-5 sm:pt-10">
        <div
          className={`relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-gradient-to-br ${theme.hero} px-6 pb-10 pt-8 text-white shadow-xl sm:px-10 sm:pb-14 sm:pt-10 lg:pb-28`}
        >
          <span className="pointer-events-none absolute -right-6 -top-10 select-none font-heading text-[9rem] leading-none text-white/10 sm:text-[13rem]" aria-hidden>
            {theme.kanji}
          </span>
          <span className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" aria-hidden />
          <span className="pointer-events-none absolute right-[18%] top-10 hidden text-4xl motion-safe:animate-drift sm:block" aria-hidden>
            {theme.floats[0]}
          </span>
          <span className="pointer-events-none absolute bottom-10 right-[8%] hidden text-3xl motion-safe:animate-drift-slow md:block lg:bottom-auto lg:top-[48%]" aria-hidden>
            {theme.floats[1]}
          </span>
          <span className="pointer-events-none absolute right-[32%] top-28 hidden text-2xl motion-safe:animate-drift-slow lg:block" aria-hidden>
            {theme.floats[2]}
          </span>

          <div className="relative max-w-2xl">
            <nav className="inline-flex rounded-full bg-white/15 p-1 ring-1 ring-white/25 backdrop-blur" aria-label={`${ui.privacy} / ${ui.terms}`} data-testid="legal-switch">
              <Link href="/privacy" className={pill(kind === 'privacy')} aria-current={kind === 'privacy' ? 'page' : undefined} data-testid="legal-switch-privacy">
                <span aria-hidden>🔒</span> {ui.privacy}
              </Link>
              <Link href="/terms" className={pill(kind === 'terms')} aria-current={kind === 'terms' ? 'page' : undefined} data-testid="legal-switch-terms">
                <span aria-hidden>📜</span> {ui.terms}
              </Link>
            </nav>
            <p className={`mt-6 text-xs font-bold uppercase text-white/75 ${lang === 'en' ? 'tracking-[0.18em]' : ''}`}>{doc.kicker}</p>
            <h1 className="mt-2 font-heading text-4xl leading-tight sm:text-5xl">{doc.title}</h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">{rich(doc.intro, 'light')}</p>
            <p
              className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/25 backdrop-blur sm:text-sm"
              data-testid="legal-updated"
            >
              <span aria-hidden>🗓️</span>
              <time dateTime={LEGAL_UPDATED}>{format(ui.updated, { date })}</time>
            </p>
          </div>
        </div>
      </section>

      {/* At a glance */}
      <section className="px-4 pt-5 sm:px-5 sm:pt-8" aria-labelledby="legal-glance-title">
        <div className="relative z-10 mx-auto max-w-6xl lg:-mt-24 lg:px-6">
          <h2 id="legal-glance-title" className="sr-only">
            {ui.glance}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="legal-glance">
            {doc.glance.map((g) => (
              <li key={g.title} className="flex items-start gap-4 rounded-3xl bg-white p-4 shadow-lg shadow-ink/5 ring-1 ring-sand sm:block sm:p-5">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-2xl ${theme.chip}`} aria-hidden>
                  {g.emoji}
                </span>
                <div className="min-w-0">
                  <h3 className="font-heading text-lg leading-snug text-ink sm:mt-3">{g.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink/70">{g.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Contents + sections */}
      <section className="px-4 pt-5 sm:px-5 sm:pt-10">
        <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-10">
          <aside className="lg:sticky lg:top-24">
            <details className="group rounded-3xl bg-white shadow-sm ring-1 ring-sand lg:hidden" data-testid="legal-toc-mobile">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                <span aria-hidden>📑</span>
                <span className="flex-1">{ui.onThisPage}</span>
                <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-ink/40 transition group-open:rotate-180" fill="currentColor" aria-hidden>
                  <path d="M5.2 7.5a1 1 0 0 1 1.4 0L10 10.9l3.4-3.4a1 1 0 1 1 1.4 1.4l-4.1 4.1a1 1 0 0 1-1.4 0L5.2 8.9a1 1 0 0 1 0-1.4Z" />
                </svg>
              </summary>
              <div className="px-2 pb-3">{toc}</div>
            </details>
            <nav className="hidden lg:block" aria-label={ui.onThisPage} data-testid="legal-toc">
              <p className={`mb-2 px-3 text-xs font-bold uppercase text-ink/45 ${lang === 'en' ? 'tracking-[0.14em]' : ''}`}>{ui.onThisPage}</p>
              {toc}
            </nav>
          </aside>

          <article className="min-w-0 space-y-5">
            {doc.sections.map((s, i) => (
              <section
                key={s.id}
                id={s.id}
                aria-labelledby={`${s.id}-title`}
                className="scroll-mt-24 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand sm:p-8"
                data-testid="legal-section"
              >
                <h2 id={`${s.id}-title`} className="flex items-start gap-3 font-heading text-xl leading-snug text-ink sm:text-2xl">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xl ${theme.chip}`} aria-hidden>
                    {s.emoji}
                  </span>
                  <span className="pt-1">
                    <span className="mr-2 text-ink/30">{num(i + 1)}.</span>
                    {s.title}
                  </span>
                </h2>
                <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-ink/75 sm:text-base">
                  {s.blocks.map((b, j) => (
                    <Block key={j} block={b} theme={theme} />
                  ))}
                </div>
              </section>
            ))}

            <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${theme.cta} p-6 text-white shadow-md sm:p-8`} data-testid="legal-contact">
              <span className="pointer-events-none absolute -bottom-6 -right-3 select-none font-heading text-8xl leading-none text-white/15" aria-hidden>
                話
              </span>
              <h2 className="relative font-heading text-2xl">{doc.contactTitle}</h2>
              <p className="relative mt-1.5 text-sm leading-relaxed text-white/90 sm:text-base">{doc.contactBody}</p>
              <Link
                href="/contact?topic=question#form"
                className={`relative mt-5 inline-flex items-center gap-1.5 rounded-xl bg-white px-5 py-2.5 text-sm font-bold shadow-sm transition hover:bg-white/90 active:scale-95 ${theme.ctaText}`}
                data-testid="legal-contact-cta"
              >
                <span aria-hidden>✉️</span> {ui.contactCta} <span aria-hidden>→</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-sm">
              <Link href={`/${other}`} className="font-semibold text-indigo hover:underline" data-testid="legal-other">
                {ui.readOther[other]} →
              </Link>
              <a href="#top" className="text-ink/50 transition hover:text-ink">
                ↑ {ui.backToTop}
              </a>
            </div>
          </article>
        </div>
      </section>
    </div>
  )
}
