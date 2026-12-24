'use server'

import { revalidatePath } from 'next/cache'
import { getSessionUser } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'

/** Dashboard → 🎟️ Have a code? popup (migration 0045; was in Settings). */
export async function redeemCouponAction(code: string): Promise<{ ok: boolean; message: string }> {
  const { supabase } = await getSessionUser()
  const t = getT()
  const { data, error } = await supabase.rpc('redeem_coupon', { p_code: String(code ?? '').slice(0, 20) })
  const r = data as { ok: boolean; credits?: number; error?: string } | null
  if (error || !r) return { ok: false, message: t('coupon.err') }
  if (r.ok) {
    revalidatePath('/', 'layout')
    return { ok: true, message: t('coupon.ok', { n: r.credits ?? 0 }) }
  }
  const key = r.error === 'coupon_used' ? 'coupon.used' : r.error === 'coupon_full' ? 'coupon.full' : r.error === 'coupon_too_many' ? 'coupon.tooMany' : 'coupon.invalid'
  return { ok: false, message: t(key) }
}
