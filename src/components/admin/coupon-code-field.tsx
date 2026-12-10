'use client'

import { useState } from 'react'

// No 0/O or 1/I, so codes are easy to read and type.
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const make = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ABC[b % ABC.length]).join('')

/** Admin → Coupons: the code box with a 🎲 Generate button. */
export function CouponCodeField({ label, generate }: { label: string; generate: string }) {
  const [code, setCode] = useState('')
  return (
    <label className="block">
      {label}
      <div className="mt-1 flex gap-2">
        <input
          name="code"
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
          pattern="[A-Z0-9]{8}"
          data-testid="coupon-code"
          className="w-full rounded-lg border border-sand bg-white px-3 py-2 font-mono tracking-widest text-ink"
        />
        <button type="button" onClick={() => setCode(make())} data-testid="coupon-generate" className="shrink-0 rounded-lg bg-sand/60 px-3 py-2 text-sm font-medium text-ink">
          🎲 {generate}
        </button>
      </div>
    </label>
  )
}
