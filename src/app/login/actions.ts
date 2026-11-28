'use server'

import { createClient } from '@/lib/supabase/server'

export async function signInWithIdentifier(identifier: string, password: string) {
  const supabase = createClient()

  if (!identifier.includes('@')) {
    // Username login needs a safe way to resolve a username to its email
    // (a Postgres function, most likely) which in turn needs the
    // `profiles` table. Not built yet — see docs/PROJECT_DECISIONS.md.
    return {
      error:
        'Logging in with a username isn\u2019t available yet \u2014 please use your email address for now.',
    }
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: identifier,
    password,
  })

  if (error) {
    return { error: error.message }
  }

  return { error: null }
}
