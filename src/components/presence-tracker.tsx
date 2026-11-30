import { getSessionUser } from '@/lib/auth'
import { PresencePing } from './presence-ping'

/** In the root layout: only logged-in people (and not during View As) send "I'm here". */
export async function PresenceTracker() {
  try {
    const { user, viewAs } = await getSessionUser()
    return user && !viewAs ? <PresencePing /> : null
  } catch {
    return null
  }
}
