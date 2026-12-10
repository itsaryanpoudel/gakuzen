import { NextResponse } from 'next/server'
import { drainPush } from '@/lib/push-server'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

/**
 * Daily job (vercel.json "crons"): today's "your fish is hungry" reminders,
 * plus anything still waiting. Vercel sends CRON_SECRET with the call.
 */
export async function GET(req: Request) {
  const want = process.env.CRON_SECRET
  if (!want || req.headers.get('authorization') !== `Bearer ${want}`) {
    return NextResponse.json({ error: 'not_allowed' }, { status: 401 })
  }
  const r = await drainPush(true)
  return NextResponse.json(r ?? { skipped: true })
}
