import { getSessionUser } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { DailyGoalsButton } from './daily-goals-button'

/** The 📋 daily goals button, for active students only (rendered once in the root layout). */
export async function DailyGoalsMount() {
  try {
    const { user, profile } = await getSessionUser()
    if (!user || !profile || profile.status !== 'active' || profile.role !== 'student') return null
    return <DailyGoalsButton lang={getLang()} />
  } catch {
    return null
  }
}
