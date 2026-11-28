/**
 * Username generation for registration.
 *
 * Rules (confirmed in docs/PROJECT_DECISIONS.md):
 * - lowercase
 * - "first_last", underscore between the two names
 * - if taken, append the smallest available number with NO separator
 *   (aryan_poudel, aryan_poudel1, aryan_poudel2, ...)
 *
 * This file has no database dependency on purpose, so the logic can be
 * unit-tested on its own before the `profiles` table exists.
 */

export function slugifyNamePart(part: string): string {
  return part
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip accents
    .replace(/[^a-z0-9]+/g, '')
}

// Must match public.username_base() in supabase/migrations/0001_initial_schema.sql:
// a part that becomes empty (e.g. a name written only in kanji) is left
// out, and if nothing is left the base is "student".
export function baseUsername(firstName: string, lastName: string): string {
  const parts = [slugifyNamePart(firstName), slugifyNamePart(lastName)].filter(Boolean)
  return (parts.join('_') || 'student').slice(0, 50)
}

/**
 * Returns the first available username: the base name if it's free,
 * otherwise base+1, base+2, ... using whatever `isTaken` lookup is passed
 * in (in production, a query against the `profiles` table).
 */
export async function nextAvailableUsername(
  base: string,
  isTaken: (candidate: string) => Promise<boolean>
): Promise<string> {
  if (!(await isTaken(base))) return base

  let suffix = 1
  for (;;) {
    const candidate = `${base}${suffix}`
    if (!(await isTaken(candidate))) return candidate
    suffix += 1
  }
}
