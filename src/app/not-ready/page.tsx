export default function NotReadyPage() {
  return (
    <section className="mx-auto max-w-md px-5 py-20">
      <h1 className="font-heading text-2xl text-ink">Almost ready</h1>
      <p className="mt-4 text-ink/70">
        Your account exists, but its learning profile could not be found. This usually means the
        database setup has not been run yet. The site administrator should follow
        docs/DEPLOYMENT_GUIDE.md (run the SQL files in supabase/migrations).
      </p>
    </section>
  )
}
