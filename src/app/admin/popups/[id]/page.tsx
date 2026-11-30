import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { PopupForm } from '@/components/admin/popup-form'
import { STATE_LABEL, STATE_STYLE, type PopupRow, type RoleOption } from '@/lib/popups'

export const dynamic = 'force-dynamic'

export default async function EditPopupPage({ params }: { params: { id: string } }) {
  const { supabase } = await requireAdmin()
  const [{ data }, { data: roleData }] = await Promise.all([
    supabase.rpc('admin_list_popups'),
    supabase.from('roles').select('key, name').order('sort'),
  ])
  const row = ((data ?? []) as PopupRow[]).find((r) => r.id === params.id)
  if (!row) notFound()
  const t = getT()
  return (
    <div className="max-w-2xl">
      <Link href="/admin/popups" className="text-sm text-indigo hover:underline">
        ← Popup Announcements
      </Link>
      <h1 className="mt-2 font-heading text-2xl text-ink">Edit popup</h1>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink/60">
        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${STATE_STYLE[row.state]}`}>{STATE_LABEL[row.state]}</span>
        Seen by {row.reached} of {row.audience_size} users · closed by {row.closed}
        {row.link_url ? ` · link pressed by ${row.clicked}` : ''}
        {row.created_by_username ? ` · created by ${row.created_by_username}` : ''}
      </p>
      <p className="mt-1 text-xs text-ink/50">Saving keeps who has already closed it — they won&apos;t see it again.</p>
      <div className="mt-4">
        <PopupForm
          initial={row}
          roles={(roleData ?? []) as RoleOption[]}
          previewLabels={{ label: t('popup.label'), close: t('popup.close'), readMore: t('popup.readMore'), counter: t('popup.counter') }}
        />
      </div>
    </div>
  )
}
