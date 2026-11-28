'use server'

import { createClient } from '@/lib/supabase/server'

const GENERIC_ERROR = 'Invalid login credentials.'

/**
 * Logs in with an email address OR a username.
 * For usernames, the database returns the account's email only if the
 * password is also correct, so this can't be used to discover emails.
 */
export async function signInWithIdentifier(identifier: string, password: string) {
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
          ? 'Username login isn’t set up yet — please use your email address.'
          : GENERIC_ERROR,
      }
    }
    if (!data) return { error: GENERIC_ERROR }
    email = data as string
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error || !data.user) {
    return { error: error?.message ?? GENERIC_ERROR }
  }

  // Suspended accounts can't log in.
  const { data: profile } = await supabase
    .from('profiles')
    .select('status')
    .eq('id', data.user.id)
    .maybeSingle()
  if (profile?.status === 'suspended') {
    await supabase.auth.signOut()
    return { error: 'This account has been suspended. Please contact the administrator.' }
  }

  return { error: null }
}
