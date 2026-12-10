'use server'

import { getSessionUser } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'

/** Phone notifications (migration 0044): remember / forget this phone. */
export async function pushSubscribeAction(sub: { endpoint: string; p256dh: string; auth: string }): Promise<{ ok: boolean }> {
  const { supabase } = await getSessionUser()
  const { error } = await supabase.rpc('push_subscribe', {
    p_endpoint: String(sub?.endpoint ?? ''),
    p_p256dh: String(sub?.p256dh ?? ''),
    p_auth: String(sub?.auth ?? ''),
    p_lang: getLang(),
  })
  return { ok: !error }
}

export async function pushUnsubscribeAction(endpoint: string): Promise<{ ok: boolean }> {
  const { supabase } = await getSessionUser()
  const { error } = await supabase.rpc('push_unsubscribe', { p_endpoint: String(endpoint ?? '') })
  return { ok: !error }
}
