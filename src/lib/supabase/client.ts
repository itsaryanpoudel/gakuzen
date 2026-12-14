import { createBrowserClient } from '@supabase/ssr'

/**
 * Supabase client for use in Client Components (the browser).
 * Requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
 * to be set in .env.local — see .env.example.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

/**
 * A separate client for the Game World race: its Realtime socket uses the
 * JSON protocol (1.0.0) for the moving heroes. Same login as the site.
 */
export function createGameClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    isSingleton: false,
    realtime: { vsn: '1.0.0' },
  })
}
