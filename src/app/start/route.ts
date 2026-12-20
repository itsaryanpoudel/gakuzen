import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * Where someone lands after signing up (email link) or logging in.
 * New to Japanese (sign-up choice "Zero Course") and never started a
 * lesson → Lesson 1 with Gakuzen Sensei; everyone else → the dashboard.
 */
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl
  const supabase = createClient()
  const { data } = await supabase.rpc('my_zero_progress')
  const p = (data ?? null) as { enabled?: boolean; start_path?: string | null; lessons?: unknown[] } | null
  const newbie = p && p.enabled !== false && p.start_path === 'zero' && Array.isArray(p.lessons) && p.lessons.length === 0
  return NextResponse.redirect(new URL(newbie ? '/zero/lesson/1' : '/dashboard', origin))
}
