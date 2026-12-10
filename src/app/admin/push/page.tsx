import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { PushSetup } from '@/components/admin/push-setup'
import { sendPushAction } from '@/app/admin/actions'
import { getLang, getT } from '@/lib/i18n-server'
import { friendlyError } from '@/lib/errors'
import { pushConfigured } from '@/lib/push-server'

export const dynamic = 'force-dynamic'

interface Overview {
  ready: boolean
  public_key: string | null
  people: number
  phones: number
  waiting: number
  sent_7d: number
}

/** Admin → Phone notifications (migration 0044): setup and sending. */
export default async function AdminPushPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const lang = getLang()
  const { data, error } = await supabase.rpc('admin_push_overview')
  const o = data as Overview | null
  const working = Boolean(o?.ready && pushConfigured() && process.env.VAPID_PUBLIC_KEY === o?.public_key)
  const input = 'mt-1 w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm text-ink'

  return (
    <div className="max-w-2xl" data-testid="admin-push">
      <h1 className="font-heading text-2xl text-ink">📲 {t('anav.push')}</h1>
      <p className="mt-1 text-sm text-ink/60">{t('apush.intro')}</p>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {error ? <Warning>{friendlyError(error)}</Warning> : null}
      </div>

      {o ? (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ['apush.people', o.people],
                ['apush.phones', o.phones],
                ['apush.waiting', o.waiting],
                ['apush.sent7', o.sent_7d],
              ] as const
            ).map(([k, n]) => (
              <div key={k} className="rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-sand">
                <p className="font-heading text-2xl text-ink">{n.toLocaleString('en')}</p>
                <p className="text-xs text-ink/60">{t(k)}</p>
              </div>
            ))}
          </div>
          <p
            data-testid="push-status"
            data-working={working ? '1' : '0'}
            className={`mt-4 rounded-xl px-4 py-3 text-sm ring-1 ${working ? 'bg-correct/5 text-correct ring-correct/30' : 'bg-amber-50 text-amber-900 ring-amber-200'}`}
          >
            {working ? t('apush.working') : o.ready ? t('apush.vercelMissing') : t('apush.notSetup')}
          </p>

          <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand">
            <h2 className="font-heading text-lg text-ink">{t('apush.sendTitle')}</h2>
            <form action={sendPushAction} className="mt-3 space-y-3 text-sm">
              <label className="block">
                {t('apush.fTitle')}
                <input name="title" required maxLength={60} className={input} data-testid="push-title" />
              </label>
              <label className="block">
                {t('apush.fBody')}
                <textarea name="body" required maxLength={200} rows={3} className={input} data-testid="push-body" />
              </label>
              <label className="block">
                {t('apush.fUrl')}
                <input name="url" maxLength={200} placeholder="/events" className={input} />
              </label>
              <label className="block">
                {t('apush.to')}
                <select name="to" defaultValue="me" className={input} data-testid="push-to">
                  <option value="me">{t('apush.toMe')}</option>
                  <option value="students">{t('apush.toStudents')}</option>
                  <option value="everyone">{t('apush.toEveryone')}</option>
                </select>
              </label>
              <SubmitButton className="rounded-full bg-indigo px-5 py-2 font-medium text-white" data-testid="push-send">
                {t('apush.send')}
              </SubmitButton>
            </form>
          </section>

          <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand">
            <h2 className="mb-3 font-heading text-lg text-ink">{t('apush.setupTitle')}</h2>
            <PushSetup lang={lang} hasKeys={o.ready} />
          </section>
        </>
      ) : null}
    </div>
  )
}
