import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'

export const dynamic = 'force-dynamic'

/** Locked 🔒 when an admin blocked this feature for me (migration 0046). */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const lock = await featureLock('use_flashcards')
  return lock ? <FeatureLock reason={lock.reason} /> : <>{children}</>
}
