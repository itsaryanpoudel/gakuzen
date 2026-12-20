'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signInWithIdentifier } from '@/app/login/actions'
import { makeT, type Lang } from '@/lib/i18n'

export function LoginForm({ lang }: { lang: Lang }) {
  const t = useMemo(() => makeT(lang), [lang])
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState<'idle' | 'submitting'>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  // Messages passed back from /auth/callback (email confirmation links).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('confirmed')) setNotice(t('login.confirmed'))
    const error = params.get('error')
    if (error) setErrorMessage(error)
  }, [t])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErrorMessage('')
    setStatus('submitting')
    const result = await signInWithIdentifier(identifier, password)
    if (result.error) {
      setStatus('idle')
      setErrorMessage(result.error)
      return
    }
    // new Zero Course learners go to Lesson 1 (app/start/route.ts)
    router.push('/start')
    router.refresh()
  }

  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <h1 className="font-heading text-2xl text-ink">{t('login.title')}</h1>
      {notice && <p className="mt-4 text-sm text-correct">{notice}</p>}

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <label className="block">
          <span className="mb-1.5 block text-sm text-ink/70">{t('login.identifier')}</span>
          <input required value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="input" autoComplete="username" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm text-ink/70">{t('login.password')}</span>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="current-password" />
        </label>

        {errorMessage && <p className="text-sm text-incorrect">{errorMessage}</p>}

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="w-full rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-4 py-3 text-sm font-medium text-paper hover:bg-indigo/90 disabled:opacity-60"
        >
          {status === 'submitting' ? t('login.submitting') : t('login.submit')}
        </button>
      </form>

      <div className="mt-6 flex flex-col gap-2 text-sm text-ink/60">
        <Link href="/forgot-password" className="text-indigo hover:underline">
          {t('auth.forgot')}
        </Link>
        <p>
          {t('login.newHere')}{' '}
          <Link href="/register" className="text-indigo hover:underline">
            {t('login.createAccount')}
          </Link>
        </p>
      </div>
    </section>
  )
}
