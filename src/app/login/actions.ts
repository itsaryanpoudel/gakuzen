'use server'

import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { VIEW_AS_COOKIE } from '@/lib/view-as'
import { getT } from '@/lib/i18n-server'

/**
 * Logs in with an email address OR a username.
 * For usernames, the database returns the account's email only if the
 * password is also correct, so this can't be used to discover emails.
 */
export async function signInWithIdentifier(identifier: string, password: string) {
  const t = getT()
  const GENERIC_ERROR = t('login.invalid')
  const supabase = createClient()
  const id = identifier.trim()
  if (!id || !password) return { error: GENERIC_ERROR }

  let email = id
  if (!id.includes('@')) {
    const { data, error } = await supabase.rpc('resolve_login_email', {
      p_username: id,
      p_password: password,
    })
    if (error) {
      return {
        error: error.message.includes('Could not find the function')
          ? t('login.usernameUnavailable')
          : GENERIC_ERROR,
      }
    }
    if (!data) return { error: GENERIC_ERROR }
    email = data as string
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error || !data.user) {
    return { error: error?.message === 'Invalid login credentials' || !error ? GENERIC_ERROR : error.message }
  }

  // Suspended accounts can't log in.
  const { data: profile } = await supabase
    .from('profiles')
    .select('status')
    .eq('id', data.user.id)
    .maybeSingle()
  if (profile?.status === 'suspended') {
    await supabase.auth.signOut()
    return { error: t('auth.suspended') }
  }

  cookies().delete(VIEW_AS_COOKIE) // a fresh login never starts in a View As preview
  return { error: null }
}
