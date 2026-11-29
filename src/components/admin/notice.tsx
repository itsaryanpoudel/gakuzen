/** Success / error message shown after an admin action (from ?ok= / ?error=). */
export function Notice({ ok, error }: { ok?: string; error?: string }) {
  if (error)
    return <p className="mb-6 rounded-lg border border-incorrect/40 bg-incorrect/5 px-4 py-3 text-sm text-incorrect">{error}</p>
  if (ok)
    return <p className="mb-6 rounded-lg border border-correct/40 bg-correct/5 px-4 py-3 text-sm text-correct">{ok}</p>
  return null
}

export function Warning({ children }: { children: React.ReactNode }) {
  return <div className="mb-6 rounded-lg border border-vermillion/40 bg-vermillion/5 px-4 py-3 text-sm text-ink">{children}</div>
}
