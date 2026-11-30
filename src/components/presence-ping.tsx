'use client'

import { useEffect } from 'react'
import { pingPresenceAction } from '@/app/actions/presence'

/**
 * Tells the server "this person has a page open" when a page opens and then
 * about once a minute while it is on screen — this is what "Online now" on
 * the dashboards shows (seen in the last 5 minutes).
 */
export function PresencePing() {
  useEffect(() => {
    let last = 0
    const ping = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 45_000) return
      last = Date.now()
      pingPresenceAction().catch(() => {})
    }
    ping()
    const id = setInterval(ping, 60_000)
    document.addEventListener('visibilitychange', ping)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', ping)
    }
  }, [])
  return null
}
