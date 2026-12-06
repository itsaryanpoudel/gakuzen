'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'

/** Admin → Kanji Fishing (migration 0023). The database checks admin rights again and logs every change. */
function done(ok: string, error?: { message?: string } | null) {
  revalidatePath('/admin/fishing')
  redirect(`/admin/fishing?${error ? `error=${encodeURIComponent(friendlyError(error))}` : `ok=${encodeURIComponent(ok)}`}`)
}

export async function setFishingAutoApproveAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const on = formData.get('on') === '1'
  const { error } = await supabase.rpc('admin_set_fishing_auto_approve', { p_on: on })
  done(on ? 'Auto-approve is on: everyone at the level can play without asking.' : 'Auto-approve is off: you approve each person here.', error)
}

export async function decideFishingAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const username = String(formData.get('username') ?? '').slice(0, 60)
  const approve = formData.get('approve') === '1'
  const { error } = await supabase.rpc('admin_decide_fishing', { p_username: username, p_approve: approve })
  done(approve ? `@${username} can play Kanji Fishing now.` : `@${username} can't play for now (they can ask again).`, error)
}
