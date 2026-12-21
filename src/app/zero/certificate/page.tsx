import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import { GakuzenSensei } from '@/components/zero/gakuzen-sensei'
import { ZeroCertificate } from '@/components/zero/zero-certificate'
import { ZERO_TOTAL } from '@/lib/zero/course'
import { isPassed, starTotal, zeroProgressFrom } from '@/lib/zero/progress'

export const dynamic = 'force-dynamic'

const LOCALE = { en: 'en-GB', ja: 'ja-JP', ne: 'ne-NP' } as const

/** "2026-12-21" → "21 December 2026" / "2026年12月21日" / Nepali digits. */
function longDate(day: string | null, lang: keyof typeof LOCALE): string {
  const d = day ? new Date(`${day}T00:00:00Z`) : new Date()
  try {
    return new Intl.DateTimeFormat(LOCALE[lang], { year: 'numeric', month: 'long', day: 'numeric', timeZone: day ? 'UTC' : 'Asia/Tokyo' }).format(d)
  } catch {
    return day ?? d.toISOString().slice(0, 10)
  }
}

export default async function ZeroCertificatePage() {
  const { supabase, user, profile } = await requireStudent()
  const t = getT()
  const lang = getLang()
  const [{ data, error }, { data: me }] = await Promise.all([
    supabase.rpc('my_zero_progress'),
    supabase.from('profiles').select('first_name, last_name').eq('id', user.id).maybeSingle<{ first_name: string | null; last_name: string | null }>(),
  ])
  const p = zeroProgressFrom(data)
  const back = (
    <Link href="/zero" className="mt-6 inline-block text-sm font-semibold text-indigo underline-offset-4 hover:underline" data-testid="zero-cert-back">
      ← {t('zero.backMap')}
    </Link>
  )

  if (error || !isPassed(p, ZERO_TOTAL)) {
    return (
      <section className="mx-auto max-w-md px-4 py-10 text-center" data-testid="zero-cert-locked">
        <GakuzenSensei pose="think" size={130} className="mx-auto" />
        <p className="mt-4 rounded-2xl bg-white px-4 py-3 text-[15px] text-ink shadow-sm ring-1 ring-sand">{error ? t('err.not_set_up') : t('zero.cert.locked')}</p>
        {back}
      </section>
    )
  }

  const full = [me?.first_name, me?.last_name].map((x) => (x ?? '').trim()).filter(Boolean).join(' ')
  const name = full || profile.username
  const texts = {
    title: t('zero.cert.title'),
    course: t('zero.cert.course'),
    line: t('zero.cert.line'),
    done: t('zero.cert.done'),
    date: t('zero.cert.date', { d: longDate(p.rows[ZERO_TOTAL]?.passedOn ?? null, lang) }),
    stars: t('zero.cert.stars', { n: starTotal(p), total: ZERO_TOTAL * 3 }),
    sensei: t('zero.cert.sensei'),
    save: t('zero.cert.save'),
    making: t('zero.cert.making'),
    saved: t('zero.cert.saved'),
    help: t('zero.cert.help'),
    error: t('zero.cert.error'),
  }

  return (
    <section className="mx-auto max-w-md px-4 pb-16 pt-5 text-center" data-testid="zero-cert">
      <h1 className="font-heading text-2xl text-ink">🎓 {texts.title}</h1>
      <ZeroCertificate name={name} lang={lang} texts={texts} />
      <Link
        href="/jlpt"
        className="mt-5 block rounded-2xl bg-indigo py-3.5 font-heading text-lg text-white shadow-sm active:scale-[0.97]"
        data-testid="zero-cert-jlpt"
      >
        {t('zero.cert.toJlpt')}
      </Link>
      {back}
    </section>
  )
}
