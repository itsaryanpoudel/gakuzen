'use client'

import { useEffect, useMemo, useState } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { pushSubscribeAction, pushUnsubscribeAction } from '@/app/actions/push'

type State = 'loading' | 'unsupported' | 'ios' | 'denied' | 'off' | 'on'

function keyBytes(base64url: string) {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}
const b64url = (buf: ArrayBuffer | null) =>
  buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : ''

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration('/')
  if (!existing) await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  return navigator.serviceWorker.ready
}

/** Settings → Phone notifications (migration 0044). iPhone needs "Add to Home Screen" first. */
export function PushToggle({ publicKey, preview, lang }: { publicKey: string | null; preview?: boolean; lang: Lang }) {
  const t = useMemo(() => makeT(lang), [lang])
  const [state, setState] = useState<State>('loading')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
    const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    if (!can) return setState(ios && !standalone ? 'ios' : 'unsupported')
    if (Notification.permission === 'denied') return setState('denied')
    registration()
      .then((r) => r.pushManager.getSubscription())
      .then((s) => setState(s ? 'on' : 'off'))
      .catch(() => setState('off'))
  }, [])

  async function turnOn() {
    if (!publicKey) return
    setBusy(true)
    setError('')
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setState(perm === 'denied' ? 'denied' : 'off')
        return
      }
      const reg = await registration()
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }))
      const r = await pushSubscribeAction({ endpoint: sub.endpoint, p256dh: b64url(sub.getKey('p256dh')), auth: b64url(sub.getKey('auth')) })
      if (!r.ok) throw new Error('save')
      setState('on')
    } catch {
      setError(t('push.error'))
    } finally {
      setBusy(false)
    }
  }

  async function turnOff() {
    setBusy(true)
    try {
      const sub = await (await registration()).pushManager.getSubscription()
      if (sub) {
        await pushUnsubscribeAction(sub.endpoint)
        await sub.unsubscribe()
      }
      setState('off')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div id="push" data-testid="push-box" data-state={state} className="mt-6 scroll-mt-24 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand">
      <h2 className="font-heading text-lg text-ink">🔔 {t('push.title')}</h2>
      <p className="mt-1 text-sm text-ink/60">{t('push.intro')}</p>
      <div className="mt-3 text-sm">
        {!publicKey ? (
          <p className="text-ink/60">{t('push.notReady')}</p>
        ) : state === 'loading' ? null : state === 'ios' ? (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900 ring-1 ring-amber-200" data-testid="push-ios">📲 {t('push.iosTip')}</p>
        ) : state === 'unsupported' ? (
          <p className="text-ink/60">{t('push.unsupported')}</p>
        ) : state === 'denied' ? (
          <p className="text-incorrect">{t('push.denied')}</p>
        ) : state === 'on' ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium text-correct" data-testid="push-on">{t('push.isOn')}</span>
            <button type="button" onClick={turnOff} disabled={busy || preview} className="rounded-full px-3 py-1.5 text-ink/70 ring-1 ring-sand hover:bg-sand/40 disabled:opacity-50">
              {t('push.off')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            data-testid="push-turn-on"
            onClick={turnOn}
            disabled={busy || preview}
            className="rounded-full bg-indigo px-4 py-2 font-medium text-white shadow-sm hover:opacity-90 disabled:opacity-50"
          >
            🔔 {t('push.on')}
          </button>
        )}
        {error ? <p className="mt-2 text-incorrect">{error}</p> : null}
      </div>
    </div>
  )
}
