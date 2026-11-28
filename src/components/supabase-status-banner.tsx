export function SupabaseStatusBanner() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )

  if (configured) return null

  return (
    <div className="border-b border-sand bg-sand/30 px-5 py-3 text-center text-sm text-ink/70">
      Supabase isn&rsquo;t connected yet, so sign-up and login won&rsquo;t
      work until a project is created and its keys are added to{' '}
      <code className="rounded-sm bg-ink/5 px-1">.env.local</code>.
    </div>
  )
}
