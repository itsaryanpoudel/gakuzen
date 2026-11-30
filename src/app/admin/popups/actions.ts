'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { jstInputToIso } from '@/lib/events'

export interface PopupFormState {
  error?: string
}

const isId = (v: string) => /^[0-9a-f-]{36}$/i.test(v)

/** Create or update a popup ("Save as draft" or "Publish"). */
export async function savePopupAction(_prev: PopupFormState | null, formData: FormData): Promise<PopupFormState> {
  const { supabase } = await requireAdmin()
  const str = (k: string) => String(formData.get(k) ?? '').trim()
  const id = str('id')
  let link = str('link_url')
  if (/^www\./i.test(link)) link = `https://${link}`
  const scheduled = str('display_type') === 'scheduled'
  const status = str('status') === 'published' ? 'published' : 'draft'
  const startsAt = scheduled ? jstInputToIso(str('starts_at')) : ''
  const p = {
    title: str('title'),
    message: str('message').replace(/\r\n?/g, '\n'), // browsers send line breaks as \r\n
    link_url: link,
    link_label: str('link_label'),
    audience_roles: str('audience') === 'roles' ? formData.getAll('roles').map(String) : null,
    display_type: scheduled ? 'scheduled' : 'until_closed',
    frequency: scheduled && str('frequency') === 'every_login' ? 'every_login' : 'once',
    starts_at: startsAt,
    ends_at: scheduled ? jstInputToIso(str('ends_at')) : '',
    status,
  }
  const { error } = await supabase.rpc('admin_save_popup', { p_id: isId(id) ? id : null, p })
  if (error) return { error: friendlyError(error) }
  revalidatePath('/admin/popups')
  const msg =
    status === 'draft'
      ? 'Saved as a draft — nobody sees it yet.'
      : startsAt && new Date(startsAt).getTime() > Date.now()
        ? 'Published — it will start showing at the start time.'
        : 'Published — users see it after they log in or open the next page.'
  redirect('/admin/popups?ok=' + encodeURIComponent(msg))
}

/** Turn a popup on (published) or off. */
export async function setPopupStatusAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const id = String(formData.get('id') ?? '')
  const status = String(formData.get('status') ?? '')
  if (!isId(id) || !['published', 'off'].includes(status)) redirect('/admin/popups')
  const { error } = await supabase.rpc('admin_set_popup_status', { p_id: id, p_status: status })
  revalidatePath('/admin/popups')
  if (error) redirect('/admin/popups?error=' + encodeURIComponent(friendlyError(error)))
  redirect('/admin/popups?ok=' + encodeURIComponent(status === 'off' ? 'Turned off — nobody sees it now.' : 'Turned on.'))
}

/** Delete a popup and its seen/closed records. */
export async function deletePopupAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const id = String(formData.get('id') ?? '')
  if (!isId(id)) redirect('/admin/popups')
  const { error } = await supabase.rpc('admin_delete_popup', { p_id: id })
  revalidatePath('/admin/popups')
  if (error) redirect('/admin/popups?error=' + encodeURIComponent(friendlyError(error)))
  redirect('/admin/popups?ok=' + encodeURIComponent('Popup deleted.'))
}
