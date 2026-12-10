import webpush from 'web-push'
import { createClient as createPlainClient } from '@supabase/supabase-js'
import { isLang, makeT, type Lang } from '@/lib/i18n'
import { SITE_URL } from '@/lib/site-url'

/**
 * Phone notifications (migration 0044). Pushes wait in the database queue;
 * this takes them (with PUSH_SECRET) and sends them with the site's own
 * keys (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY, set in Vercel). Without those
 * settings it quietly does nothing. No Supabase secret key is used.
 */
type Item = {
  kind: 'admin' | 'fish_hungry' | 'friend_request' | 'friend_accepted'
  data: Record<string, string | number | null>
  endpoint: string
  p256dh: string
  auth: string
  lang: string
}

export function pushConfigured() {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.PUSH_SECRET)
}

/** The words on the phone, in the language the student chose. */
export function pushMessage(item: Pick<Item, 'kind' | 'data' | 'lang'>) {
  const lang: Lang = isLang(item.lang) ? item.lang : 'en'
  const t = makeT(lang)
  const d = item.data ?? {}
  const name = String(d.username ?? '')
  switch (item.kind) {
    case 'admin':
      return { title: String(d.title ?? 'Gakuzen'), body: String(d.body ?? ''), url: String(d.url ?? '/dashboard'), tag: 'admin' }
    case 'fish_hungry': {
      const n = Number(d.n ?? 1)
      return {
        title: t('push.fishTitle'),
        body: n > 1 ? t('push.fishBodyMany', { word: String(d.word ?? ''), n: n - 1 }) : t('push.fishBody', { word: String(d.word ?? '') }),
        url: '/aquarium',
        tag: 'fish',
      }
    }
    case 'friend_request':
      return { title: t('push.friendReqTitle'), body: t('push.friendReqBody', { name }), url: '/friends', tag: 'friend' }
    default:
      return { title: t('push.friendOkTitle'), body: t('push.friendOkBody', { name }), url: '/friends', tag: 'friend' }
  }
}

/** Send what is waiting. `hungry` also adds today's fish reminders (daily job). */
export async function drainPush(hungry = false): Promise<{ sent: number; gone: number; failed: number } | null> {
  if (!pushConfigured()) return null
  try {
    webpush.setVapidDetails(SITE_URL, process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!)
    const db = createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
      // never let Next.js keep a copy: every call must take fresh pushes
      global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
    })
    const secret = process.env.PUSH_SECRET!
    const { data, error } = await db.rpc('push_claim', { p_secret: secret, p_hungry: hungry, p_limit: 500 })
    if (error) return null
    const items = (data ?? []) as Item[]
    const ok: string[] = []
    const gone: string[] = []
    let failed = 0
    const results = await Promise.allSettled(
      items.map((it) =>
        webpush
          .sendNotification(
            { endpoint: it.endpoint, keys: { p256dh: it.p256dh, auth: it.auth } },
            JSON.stringify(pushMessage(it)),
            { TTL: 60 * 60 * 24, timeout: 8000 },
          )
          .then(() => ok.push(it.endpoint)),
      ),
    )
    results.forEach((r, i) => {
      if (r.status === 'rejected') {
        const code = (r.reason as { statusCode?: number })?.statusCode
        if (code === 404 || code === 410) gone.push(items[i].endpoint)
        else failed++
      }
    })
    if (ok.length || gone.length) {
      await db.rpc('push_report', { p_secret: secret, p_gone: gone, p_ok: [...new Set(ok)] })
    }
    return { sent: ok.length, gone: gone.length, failed }
  } catch {
    return null
  }
}
