import Link from 'next/link'
import { getSessionUser } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import type { DictKey } from '@/lib/i18n'
import { isContactTopic } from '@/lib/contact'
import { ContactForm } from '@/components/contact/contact-form'

export const dynamic = 'force-dynamic'

// Quick answers next to the form (each with a link where it helps).
const FAQ: { key: string; emoji: string; href?: string; link?: DictKey }[] = [
  { key: 'password', emoji: '🔑', href: '/forgot-password', link: 'auth.forgot' },
  { key: 'levels', emoji: '🌱', href: '/rules', link: 'nav.rules' },
  { key: 'fishing', emoji: '🎣', href: '/fishing', link: 'nav.fishing' },
  { key: 'wrong', emoji: '🐞', href: '/contact?topic=problem#form', link: 'contact.formTitle' },
  { key: 'school', emoji: '🏫', href: '/contact?topic=school#form', link: 'contact.formTitle' },
]

/**
 * Contact us (migration 0027): a form for everyone (logged in or not). Messages
 * are saved for the admins (Admin → Messages, with a 🔔); no email address is
 * shown here. Phones: one column; computers: form + quick answers side by side.
 */
export default async function ContactPage({ searchParams }: { searchParams: { topic?: string } }) {
  const t = getT()
  const lang = getLang()
  const topic = isContactTopic(searchParams.topic) ? searchParams.topic : 'question'

  // Logged in: fill in their name and email.
  let defaults = { name: '', email: '' }
  try {
    const { supabase, user } = await getSessionUser()
    if (user) {
      const { data } = await supabase.from('profiles').select('first_name, last_name').eq('id', user.id).maybeSingle<{ first_name: string | null; last_name: string | null }>()
      defaults = { name: [data?.first_name, data?.last_name].filter(Boolean).join(' ').trim(), email: user.email ?? '' }
    }
  } catch {
    // Supabase not configured: an empty form
  }

  const chips = [
    { emoji: '⏱️', text: t('contact.chip.reply') },
    { emoji: '🌏', text: t('contact.chip.langs') },
    { emoji: '🔒', text: t('contact.chip.private') },
  ]

  return (
    <div className="pb-14" data-testid="contact-page">
      {/* Hero */}
      <section className="px-4 pt-5 sm:px-5 sm:pt-10">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo via-[#4C4FE0] to-grape px-6 pb-10 pt-9 text-white shadow-xl shadow-indigo/20 sm:px-10 sm:pb-14 sm:pt-12 lg:pb-28">
          {/* decorations */}
          <span className="pointer-events-none absolute -right-6 -top-10 select-none font-heading text-[9rem] leading-none text-white/10 sm:text-[13rem]" aria-hidden>
            話
          </span>
          <span className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" aria-hidden />
          <span className="pointer-events-none absolute right-[18%] top-8 hidden text-4xl motion-safe:animate-drift sm:block" aria-hidden>
            💬
          </span>
          <span className="pointer-events-none absolute bottom-10 right-[8%] hidden text-3xl motion-safe:animate-drift-slow md:block" aria-hidden>
            ✉️
          </span>
          <span className="pointer-events-none absolute right-[32%] top-24 hidden text-2xl motion-safe:animate-drift-slow lg:block" aria-hidden>
            🌸
          </span>

          <div className="relative max-w-2xl">
            <p className={`text-xs font-bold uppercase text-white/75 ${lang === 'en' ? 'tracking-[0.18em]' : ''}`}>{t('contact.kicker')}</p>
            <h1 className="mt-2 font-heading text-4xl leading-tight sm:text-5xl">{t('contact.title')}</h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">{t('contact.lead')}</p>
            <ul className="mt-6 flex flex-wrap gap-2" data-testid="contact-chips">
              {chips.map((c) => (
                <li key={c.text} className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/25 backdrop-blur sm:text-sm">
                  <span aria-hidden>{c.emoji}</span>
                  {c.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Form + quick answers */}
      <section className="px-4 pt-5 sm:px-5 sm:pt-8">
        <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
          <div
            id="form"
            className="relative z-10 scroll-mt-24 rounded-3xl bg-white p-5 shadow-lg shadow-ink/5 ring-1 ring-sand sm:p-8 lg:-mt-24 lg:ml-6"
          >
            <h2 className="flex items-center gap-2 font-heading text-2xl text-ink">
              <span aria-hidden>✍️</span> {t('contact.formTitle')}
            </h2>
            <div className="mt-5">
              <ContactForm key={topic} lang={lang} initialTopic={topic} defaults={defaults} />
            </div>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24">
            <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-sand sm:p-6" data-testid="contact-faq">
              <h2 className="flex items-center gap-2 font-heading text-xl text-ink">
                <span aria-hidden>💡</span> {t('contact.faqTitle')}
              </h2>
              <ul className="mt-4 space-y-2">
                {FAQ.map((f) => (
                  <li key={f.key}>
                    <details className="group rounded-2xl bg-paper ring-1 ring-sand/70 open:bg-white open:ring-indigo/30">
                      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
                        <span className="text-lg" aria-hidden>
                          {f.emoji}
                        </span>
                        <span className="flex-1">{t(`contact.faq.${f.key}.q` as DictKey)}</span>
                        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-ink/40 transition group-open:rotate-180" fill="currentColor" aria-hidden>
                          <path d="M5.2 7.5a1 1 0 0 1 1.4 0L10 10.9l3.4-3.4a1 1 0 1 1 1.4 1.4l-4.1 4.1a1 1 0 0 1-1.4 0L5.2 8.9a1 1 0 0 1 0-1.4Z" />
                        </svg>
                      </summary>
                      <div className="px-4 pb-4 pl-12 text-sm leading-relaxed text-ink/70">
                        <p>{t(`contact.faq.${f.key}.a` as DictKey)}</p>
                        {f.href && f.link && (
                          <Link href={f.href} className="mt-2 inline-flex items-center gap-1 font-semibold text-indigo hover:underline">
                            {t(f.link)} <span aria-hidden>→</span>
                          </Link>
                        )}
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-mint to-[#0E8F87] p-5 text-white shadow-md shadow-mint/20 sm:p-6" data-testid="contact-school">
              <span className="pointer-events-none absolute -bottom-6 -right-3 select-none font-heading text-8xl leading-none text-white/15" aria-hidden>
                学
              </span>
              <p className="text-3xl" aria-hidden>
                🏫
              </p>
              <h2 className="mt-2 font-heading text-xl">{t('contact.schoolTitle')}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-white/90">{t('contact.schoolBody')}</p>
              <Link
                href="/contact?topic=school#form"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#0B7A55] shadow-sm transition hover:bg-white/90 active:scale-95"
                data-testid="contact-school-cta"
              >
                {t('contact.schoolCta')} <span aria-hidden>→</span>
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </div>
  )
}
