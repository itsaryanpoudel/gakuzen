'use server'

import { revalidatePath } from 'next/cache'
import { getSessionUser } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'

/** Dashboard → 🎟️ Have a code? popup (migration 0045; was in Settings). */
export async function redeemCouponAction(code: string): Promise<{ ok: boolean; message: string }> {
  const { supabase } = await getSessionUser()
  const t = getT()
  const { data, error } = await supabase.rpc('redeem_coupon', { p_code: String(code ?? '').slice(0, 20) })
  const r = data as { ok: boolean; credits?: number; error?: string; from?: string | null; message?: string | null } | null
  if (error || !r) return { ok: false, message: t('coupon.err') }
  if (r.ok) {
    revalidatePath('/', 'layout')
    // 0062: the code can show who made it and a message
    const line = r.from ? t('coupon.okFrom', { n: r.credits ?? 0, user: r.from }) : t('coupon.ok', { n: r.credits ?? 0 })
    return { ok: true, message: r.message ? `${line} “${r.message}”` : line }
  }
  const key = r.error === 'coupon_used' ? 'coupon.used' : r.error === 'coupon_full' ? 'coupon.full' : r.error === 'coupon_too_many' ? 'coupon.tooMany' : 'coupon.invalid'
  return { ok: false, message: t(key) }
}
