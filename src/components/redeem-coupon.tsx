'use client'

import { useMemo, useState, useTransition } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { redeemCouponAction } from '@/app/actions/coupon'

/** Settings → 🎟️ Redeem a code (migration 0045). */
export function RedeemCoupon({ lang, preview }: { lang: Lang; preview?: boolean }) {
  const t = useMemo(() => makeT(lang), [lang])
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '')

  return (
    <div id="coupon" data-testid="coupon-box" className="mt-6 scroll-mt-24 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand">
      <h2 className="font-heading text-lg text-ink">🎟️ {t('coupon.title')}</h2>
      <p className="mt-1 text-sm text-ink/60">{t('coupon.intro')}</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (clean.length !== 8 || preview) return
          start(async () => {
            const r = await redeemCouponAction(clean)
            setMsg(r)
            if (r.ok) setCode('')
          })
        }}
      >
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          maxLength={10}
          placeholder="ABCD1234"
          autoCapitalize="characters"
          autoComplete="off"
          data-testid="coupon-input"
          className="w-full min-w-0 rounded-xl border border-sand px-3 py-2 font-mono text-lg tracking-widest text-ink uppercase"
        />
        <button
          type="submit"
          disabled={pending || clean.length !== 8 || preview}
          data-testid="coupon-redeem"
          className="shrink-0 rounded-xl bg-indigo px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          {t('coupon.redeem')}
        </button>
      </form>
      {msg ? (
        <p data-testid="coupon-msg" className={`mt-2 text-sm font-medium ${msg.ok ? 'text-correct' : 'text-incorrect'}`}>
          {msg.ok ? '🎉 ' : ''}
          {msg.message}
        </p>
      ) : null}
    </div>
  )
}
