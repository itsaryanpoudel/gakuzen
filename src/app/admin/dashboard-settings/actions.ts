'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { getT } from '@/lib/i18n-server'
import { WIDGETS } from '@/lib/staff-dashboard'

/** Saves the checkbox table (the database checks again: admin only, admin-only boxes locked). */
export async function saveDashboardSettingsAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/dashboard-settings'
  const settings: Record<string, string[]> = {}
  for (const role of fd.getAll('roles').map(String)) {
    if (!/^[a-z][a-z0-9_]{1,29}$/.test(role)) continue
    settings[role] = fd
      .getAll(`w_${role}`)
      .map(String)
      .filter((w) => (WIDGETS as readonly string[]).includes(w))
  }
  const { error } = await supabase.rpc('admin_set_dashboard_widgets', { p_settings: settings })
  if (error) redirect(`${path}?error=${encodeURIComponent(friendlyError(error))}`)
  revalidatePath('/admin')
  revalidatePath('/teacher')
  redirect(`${path}?ok=${encodeURIComponent(getT()('sd.st.saved'))}`)
}
