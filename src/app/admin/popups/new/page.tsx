import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { PopupForm } from '@/components/admin/popup-form'
import type { RoleOption } from '@/lib/popups'

export const dynamic = 'force-dynamic'

export default async function NewPopupPage() {
  const { supabase } = await requireAdmin()
  const { data } = await supabase.from('roles').select('key, name').order('sort')
  const t = getT()
  return (
    <div className="max-w-2xl">
      <Link href="/admin/popups" className="text-sm text-indigo hover:underline">
        ← Popup Announcements
      </Link>
      <h1 className="mt-2 font-heading text-2xl text-ink">New popup</h1>
      <div className="mt-4">
        <PopupForm
          roles={(data ?? []) as RoleOption[]}
          previewLabels={{ label: t('popup.label'), close: t('popup.close'), readMore: t('popup.readMore'), counter: t('popup.counter') }}
        />
      </div>
    </div>
  )
}
