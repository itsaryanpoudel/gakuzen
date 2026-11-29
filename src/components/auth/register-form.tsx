'use client'

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { baseUsername } from '@/lib/username'
import { getDictionary, makeT, type Lang } from '@/lib/i18n'
import { isCountryCode } from '@/lib/countries'
import { cleanReferralCode } from '@/lib/referrals'
import { CountryPicker } from '@/components/country-picker'

type RefState = { status: 'empty' | 'checking' | 'ok' | 'invalid'; owner?: string }

export function RegisterForm({ lang, initialReferral = '' }: { lang: Lang; initialReferral?: string }) {
  const t = useMemo(() => makeT(lang), [lang])
  const [country, setCountry] = useState<string | null>(null)
  const [countryMissing, setCountryMissing] = useState(false)
  const [referral, setReferral] = useState(initialReferral)
  const [refState, setRefState] = useState<RefState>({ status: 'empty' })

  // Check the referral code as it's typed (and the one from a link).
  useEffect(() => {
    const code = cleanReferralCode(referral)
    if (!referral.trim()) {
      setRefState({ status: 'empty' })
      return
    }
    if (!code) {
      setRefState({ status: 'invalid' })
      return
    }
    setRefState({ status: 'checking' })
    let stale = false
    const timer = window.setTimeout(async () => {
      const { data, error } = await createClient().rpc('referral_code_owner', { p_code: code })
      if (stale) return
      setRefState(error || !data ? { status: 'invalid' } : { status: 'ok', owner: String(data) })
    }, 300)
    return () => {
      stale = true
      window.clearTimeout(timer)
    }
  }, [referral])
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
    if (!country || !isCountryCode(country)) {
      setCountryMissing(true)
      setErrorMessage(t('register.countryRequired'))
      return
    }
    if (refState.status === 'invalid' || refState.status === 'checking') {
      setErrorMessage(t('register.refInvalid'))
      return
    }
    const code = refState.status === 'ok' ? cleanReferralCode(referral) : ''
    setStatus('submitting')
    const { error } = await createClient().auth.signUp({
      email,
      password,
      options: {
        // Where the confirmation email's link sends the user back to.
        // Must be allowed under Supabase → Authentication → URL Configuration.
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: {
          first_name: firstName,
          last_name: lastName,
          country_code: country,
          ...(code ? { referral_code: code, referral_via: code === initialReferral ? 'link' : 'code' } : {}),
        },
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

        <div>
          <span className="mb-1.5 block text-sm text-ink/70">{t('register.country')}</span>
          <CountryPicker
            lang={lang}
            value={country}
            invalid={countryMissing && !country}
            onChange={(c) => {
              setCountry(c)
              setCountryMissing(false)
            }}
            labels={{ choose: t('register.countryChoose'), search: t('register.countrySearch'), none: t('register.countryNone') }}
          />
        </div>

        <Field label={t('register.email')}>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" autoComplete="email" />
        </Field>
        <Field label={t('register.password')}>
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="new-password" />
        </Field>
        <Field label={t('register.confirm')}>
          <input type="password" required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="input" autoComplete="new-password" />
        </Field>

        <div>
          <Field label={t('register.refCode')}>
            <input
              value={referral}
              onChange={(e) => setReferral(e.target.value.toUpperCase())}
              maxLength={12}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              name="referral_code"
              className={`input font-mono uppercase tracking-widest ${refState.status === 'invalid' ? 'border-incorrect' : ''}`}
            />
          </Field>
          <p
            className={`mt-1 text-xs ${
              refState.status === 'ok' ? 'text-correct' : refState.status === 'invalid' ? 'text-incorrect' : 'text-ink/50'
            }`}
            data-testid="referral-status"
          >
            {refState.status === 'ok'
              ? t('register.refInvitedBy', { name: refState.owner ?? '' })
              : refState.status === 'invalid'
                ? t('register.refInvalid')
                : refState.status === 'checking'
                  ? t('register.refChecking')
                  : t('register.refHelp')}
          </p>
        </div>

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
