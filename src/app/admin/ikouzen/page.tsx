import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { Notice, Warning } from '@/components/admin/notice'
import { SubmitButton } from '@/components/ui/submit-button'
import { removeIkouzenMemberAction, setIkouzenPasswordAction } from '@/app/admin/actions'
import { getLang, getT } from '@/lib/i18n-server'
import { LOCALES } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'

export const dynamic = 'force-dynamic'

interface Member { id: string; username: string; name: string; joined_at: string; home: string | null }

/** Admin → Ikouzen (migration 0050): the shared password and who is in. */
export default async function AdminIkouzenPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const { supabase } = await requireAdmin()
  const t = getT()
  const loc = LOCALES[getLang()]
  const { data, error } = await supabase.rpc('admin_ikouzen')
  const members = (data?.members ?? []) as Member[]
  const day = (s: string) => new Date(s).toLocaleDateString(loc, { year: 'numeric', month: 'short', day: 'numeric' })
  return (
    <div className="max-w-3xl" data-testid="admin-ikouzen">
      <h1 className="font-heading text-2xl text-ink">🌤️ {t('anav.ikouzen')}</h1>
      <p className="mt-1 text-sm text-ink/60">{t('aikz.intro')} <Link href="/ikouzen" className="text-indigo underline">{t('aikz.open')}</Link></p>
      <div className="mt-4">
        <Notice ok={searchParams.ok} error={searchParams.error} />
        {error ? <Warning>{friendlyError(error)}</Warning> : null}
      </div>
      <form action={setIkouzenPasswordAction} className="space-y-3 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-sand">
        <h2 className="font-heading text-lg text-ink">{t('aikz.pwTitle')}</h2>
        <p className="text-ink/70" data-testid="ikz-pw-state">
          {data?.password_set ? t('aikz.pwSet', { d: data.updated_at ? day(data.updated_at) : '–' }) : t('aikz.pwNone')}
        </p>
        <label className="block">
          {t('aikz.newPw')}
          <input name="password" type="text" minLength={4} maxLength={64} required autoComplete="off"
            className="mt-1 w-full rounded-lg border border-sand bg-white px-3 py-2 text-ink" data-testid="ikz-new-pw" />
        </label>
        <p className="text-xs text-ink/50">{t('aikz.note')}</p>
        <SubmitButton className="rounded-full bg-indigo px-5 py-2 font-medium text-white" data-testid="ikz-save-pw">{t('aikz.savePw')}</SubmitButton>
      </form>
      <div className="mt-6 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-sand" data-testid="ikz-members">
        <h2 className="font-heading text-lg text-ink">{t('aikz.members')} ({members.length})</h2>
        {members.length === 0 ? <p className="mt-2 text-ink/50">{t('aikz.noMembers')}</p> : null}
        <ul className="mt-2 divide-y divide-sand">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                <b>{m.name || m.username}</b> <span className="text-ink/50">@{m.username} · {t('aikz.joined', { d: day(m.joined_at) })}{m.home ? ` · ${m.home}` : ''}</span>
              </span>
              <form action={removeIkouzenMemberAction}>
                <input type="hidden" name="id" value={m.id} />
                <SubmitButton className="rounded-full border border-sand px-3 py-1 text-xs text-ink/70">{t('ikz.remove')}</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
