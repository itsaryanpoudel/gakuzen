import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { getT } from '@/lib/i18n-server'

/**
 * Landing point for links in Supabase auth emails (sign-up confirmation,
 * and later password reset / magic links).
 *
 * Supabase verifies the email first, then redirects here with either:
 * - `?code=...` (PKCE flow, the @supabase/ssr default), or
 * - `?token_hash=...&type=...` (if the email template is customized), or
 * - `?error=...&error_description=...` (expired or already-used link).
 *
 * On success the user is logged in (session cookies are set) and sent to
 * `next` (default /start: Lesson 1 for new Zero Course learners, else /dashboard).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = safeNextPath(searchParams.get('next'))

  const linkError = searchParams.get('error_description')
  if (linkError) {
    return redirectToLogin(origin, { error: linkError })
  }

  const supabase = createClient()

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(new URL(next, origin))
    }
    // The code can only be exchanged in the browser that requested it (it
    // holds the PKCE verifier cookie).
    if (next === '/reset-password') {
      // Password reset opened on another device/browser.
      return NextResponse.redirect(new URL('/reset-password', origin))
    }
    // Sign-up confirmation opened on another device: Supabase has already
    // confirmed the address, so the user just needs to log in.
    return redirectToLogin(origin, { confirmed: '1' })
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    if (!error) {
      return NextResponse.redirect(new URL(next, origin))
    }
    return redirectToLogin(origin, { error: error.message })
  }

  return redirectToLogin(origin, { error: getT()('callback.invalid') })
}

/** Only allow same-site relative paths, so the link can't redirect off-site. */
function safeNextPath(next: string | null): string {
  if (next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')) {
    return next
  }
  // /start sends new "Zero Course" learners to Lesson 1, everyone else to the dashboard
  return '/start'
}

function redirectToLogin(origin: string, params: Record<string, string>) {
  const url = new URL('/login', origin)
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value)
  }
  return NextResponse.redirect(url)
}
