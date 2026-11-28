'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { LANG_COOKIE, isLang } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'

/** Switches the interface language (and remembers it on the profile). */
export async function setLanguageAction(formData: FormData) {
  const lang = formData.get('lang')
  if (!isLang(lang)) return
  cookies().set(LANG_COOKIE, lang, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (user) {
    await supabase.rpc('update_my_settings', { p_show_in_community: null, p_language: lang })
  }
  revalidatePath('/', 'layout')
}

export async function signOutAction() {
  const supabase = createClient()
  await supabase.auth.signOut()
  redirect('/login')
}

export async function saveSettingsAction(formData: FormData) {
  const lang = formData.get('lang')
  const show = formData.get('show_in_community') === 'on'
  if (!isLang(lang)) redirect('/settings?error=' + encodeURIComponent('Invalid language.'))
  const supabase = createClient()
  const { error } = await supabase.rpc('update_my_settings', { p_show_in_community: show, p_language: lang })
  if (error) redirect('/settings?error=' + encodeURIComponent(friendlyError(error)))
  cookies().set(LANG_COOKIE, lang as string, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  revalidatePath('/', 'layout')
  redirect('/settings?saved=1')
}
