'use client'

import { useMemo, useState } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { savePushKeysAction } from '@/app/admin/actions'

const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')

/**
 * Admin → Phone notifications → One-time setup. The keys are made here in
 * the browser and shown once to copy into Vercel; the database only gets
 * the public key and a fingerprint (sha256) of the website secret.
 */
export function PushSetup({ lang, hasKeys }: { lang: Lang; hasKeys: boolean }) {
  const t = useMemo(() => makeT(lang), [lang])
  const [vals, setVals] = useState<[string, string][] | null>(null)
  const [copied, setCopied] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function make() {
    if (hasKeys && !window.confirm(t('apush.remakeWarn'))) return
    setBusy(true)
    setError('')
    try {
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
      const pub = b64url(await crypto.subtle.exportKey('raw', pair.publicKey))
      const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
      const rnd = (n: number) => b64url(crypto.getRandomValues(new Uint8Array(n)))
      const pushSecret = rnd(32)
      const cronSecret = rnd(32)
      const hash = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pushSecret)))
      const r = await savePushKeysAction(hash, pub)
      if (!r.ok) throw new Error(r.error)
      setVals([
        ['VAPID_PUBLIC_KEY', pub],
        ['VAPID_PRIVATE_KEY', String(jwk.d)],
        ['PUSH_SECRET', pushSecret],
        ['CRON_SECRET', cronSecret],
      ])
    } catch {
      setError(t('apush.keysErr'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 text-sm" data-testid="push-setup">
      <p className="text-ink/70">{t('apush.setupStep1')}</p>
      <p className="text-ink/70">{t('apush.setupStep2')}</p>
      {vals ? (
        <div className="space-y-2" data-testid="push-keys">
          <p className="font-medium text-correct">{t('apush.keysSaved')}</p>
          {vals.map(([name, value]) => (
            <div key={name} className="rounded-xl bg-paper p-3 ring-1 ring-sand">
              <div className="flex items-center justify-between gap-2">
                <code className="font-semibold text-ink">{name}</code>
                <button
                  type="button"
                  className="rounded-full bg-indigo px-3 py-1 text-xs font-medium text-white"
                  onClick={() => navigator.clipboard?.writeText(value).then(() => setCopied(name))}
                >
                  {copied === name ? t('apush.copied') : t('apush.copy')}
                </button>
              </div>
              <code className="mt-1 block break-all text-xs text-ink/70" data-testid={`push-val-${name}`}>
                {value}
              </code>
            </div>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={make}
          disabled={busy}
          data-testid="push-make-keys"
          className="rounded-full bg-indigo px-4 py-2 font-medium text-white shadow-sm disabled:opacity-50"
        >
          🔑 {t('apush.makeKeys')}
        </button>
      )}
      {error ? <p className="text-incorrect">{error}</p> : null}
    </div>
  )
}
