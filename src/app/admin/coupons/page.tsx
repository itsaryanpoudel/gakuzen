import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { CouponCodeField } from '@/components/admin/coupon-code-field'
import { createCouponAction, sendCreditsAction, setCouponActiveAction } from '@/app/admin/actions'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'

export const dynamic = 'force-dynamic'

interface Coupon {
  id: number
  code: string
  credits: number
  max_uses: number
  uses: number
  active: boolean
  note: string | null
  created_at: string
  people: string[]
  from?: string | null
  show_name?: boolean
  message?: string | null
}

interface Gift {
  id: number
  to: string
  from: string | null
  credits: number
  message: string | null
  show_name: boolean
  seen: boolean
  created_at: string
}

/**
 * Admin → Send credits & codes: send credits straight to people (migration 0062,
 * with or without the admin's name) and make codes that give free credits (0045).
 */
export default async function AdminCouponsPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase, profile } = await requireAdmin()
  const t = getT()
  const lang = getLang()
  const [{ data, error }, giftsRes] = await Promise.all([supabase.rpc('admin_coupons'), supabase.rpc('admin_credit_gifts')])
  const list = (data ?? []) as Coupon[]
  const gifts = (giftsRes.data ?? []) as Gift[]
  const when = (iso: string) => new Date(iso).toLocaleString(LOCALES[lang], { timeZone: 'Asia/Tokyo', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  const input = 'mt-1 w-full rounded-lg border border-sand bg-white px-3 py-2 text-ink'

  return (
    <div className="max-w-3xl" data-testid="admin-coupons">
      <h1 className="font-heading text-2xl text-ink">🎁 {t('anav.coupons')}</h1>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {error ? <Warning>{friendlyError(error)}</Warning> : null}
      </div>

      {/* 🎁 Send credits straight to people (0062) */}
      <form key={searchParams.ok ?? 'new'} action={sendCreditsAction} className="space-y-3 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-sand" data-testid="gift-form">
        <h2 className="font-heading text-lg text-ink">🎁 {t('agift.title')}</h2>
        <p className="text-ink/60">{t('agift.intro')}</p>
        <label className="block">
          {t('agift.to')}
          <textarea name="to" required rows={2} maxLength={2000} placeholder="sita_gurung, ram_k" className={input} data-testid="gift-to" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            {t('agift.credits')}
            <input name="credits" type="number" min={1} max={100000} required defaultValue={500} className={input} data-testid="gift-credits" />
          </label>
        </div>
        <label className="block">
          {t('agift.message')}
          <input name="message" maxLength={200} className={input} data-testid="gift-message" />
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" name="show_name" value="1" defaultChecked className="mt-1 h-4 w-4 accent-indigo" data-testid="gift-show-name" />
          <span>{t('agift.showName', { name: profile.username })}</span>
        </label>
        <SubmitButton className="rounded-full bg-quiz px-5 py-2 font-semibold text-white" data-testid="gift-send">
          🎁 {t('agift.send')}
        </SubmitButton>
      </form>

      <div className="mt-4 overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-sand">
        <h3 className="px-4 pt-3 font-heading text-base text-ink">{t('agift.recent')}</h3>
        {gifts.length === 0 ? (
          <p className="px-4 py-3 text-sm text-ink/50">{t('agift.none')}</p>
        ) : (
          <ul className="divide-y divide-sand text-sm" data-testid="gift-list">
            {gifts.slice(0, 30).map((g) => (
              <li key={g.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2">
                <span className="font-semibold text-ink">@{g.to}</span>
                <span className="font-semibold text-[#B35C00]">+{g.credits.toLocaleString('en')}</span>
                <span className="text-xs text-ink/50">{g.show_name ? `@${g.from ?? '?'}` : t('agift.hidden')}</span>
                <span className={`text-xs ${g.seen ? 'text-correct' : 'text-ink/40'}`}>{g.seen ? `✓ ${t('agift.seen')}` : t('agift.notSeen')}</span>
                <span className="ml-auto text-xs text-ink/40">{when(g.created_at)}</span>
                {g.message ? <span className="w-full text-xs italic text-ink/60">“{g.message}”</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <h2 className="mt-8 font-heading text-xl text-ink">🎟️ {t('agift.codes')}</h2>
      <p className="mt-1 text-sm text-ink/60">{t('acoupon.intro')}</p>
      <form action={createCouponAction} className="mt-3 space-y-3 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-sand">
        <h2 className="font-heading text-lg text-ink">{t('acoupon.new')}</h2>
        <CouponCodeField label={t('acoupon.code')} generate={t('acoupon.generate')} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            {t('acoupon.credits')}
            <input name="credits" type="number" min={1} max={100000} required defaultValue={50} className={input} data-testid="coupon-credits" />
          </label>
          <label className="block">
            {t('acoupon.maxUses')}
            <input name="max_uses" type="number" min={1} max={100000} required defaultValue={1} className={input} data-testid="coupon-max" />
          </label>
        </div>
        <label className="block">
          {t('acoupon.note')}
          <input name="note" maxLength={100} className={input} />
        </label>
        <label className="block">
          {t('acoupon.message')}
          <input name="message" maxLength={200} className={input} data-testid="coupon-message" />
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" name="show_name" value="1" className="mt-1 h-4 w-4 accent-indigo" data-testid="coupon-show-name" />
          <span>{t('acoupon.showName')} (@{profile.username})</span>
        </label>
        <SubmitButton className="rounded-full bg-indigo px-5 py-2 font-medium text-white" data-testid="coupon-create">
          {t('acoupon.create')}
        </SubmitButton>
      </form>

      <div className="mt-6 overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-sand">
        <table className="w-full text-left text-sm" data-testid="coupon-list">
          <thead className="bg-paper text-xs text-ink/60">
            <tr>
              <th className="px-3 py-2">{t('acoupon.code')}</th>
              <th className="px-3 py-2">{t('acoupon.credits')}</th>
              <th className="px-3 py-2">{t('acoupon.used')}</th>
              <th className="px-3 py-2">{t('acoupon.who')}</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-4 text-ink/50">{t('acoupon.none')}</td>
              </tr>
            ) : (
              list.map((c) => (
                <tr key={c.id} className={`border-t border-sand ${c.active ? '' : 'opacity-50'}`} data-code={c.code}>
                  <td className="px-3 py-2">
                    <span className="font-mono font-semibold tracking-widest text-ink">{c.code}</span>
                    {c.note ? <span className="block text-xs text-ink/50">{c.note}</span> : null}
                    {c.show_name ? <span className="block text-xs text-ink/50">@{c.from ?? '?'}</span> : null}
                    {c.message ? <span className="block text-xs italic text-ink/50">“{c.message}”</span> : null}
                    <span className="block text-xs text-ink/40">{new Date(c.created_at).toLocaleDateString(LOCALES[lang], { timeZone: 'Asia/Tokyo' })}</span>
                  </td>
                  <td className="px-3 py-2">{c.credits.toLocaleString('en')}</td>
                  <td className="px-3 py-2">{c.uses} / {c.max_uses}</td>
                  <td className="px-3 py-2 text-xs text-ink/70">{c.people.slice(0, 8).join(', ')}{c.people.length > 8 ? ` +${c.people.length - 8}` : ''}</td>
                  <td className="px-3 py-2">
                    <form action={setCouponActiveAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="active" value={c.active ? '0' : '1'} />
                      <SubmitButton className="rounded-full px-3 py-1 text-xs ring-1 ring-sand">{c.active ? t('acoupon.turnOff') : t('acoupon.turnOn')}</SubmitButton>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
