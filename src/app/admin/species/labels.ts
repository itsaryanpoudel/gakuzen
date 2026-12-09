import { en } from '@/lib/i18n/en'
import type { DictKey } from '@/lib/i18n'
import type { getT } from '@/lib/i18n-server'
import type { AdminLabels } from '@/lib/fill-labels'

/** Every translated text whose key starts with one of the prefixes (for client components; server only). */
export function adminLabels(t: ReturnType<typeof getT>, prefixes: string[]): AdminLabels {
  const out: AdminLabels = {}
  for (const k of Object.keys(en) as DictKey[]) if (prefixes.some((p) => k.startsWith(p))) out[k] = t(k)
  return out
}
