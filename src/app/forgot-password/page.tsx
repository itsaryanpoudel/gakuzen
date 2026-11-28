'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setStatus('sending')
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      // Must be allowed under Supabase → Authentication → URL Configuration.
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    })
    if (error) {
      setStatus('idle')
      setError(error.message)
      return
    }
    // Same message whether or not the email exists (privacy).
    setStatus('sent')
  }

  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <h1 className="font-heading text-2xl text-ink">Forgot your password?</h1>
      {status === 'sent' ? (
        <p className="mt-6 text-ink/70">
          If an account exists for {email}, we&rsquo;ve sent a link to reset your password. Open it
          on this device and browser.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <p className="text-sm text-ink/60">
            Enter the email address you registered with and we&rsquo;ll send you a reset link.
          </p>
          <label className="block">
            <span className="mb-1.5 block text-sm text-ink/70">Email address</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" autoComplete="email" />
          </label>
          {error && <p className="text-sm text-incorrect">{error}</p>}
          <button
            type="submit"
            disabled={status === 'sending'}
            className="w-full rounded-sm bg-indigo px-4 py-3 text-sm font-medium text-paper hover:bg-indigo/90 disabled:opacity-60"
          >
            {status === 'sending' ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
      <p className="mt-6 text-sm text-ink/60">
        <Link href="/login" className="text-indigo hover:underline">
          Back to login
        </Link>
      </p>
    </section>
  )
}
