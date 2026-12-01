'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessionUser } from '@/lib/auth'
import { VIEW_AS_COOKIE } from '@/lib/view-as'
import { LANG_COOKIE, isLang } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'
import { getT } from '@/lib/i18n-server'

/** Switches the interface language (and remembers it on the profile). */
export async function setLanguageAction(formData: FormData) {
  const lang = formData.get('lang')
  if (!isLang(lang)) return
  cookies().set(LANG_COOKIE, lang, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  const { supabase, user } = await getSessionUser()
  if (user) {
    await supabase.rpc('update_my_settings', { p_show_in_community: null, p_language: lang })
  }
  revalidatePath('/', 'layout')
}

export async function signOutAction() {
  const supabase = createClient()
  await supabase.auth.signOut()
  cookies().delete(VIEW_AS_COOKIE) // logging out ends any View As preview
  redirect('/login')
}

export async function saveSettingsAction(formData: FormData) {
  const lang = formData.get('lang')
  const show = formData.get('show_in_community') === 'on'
  if (!isLang(lang)) redirect('/settings?error=' + encodeURIComponent('Invalid language.'))
  const { supabase } = await getSessionUser()
  const { error } = await supabase.rpc('update_my_settings', { p_show_in_community: show, p_language: lang })
  if (error) redirect('/settings?error=' + encodeURIComponent(friendlyError(error)))
  if (formData.get('friend_setting') === '1') {
    const { error: friendError } = await supabase.rpc('set_allow_friend_requests', {
      p_allow: formData.get('allow_friend_requests') === 'on',
    })
    if (friendError) redirect('/settings?error=' + encodeURIComponent(friendlyError(friendError)))
  }
  cookies().set(LANG_COOKIE, lang as string, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  revalidatePath('/', 'layout')
  redirect('/settings?saved=1')
}

/** Saves the country chosen in Settings (shown as a flag next to the username). */
export async function saveCountryAction(formData: FormData) {
  const code = String(formData.get('country_code') ?? '').trim()
  const { supabase } = await getSessionUser()
  const { error } = await supabase.rpc('set_my_country', { p_code: code || null })
  if (error) redirect('/settings?countryError=' + encodeURIComponent(friendlyError(error)) + '#country')
  revalidatePath('/', 'layout')
  redirect('/settings?countrySaved=1#country')
}

/** Saves the JLPT goal and bio (Settings → My Page). */
export async function saveProfileExtrasAction(formData: FormData) {
  const str = (k: string) => String(formData.get(k) ?? '').trim()
  const goalLevel = str('goal_level')
  const goalDate = str('goal_date')
  const { supabase } = await getSessionUser()
  const { error } = await supabase.rpc('set_my_profile_extras', {
    p_goal_level: goalLevel || null,
    p_goal_date: goalLevel && /^\d{4}-\d{2}-\d{2}$/.test(goalDate) ? goalDate : null,
    p_bio: String(formData.get('bio') ?? '').slice(0, 160),
  })
  if (error) redirect('/settings?mypageError=' + encodeURIComponent(friendlyError(error)) + '#mypage')
  revalidatePath('/', 'layout')
  redirect('/settings?mypageSaved=1#mypage')
}

/** Student joins a class with the code from their teacher. */
export async function joinClassAction(formData: FormData) {
  const code = String(formData.get('code') ?? '')
  const { supabase } = await getSessionUser()
  const { data, error } = await supabase.rpc('join_class', { p_code: code })
  if (error) redirect('/settings?classError=' + encodeURIComponent(friendlyError(error)) + '#classes')
  const info = data as { class_name: string; teacher_username: string }
  revalidatePath('/settings')
  redirect(
    '/settings?classOk=' +
      encodeURIComponent(getT()('classes.joined', { name: info.class_name, teacher: info.teacher_username })) +
      '#classes'
  )
}

export async function leaveClassAction(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  if (!/^[0-9a-f-]{36}$/i.test(id)) return
  const { supabase } = await getSessionUser()
  await supabase.rpc('leave_class', { p_class: id })
  revalidatePath('/settings')
  redirect('/settings?classOk=' + encodeURIComponent(getT()('classes.left')) + '#classes')
}
