'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { createClient } from '@/lib/supabase/client'
import { makeT, type DictKey, type Lang } from '@/lib/i18n'

/** Sets a new password for the logged-in user (settings page and after a reset link). */
export function PasswordForm({
  lang,
  submitKey = 'settings.updatePassword',
  onDoneHref,
}: {
  lang: Lang
  submitKey?: DictKey
  onDoneHref?: string
}) {
  const t = useMemo(() => makeT(lang), [lang])
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [status, setStatus] = useState<'idle' | 'saving' | 'done'>('idle')
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError(t('password.tooShort'))
    if (password !== confirm) return setError(t('register.mismatch'))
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
        <span className="mb-1.5 block text-sm text-ink/70">{t('settings.newPassword')}</span>
        <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="new-password" />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-ink/70">{t('settings.confirmPassword')}</span>
        <input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="input" autoComplete="new-password" />
      </label>
      {error && <p className="text-sm text-incorrect">{error}</p>}
      {status === 'done' && <p className="text-sm text-correct">{t('settings.passwordUpdated')}</p>}
      <button type="submit" disabled={status === 'saving'} className="rounded-xl bg-indigo shadow-sm transition active:scale-[0.97] px-5 py-2.5 text-sm font-medium text-paper hover:bg-indigo/90 disabled:opacity-60">
        {t(submitKey)}
      </button>
    </form>
  )
}
