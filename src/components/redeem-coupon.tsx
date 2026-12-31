'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { makeT, type Lang } from '@/lib/i18n'
import { redeemCouponAction } from '@/app/actions/coupon'

/**
 * Dashboard → thin animated "🎟️ Have a code?" bar (owner, Dec 24 2026; it used
 * to be a box in Settings). Clear red, thin (half height), right under the Credits tile (owner, 2026-12-31). Tapping it opens a small popup where the
 * 8-character code is typed and redeemed (migration 0045).
 */
export function RedeemCoupon({ lang, preview }: { lang: Lang; preview?: boolean }) {
  const t = useMemo(() => makeT(lang), [lang])
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const [mounted, setMounted] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '')

  useEffect(() => setMounted(true), [])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = before
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const show = () => {
    setMsg(null)
    setCode('')
    // open and focus in the same tap so the iPhone keyboard comes up
    flushSync(() => setOpen(true))
    input.current?.focus()
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        data-testid="coupon-bar"
        className="gzd-rise group relative flex h-7 w-full items-center gap-2 overflow-hidden rounded-full bg-quiz pl-3 pr-1 text-left shadow-md shadow-quiz/30 transition hover:bg-quiz-dark active:scale-[0.98]"
        style={{ animationDelay: '380ms' }}
      >
        {/* a soft shine sweeps across every few seconds */}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent motion-safe:animate-[gz-coupon-shine_3.6s_ease-in-out_infinite]" />
        <span aria-hidden className="relative text-sm leading-none motion-safe:animate-[gz-coupon-wiggle_3.6s_ease-in-out_infinite]">🎟️</span>
        <span className="relative min-w-0 flex-1 truncate text-xs font-bold text-white">{t('coupon.bar')}</span>
        <span className="relative shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold leading-tight text-quiz">{t('coupon.barCta')} ›</span>
      </button>

      {/* the popup sits high on phones so the keyboard does not cover the Redeem button */}
      {open && mounted
        ? createPortal(
            <div role="dialog" aria-modal="true" aria-label={t('coupon.title')} data-testid="coupon-popup" className="fixed inset-0 z-[60] flex items-start justify-center p-5 pt-[9vh] sm:items-center sm:pt-5">
              <button type="button" aria-label={t('coupon.close')} onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/45 animate-[gz-fade-in_.2s_ease-out]" />
              <div className="relative w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl animate-[gz-coupon-pop_.28s_cubic-bezier(.2,1.4,.4,1)]">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t('coupon.close')}
                  data-testid="coupon-close"
                  className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-sand/40 text-ink/60"
                >
                  ✕
                </button>
                <div className="text-center">
                  <div aria-hidden className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#FFE8A3] to-[#FFC94D] text-3xl shadow-sm motion-safe:animate-[gz-coupon-wiggle_2.4s_ease-in-out_infinite]">
                    🎟️
                  </div>
                  <h2 className="mt-3 font-heading text-lg text-ink">{t('coupon.title')}</h2>
                  <p className="mt-1 text-sm text-ink/60">{t('coupon.intro')}</p>
                </div>
                <form
                  className="mt-4 flex flex-col gap-2.5"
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
                    ref={input}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    maxLength={10}
                    placeholder="ABCD1234"
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    data-testid="coupon-input"
                    className="w-full rounded-2xl border-2 border-[#F2C14E] px-3 py-3 text-center font-mono text-xl tracking-[0.3em] text-ink uppercase outline-none focus:border-[#E8A400]"
                  />
                  <button
                    type="submit"
                    disabled={pending || clean.length !== 8 || preview}
                    data-testid="coupon-redeem"
                    className="rounded-2xl bg-indigo px-4 py-3 font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
                  >
                    {pending ? '…' : t('coupon.redeem')}
                  </button>
                </form>
                {msg ? (
                  <p
                    data-testid="coupon-msg"
                    className={`mt-3 text-center text-sm font-semibold ${msg.ok ? 'text-correct animate-[gz-coupon-pop_.35s_ease-out]' : 'text-incorrect'}`}
                  >
                    {msg.ok ? '🎉 ' : ''}
                    {msg.message}
                  </p>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
