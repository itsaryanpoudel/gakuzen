'use server'

import { getSessionUser } from '@/lib/auth'

/** "I'm here": marks the logged-in person as online (dashboards → Online now). Not during View As. */
export async function pingPresenceAction(): Promise<void> {
  const { supabase, user, viewAs } = await getSessionUser()
  if (!user || viewAs) return
  await supabase.rpc('touch_presence')
}
