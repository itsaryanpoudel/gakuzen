'use client'

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { makeT, type DictKey, type Lang } from '@/lib/i18n'
import { CONTACT_EMOJI, CONTACT_LIMITS, CONTACT_TOPICS, looksLikeEmail, type ContactTopic } from '@/lib/contact'
import { sendContactMessageAction } from '@/app/actions/contact'
import { Spinner } from '@/components/ui/spinner'

type Field = 'name' | 'email' | 'message'

/**
 * Contact page form (migration 0027): topic chips, name, email, message.
 * Checks the fields first (texts in the visitor's language), then saves the
 * message for the admins. After sending: a thank-you card.
 */
export function ContactForm({
  lang,
  initialTopic,
  defaults,
}: {
  lang: Lang
  initialTopic: ContactTopic
  /** logged in: their name and email, already filled in */
  defaults: { name: string; email: string }
}) {
  const t = useMemo(() => makeT(lang), [lang])
  const [topic, setTopic] = useState<ContactTopic>(initialTopic)
  const [name, setName] = useState(defaults.name)
  const [email, setEmail] = useState(defaults.email)
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<{ text: string; field?: Field } | null>(null)
  const [sent, setSent] = useState<{ name: string; email: string } | null>(null)

  const count = message.trim().length

  // After sending, bring the thank-you card into view (the form above it was taller).
  const sentRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (sent) sentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [sent])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (sending) return
    const n = name.trim()
    if (!n || n.length > CONTACT_LIMITS.name) return setError({ text: t('err.contact_invalid_name'), field: 'name' })
    if (!looksLikeEmail(email) || email.trim().length > CONTACT_LIMITS.email)
      return setError({ text: t('err.contact_invalid_email'), field: 'email' })
    if (count < CONTACT_LIMITS.messageMin || count > CONTACT_LIMITS.messageMax)
      return setError({ text: t('err.contact_message_length'), field: 'message' })
    setError(null)
    setSending(true)
    try {
      const r = await sendContactMessageAction({ name, email, topic, message, website })
      if (r.ok) {
        setSent({ name: r.name, email: r.email })
        setMessage('')
      } else {
        setError({ text: r.error, field: r.field })
      }
    } catch {
      setError({ text: t('err.generic') })
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div ref={sentRef} className="flex scroll-mt-24 flex-col items-center py-6 text-center sm:py-10" role="status" data-testid="contact-sent">
        <div className="relative">
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-mint to-sky text-5xl shadow-lg shadow-mint/30 motion-safe:animate-star-in" aria-hidden>
            📨
          </span>
          <span className="absolute -right-1 -top-1 flex h-9 w-9 items-center justify-center rounded-full bg-correct text-lg font-bold text-white ring-4 ring-white motion-safe:animate-pop" aria-hidden>
            ✓
          </span>
        </div>
        <h3 className="mt-6 font-heading text-2xl text-ink">{t('contact.sentTitle')}</h3>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink/70">{t('contact.sentBody', { name: sent.name, email: sent.email })}</p>
        <button
          type="button"
          onClick={() => setSent(null)}
          className="mt-6 rounded-xl bg-indigo/10 px-5 py-2.5 text-sm font-semibold text-indigo transition hover:bg-indigo/15 active:scale-95"
          data-testid="contact-again"
        >
          {t('contact.sendAnother')}
        </button>
      </div>
    )
  }

  const fieldClass = (f: Field) => `input ${error?.field === f ? 'ring-2 ring-incorrect/60' : ''}`
  const fieldError = (f: Field) =>
    error?.field === f ? (
      <p className="mt-1.5 text-sm text-incorrect" id={`contact-${f}-error`} data-testid="contact-field-error">
        {error.text}
      </p>
    ) : null

  return (
    <form onSubmit={submit} noValidate className="space-y-5" data-testid="contact-form">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink">{t('contact.topicLabel')}</legend>
        <div className="flex flex-wrap gap-2" data-testid="contact-topics">
          {CONTACT_TOPICS.map((k) => {
            const on = topic === k
            return (
              <label
                key={k}
                className={`flex cursor-pointer select-none items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition active:scale-95 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo has-[:focus-visible]:ring-offset-2 ${
                  on ? 'bg-indigo text-white shadow-md shadow-indigo/25' : 'bg-paper text-ink/80 ring-1 ring-sand hover:bg-sand/40'
                }`}
                data-testid={`contact-topic-${k}`}
                data-on={on ? '1' : '0'}
              >
                <input type="radio" name="topic" value={k} checked={on} onChange={() => setTopic(k)} className="sr-only" />
                <span aria-hidden>{CONTACT_EMOJI[k]}</span>
                {t(`contact.topic.${k}` as DictKey)}
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">{t('contact.name')}</span>
          <input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={CONTACT_LIMITS.name}
            autoComplete="name"
            className={fieldClass('name')}
            aria-invalid={error?.field === 'name' || undefined}
            aria-describedby={error?.field === 'name' ? 'contact-name-error' : undefined}
            data-testid="contact-name"
          />
          {fieldError('name')}
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">{t('contact.email')}</span>
          <input
            name="email"
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={CONTACT_LIMITS.email}
            autoComplete="email"
            className={fieldClass('email')}
            aria-invalid={error?.field === 'email' || undefined}
            aria-describedby={error?.field === 'email' ? 'contact-email-error' : 'contact-email-hint'}
            data-testid="contact-email"
          />
          {fieldError('email') ?? (
            <p className="mt-1.5 text-xs text-ink/50" id="contact-email-hint">
              {t('contact.emailHint')}
            </p>
          )}
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 flex items-baseline justify-between gap-3">
          <span className="text-sm font-semibold text-ink">{t('contact.message')}</span>
          <span
            className={`text-xs tabular-nums ${count > CONTACT_LIMITS.messageMax - 200 ? 'font-semibold text-vermillion' : 'text-ink/45'}`}
            aria-hidden
            data-testid="contact-count"
          >
            {count.toLocaleString()} / {CONTACT_LIMITS.messageMax.toLocaleString()}
          </span>
        </span>
        <textarea
          name="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={7}
          maxLength={CONTACT_LIMITS.messageMax + 50}
          placeholder={t('contact.messagePlaceholder')}
          className={`${fieldClass('message')} min-h-[10rem] resize-y leading-relaxed`}
          aria-invalid={error?.field === 'message' || undefined}
          aria-describedby={error?.field === 'message' ? 'contact-message-error' : undefined}
          data-testid="contact-message"
        />
        {fieldError('message')}
      </label>

      {/* Only bots fill this in (it's off-screen for people). */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden>
        <label>
          {t('contact.honeypot')}
          <input name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>

      {error && !error.field && (
        <p className="rounded-xl bg-incorrect/5 px-4 py-3 text-sm text-incorrect ring-1 ring-incorrect/20" role="alert" data-testid="contact-error">
          {error.text}
        </p>
      )}

      <button
        type="submit"
        disabled={sending}
        aria-busy={sending || undefined}
        className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo to-grape px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-indigo/25 transition hover:brightness-110 active:scale-[0.98] disabled:cursor-wait disabled:opacity-80 sm:w-auto sm:min-w-[14rem]"
        data-testid="contact-send"
      >
        {sending ? (
          <Spinner className="h-4 w-4" />
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" fill="currentColor" aria-hidden>
            <path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12 2-12 2z" />
          </svg>
        )}
        {t('contact.send')}
      </button>
    </form>
  )
}
