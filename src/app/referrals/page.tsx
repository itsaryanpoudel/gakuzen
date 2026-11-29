import { headers } from 'next/headers'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { formatDate } from '@/lib/labels'
import { friendlyError } from '@/lib/errors'
import { ReferralShare } from '@/components/referral-share'

export const dynamic = 'force-dynamic'

interface Summary {
  code: string
  total: number
  impact: number
  pending: number
}
interface Person {
  full_name: string
  username: string
  joined_at: string
  level: number
}

/** This site's address as the visitor sees it (works on Vercel and previews). */
function siteOrigin() {
  const h = headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'gakuzen.vercel.app'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

// Referrals: for every account (students, teachers, admins). Only counts
// people and adds up their current levels — no points or rewards.
export default async function ReferralsPage() {
  const { supabase } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const [sumRes, listRes] = await Promise.all([supabase.rpc('my_referral_summary'), supabase.rpc('my_referrals')])

  if (sumRes.error || !sumRes.data) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-10 sm:px-5">
        <h1 className="font-heading text-2xl text-ink sm:text-3xl">{t('ref.title')}</h1>
        <p className="mt-4 text-incorrect">{friendlyError(sumRes.error)}</p>
      </section>
    )
  }
  const s = sumRes.data as Summary
  const people = (listRes.data ?? []) as Person[]
  const link = `${siteOrigin()}/r/${s.code}`

  return (
    <section className="mx-auto max-w-3xl px-4 py-5 sm:px-5 sm:py-10">
      <h1 className="font-heading text-2xl text-ink sm:text-3xl">🤝 {t('ref.title')}</h1>
      <p className="mt-2 text-sm text-ink/60">{t('ref.intro')}</p>

      <div className="mt-5 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-5">
        <ReferralShare
          code={s.code}
          link={link}
          labels={{
            code: t('ref.code'),
            link: t('ref.link'),
            copy: t('ref.copy'),
            copied: t('ref.copied'),
            share: t('ref.share'),
            shareText: t('ref.shareText'),
          }}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-sky/10 p-4 ring-1 ring-sky/20">
          <p className="text-xs font-semibold text-ink/60">{t('ref.total')}</p>
          <p className="mt-1 font-heading text-4xl tabular-nums text-ink" data-testid="ref-total">
            {s.total}
          </p>
          <p className="mt-1 text-[11px] leading-snug text-ink/50">{t('ref.totalHelp')}</p>
        </div>
        <div className="rounded-2xl bg-grape/10 p-4 ring-1 ring-grape/20">
          <p className="text-xs font-semibold text-ink/60">{t('ref.impact')}</p>
          <p className="mt-1 font-heading text-4xl tabular-nums text-ink" data-testid="ref-impact">
            {s.impact}
          </p>
          <p className="mt-1 text-[11px] leading-snug text-ink/50">{t('ref.impactHelp')}</p>
        </div>
      </div>
      {s.pending > 0 && <p className="mt-2 text-xs text-ink/50">{t('ref.pending', { n: s.pending })}</p>}

      <h2 className="mt-8 font-heading text-lg text-ink">{t('ref.people')}</h2>
      {people.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-white px-4 py-6 text-center text-sm text-ink/60 shadow-sm ring-1 ring-sand">{t('ref.none')}</p>
      ) : (
        <div className="mt-3 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-sand">
          <table className="w-full text-sm" data-testid="ref-table">
            <thead className="bg-paper text-left text-xs text-ink/50">
              <tr>
                <th className="px-3 py-2 font-medium sm:px-4">{t('ref.colName')}</th>
                <th className="hidden px-3 py-2 font-medium sm:table-cell">{t('ref.colUsername')}</th>
                <th className="px-3 py-2 font-medium">{t('ref.colJoined')}</th>
                <th className="px-3 py-2 text-right font-medium sm:px-4">{t('ref.colLevel')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {people.map((p) => (
                <tr key={p.username}>
                  <td className="px-3 py-2.5 sm:px-4">
                    <span className="block font-medium text-ink">{p.full_name || '—'}</span>
                    {/* On phones the username sits under the name. */}
                    <span className="block text-xs text-ink/50 sm:hidden">@{p.username}</span>
                  </td>
                  <td className="hidden px-3 py-2.5 text-ink/70 sm:table-cell">@{p.username}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-ink/70">{formatDate(p.joined_at, lang)}</td>
                  <td className="px-3 py-2.5 text-right sm:px-4">
                    <span className="inline-block min-w-[2rem] rounded-full bg-indigo/10 px-2 py-0.5 text-center font-semibold tabular-nums text-indigo">
                      {p.level}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
