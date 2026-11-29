'use client'

import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { baseUsername } from '@/lib/username'
import { getDictionary, makeT, type Lang } from '@/lib/i18n'

export function RegisterForm({ lang }: { lang: Lang }) {
  const t = useMemo(() => makeT(lang), [lang])
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>('idle')
  const [errorMessage, setErrorMessage] = useState('')

  const previewUsername = firstName || lastName ? baseUsername(firstName, lastName) : ''
  const [previewBefore, previewAfter] = getDictionary(lang)['register.usernamePreview'].split('{username}')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErrorMessage('')
    if (password !== confirmPassword) {
      setErrorMessage(t('register.mismatch'))
      return
    }
    if (password.length < 8) {
      setErrorMessage(t('password.tooShort'))
      return
    }
    setStatus('submitting')
    const { error } = await createClient().auth.signUp({
      email,
      password,
      options: {
        // Where the confirmation email's link sends the user back to.
        // Must be allowed under Supabase → Authentication → URL Configuration.
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { first_name: firstName, last_name: lastName },
      },
    })
    if (error) {
      setStatus('idle')
      setErrorMessage(error.message)
      return
    }
    setStatus('success')
  }

  if (status === 'success') {
    return (
      <section className="mx-auto max-w-md px-5 py-20">
        <h1 className="font-heading text-2xl text-ink">{t('register.checkEmail')}</h1>
        <p className="mt-4 text-ink/70">{t('register.sent', { email })}</p>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <h1 className="font-heading text-2xl text-ink">{t('register.title')}</h1>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <Field label={t('register.firstName')}>
            <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="input" autoComplete="given-name" />
          </Field>
          <Field label={t('register.lastName')}>
            <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className="input" autoComplete="family-name" />
          </Field>
        </div>

        {previewUsername && (
          <p className="text-xs text-ink/50">
            {previewBefore}
            <span className="font-medium text-ink/70">{previewUsername}</span>
            {previewAfter}
          </p>
        )}

        <Field label={t('register.email')}>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" autoComplete="email" />
        </Field>
        <Field label={t('register.password')}>
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="new-password" />
        </Field>
        <Field label={t('register.confirm')}>
          <input type="password" required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="input" autoComplete="new-password" />
        </Field>

        {errorMessage && <p className="text-sm text-incorrect">{errorMessage}</p>}

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="w-full rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-4 py-3 text-sm font-medium text-paper hover:bg-indigo/90 disabled:opacity-60"
        >
          {status === 'submitting' ? t('register.submitting') : t('nav.register')}
        </button>
      </form>

      <p className="mt-6 text-sm text-ink/60">
        {t('register.already')}{' '}
        <Link href="/login" className="text-indigo hover:underline">
          {t('register.loginHere')}
        </Link>
      </p>
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-ink/70">{label}</span>
      {children}
    </label>
  )
}
