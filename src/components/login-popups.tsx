import { getSessionUser } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import type { PopupItem } from '@/lib/popups'
import { PopupAnnouncements } from './popup-announcements'

/**
 * Loads the popup announcements for the logged-in user (or, during View As,
 * for the previewed role) and shows them. Rendered once in the root layout.
 */
export async function LoginPopups() {
  try {
    const { supabase, user, profile, viewAs } = await getSessionUser()
    if (!user || !profile || profile.status !== 'active') return null
    const { data, error } = await supabase.rpc('my_popups', viewAs ? { p_view_as: viewAs.role } : {})
    const items = (data ?? []) as PopupItem[]
    if (error || items.length === 0) return null
    const t = getT()
    return (
      <PopupAnnouncements
        items={items}
        preview={viewAs?.role ?? null}
        labels={{ label: t('popup.label'), close: t('popup.close'), readMore: t('popup.readMore'), counter: t('popup.counter') }}
      />
    )
  } catch {
    return null // not set up yet (migration 0012) or Supabase unreachable: no popups
  }
}
