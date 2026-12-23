import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// (same name as VIEW_AS_COOKIE in lib/view-as.ts; that file uses next/headers, which middleware can't)
const VIEW_AS_COOKIE = 'gz_view_as'

// Pages that need a logged-in user. Pages also check this themselves (and
// the database checks every request with Row Level Security) — this is a
// first line of defense that also keeps the login session fresh.
const PROTECTED = ['/dashboard', '/jlpt', '/quiz', '/history', '/notebook', '/u', '/community', '/settings', '/rules', '/events', '/referrals', '/teacher', '/admin', '/flashcards', '/friends', '/meetings', '/fishing', '/aquarium', '/game', '/zero', '/daily', '/start']

// Pages for visitors only: someone already logged in who opens the website,
// Login or Sign up goes straight to Home (owner, Dec 2026).
const GUEST_ONLY = ['/', '/login', '/register']

export async function middleware(request: NextRequest) {
  // Admin pages check which area they are (lib/admin-areas.ts) from this header.
  request.headers.set('x-gz-path', request.nextUrl.pathname)
  let response = NextResponse.next({ request })

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return response
  }

  // Background prefetches of links don't need a login check here (each page
  // checks again when it's actually opened) — skipping it saves a round trip
  // to Supabase for every link on the screen.
  if (request.headers.get('next-router-prefetch') || request.headers.get('purpose') === 'prefetch') {
    return response
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(
          cookiesToSet: {
            name: string
            value: string
            options: CookieOptions
          }[]
        ) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refreshes the login session if needed and verifies the token (locally
  // when Supabase signing keys are used). Pages check again themselves.
  const { data } = await supabase.auth.getClaims()
  const user = data?.claims?.sub ? data.claims : null

  const path = request.nextUrl.pathname
  const isProtected = PROTECTED.some((p) => path === p || path.startsWith(p + '/'))

  if (isProtected && !user) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/login'
    redirectUrl.search = ''
    const out = NextResponse.redirect(redirectUrl)
    if (request.cookies.has(VIEW_AS_COOKIE)) out.cookies.delete(VIEW_AS_COOKIE)
    return out
  }
  if (user && GUEST_ONLY.includes(path) && (request.method === 'GET' || request.method === 'HEAD')) {
    const home = request.nextUrl.clone()
    home.pathname = '/dashboard'
    home.search = ''
    const out = NextResponse.redirect(home)
    response.cookies.getAll().forEach((c) => out.cookies.set(c)) // keep a refreshed login session
    return out
  }

  // View As preview cookie: only real admins keep it (anyone else — logged
  // out, or not an admin — loses it, so it can't make their connection read-only).
  if (request.cookies.has(VIEW_AS_COOKIE)) {
    let admin = false
    if (user) {
      const { data: me } = await supabase.from('profiles').select('role').eq('id', user.sub).maybeSingle<{ role: string }>()
      admin = me?.role === 'admin'
    }
    if (!admin) {
      request.cookies.delete(VIEW_AS_COOKIE)
      const next = NextResponse.next({ request })
      response.cookies.getAll().forEach((c) => next.cookies.set(c))
      next.cookies.delete(VIEW_AS_COOKIE)
      response = next
    }
  }

  return response
}

export const config = {
  // Everything except static files and images (and the dictionary's data files in public/dict).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|dict/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
}
