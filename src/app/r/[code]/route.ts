import { NextResponse, type NextRequest } from 'next/server'
import { REF_COOKIE, cleanReferralCode } from '@/lib/referrals'

/**
 * Referral link: gakuzen.vercel.app/r/ABCD2345. Remembers the code for 30
 * days (in case the visitor looks around first) and opens the registration
 * page with the code filled in. The code only counts when a NEW account is
 * created; it can never change an existing account's referrer.
 */
export function GET(request: NextRequest, { params }: { params: { code: string } }) {
  const code = cleanReferralCode(params.code)
  const url = new URL(code ? `/register?ref=${code}` : '/register', request.url)
  const res = NextResponse.redirect(url)
  if (code) {
    res.cookies.set(REF_COOKIE, code, { maxAge: 60 * 60 * 24 * 30, sameSite: 'lax', path: '/', httpOnly: true })
  }
  return res
}
