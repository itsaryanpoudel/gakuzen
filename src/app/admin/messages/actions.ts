'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'

/** Admin → Messages (migration 0027). The database checks admin rights again and logs every change. */
function done(tab: string, ok: string, error?: { message?: string } | null) {
  revalidatePath('/admin/messages')
  const q = new URLSearchParams({ status: tab })
  q.set(error ? 'error' : 'ok', error ? friendlyError(error) : ok)
  redirect(`/admin/messages?${q}`)
}

const tabOf = (f: FormData) => (['new', 'done', 'all'].includes(String(f.get('tab'))) ? String(f.get('tab')) : 'new')

export async function setContactStatusAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const id = Number(formData.get('id'))
  const status = formData.get('status') === 'done' ? 'done' : 'new'
  const { error } = await supabase.rpc('admin_set_contact_status', { p_id: id, p_status: status })
  done(tabOf(formData), status === 'done' ? 'Marked as done.' : 'Moved back to New.', error)
}

export async function deleteContactMessageAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const id = Number(formData.get('id'))
  const { error } = await supabase.rpc('admin_delete_contact_message', { p_id: id })
  done(tabOf(formData), 'Message deleted.', error)
}
