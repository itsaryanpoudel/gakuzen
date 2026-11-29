import { getT } from '@/lib/i18n-server'

export function SupabaseStatusBanner() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  if (configured) return null
  return (
    <div className="border-b border-sand bg-sand/30 px-5 py-3 text-center text-sm text-ink/70">
      {getT()('banner.notConnected')}
    </div>
  )
}
