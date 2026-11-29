'use client'

import { useState, type FormEvent } from 'react'
import { createClient } from '@/lib/supabase/client'

/** Sets a new password for the logged-in user (also used after a reset link). */
export function PasswordForm({
  labels,
  onDoneHref,
}: {
  labels: { newPassword: string; confirm: string; submit: string; done: string }
  onDoneHref?: string
}) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [status, setStatus] = useState<'idle' | 'saving' | 'done'>('idle')
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError('Passwords do not match.')
    setStatus('saving')
    const { error } = await createClient().auth.updateUser({ password })
    if (error) {
      setStatus('idle')
      setError(error.message)
      return
    }
    setStatus('done')
    setPassword('')
    setConfirm('')
    if (onDoneHref) window.location.href = onDoneHref
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm text-ink/70">{labels.newPassword}</span>
        <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="new-password" />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-ink/70">{labels.confirm}</span>
        <input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="input" autoComplete="new-password" />
      </label>
      {error && <p className="text-sm text-incorrect">{error}</p>}
      {status === 'done' && <p className="text-sm text-correct">{labels.done}</p>}
      <button type="submit" disabled={status === 'saving'} className="rounded-sm bg-indigo px-5 py-2.5 text-sm font-medium text-paper hover:bg-indigo/90 disabled:opacity-60">
        {labels.submit}
      </button>
    </form>
  )
}
