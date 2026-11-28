'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { baseUsername } from '@/lib/username'

export default function RegisterPage() {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>('idle')
  const [errorMessage, setErrorMessage] = useState('')

  const previewUsername =
    firstName && lastName ? baseUsername(firstName, lastName) : ''

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErrorMessage('')

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.')
      return
    }

    setStatus('submitting')
    const supabase = createClient()

    // Sign-up itself is real. Final username assignment (with the
    // collision check against other students) happens once the
    // `profiles` table exists — see docs/PROJECT_DECISIONS.md.
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        // Where the confirmation email's link sends the user back to.
        // Must be allowed under Supabase → Authentication → URL Configuration.
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: {
          first_name: firstName,
          last_name: lastName,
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
        <h1 className="font-heading text-2xl text-ink">Check your email</h1>
        <p className="mt-4 text-ink/70">
          We&rsquo;ve sent a confirmation link to {email}. Confirm your
          address to finish creating your account.
        </p>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <h1 className="font-heading text-2xl text-ink">Create your free account</h1>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <Field label="First name">
            <input
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="input"
            />
          </Field>
          <Field label="Last name">
            <input
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="input"
            />
          </Field>
        </div>

        {previewUsername && (
          <p className="text-xs text-ink/50">
            Your username will be{' '}
            <span className="font-medium text-ink/70">{previewUsername}</span>{' '}
            (a number is added automatically if it&rsquo;s already taken).
          </p>
        )}

        <Field label="Email address">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input"
          />
        </Field>

        <Field label="Password">
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input"
          />
        </Field>

        <Field label="Confirm password">
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="input"
          />
        </Field>

        {errorMessage && <p className="text-sm text-incorrect">{errorMessage}</p>}

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="w-full rounded-sm bg-indigo px-4 py-3 text-sm font-medium text-paper hover:bg-indigo/90 disabled:opacity-60"
        >
          {status === 'submitting' ? 'Creating account…' : 'Create Free Account'}
        </button>
      </form>

      <p className="mt-6 text-sm text-ink/60">
        Already a member?{' '}
        <Link href="/login" className="text-indigo hover:underline">
          Login here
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
