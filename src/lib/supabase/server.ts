import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { readOnlyClient, readViewAsCookie } from '@/lib/view-as'

/**
 * Supabase client for use in Server Components, Server Actions,
 * and Route Handlers. Read-only during an admin's View As preview.
 */
export function createClient() {
  const cookieStore = cookies()

  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },

        setAll(
          cookiesToSet: Array<{
            name: string
            value: string
            options: CookieOptions
          }>
        ) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          } catch {
            // Server Components cannot directly modify cookies.
            // Middleware handles session refresh.
          }
        },
      },
    }
  )
  // Admin → View As: while an admin previews another role, every server-side
  // connection is read-only, so nothing in a preview can change data.
  // (The middleware removes this cookie from anyone who isn't an admin.)
  return readViewAsCookie() ? readOnlyClient(client) : client
}
