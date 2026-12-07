'use client'

import { useEffect } from 'react'
import { markNotificationsSeenAction } from '@/app/actions/notifications'
import { NOTIFICATIONS_SEEN_EVENT } from '@/lib/notifications'

/**
 * On the Notifications page: marks everything as seen once the page is shown
 * (not when the link is only prefetched), then clears the bell's number.
 * The "New" labels on this page stay until the next visit.
 */
export function MarkNotificationsSeen({ any }: { any: boolean }) {
  useEffect(() => {
    if (!any) return
    let gone = false
    markNotificationsSeenAction().then((ok) => {
      if (ok && !gone) window.dispatchEvent(new Event(NOTIFICATIONS_SEEN_EVENT))
    })
    return () => {
      gone = true
    }
  }, [any])
  return null
}
