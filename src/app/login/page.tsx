'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signInWithIdentifier } from './actions'

export default function LoginPage() {
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState<'idle' | 'submitting'>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  // Messages passed back from /auth/callback (email confirmation links).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('confirmed')) {
      setNotice('Your email is confirmed. Please log in to continue.')
    }
    const error = params.get('error')
    if (error) setErrorMessage(error)
  }, [])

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

    router.push('/dashboard')
    router.refresh()
  }

  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <h1 className="font-heading text-2xl text-ink">Login</h1>

      {notice && <p className="mt-4 text-sm text-correct">{notice}</p>}

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <label className="block">
          <span className="mb-1.5 block text-sm text-ink/70">
            Email or username
          </span>
          <input
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="input"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm text-ink/70">Password</span>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input"
          />
        </label>

        {errorMessage && <p className="text-sm text-incorrect">{errorMessage}</p>}

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="w-full rounded-sm bg-indigo px-4 py-3 text-sm font-medium text-paper hover:bg-indigo/90 disabled:opacity-60"
        >
          {status === 'submitting' ? 'Logging in…' : 'Login'}
        </button>
      </form>

      <div className="mt-6 flex flex-col gap-2 text-sm text-ink/60">
        <Link href="/forgot-password" className="text-indigo hover:underline">
          Forgot password?
        </Link>
        <p>
          New here?{' '}
          <Link href="/register" className="text-indigo hover:underline">
            Create a free account
          </Link>
        </p>
      </div>
    </section>
  )
}
