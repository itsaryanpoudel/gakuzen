import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { AlbumApp, type AlbumPhoto } from '@/components/ikouzen/album'
import '../ikouzen.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Ikouzen 行こう善', robots: { index: false, follow: false } }

const ymd = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })
type Row = Omit<AlbumPhoto, 'url' | 'thumbUrl'> & { path: string; thumb: string }

/** Ikouzen album (0053): my private photos. Links last one hour. */
export default async function AlbumPage({ searchParams }: { searchParams: { add?: string; cat?: string; place?: string } }) {
  const { supabase } = await requireStudent()
  const lang = getLang()
  const { data: status } = await supabase.rpc('ikouzen_status')
  if (!status?.member) redirect('/ikouzen')
  const { data } = await supabase.rpc('ikouzen_album')
  const rows = ((data?.photos ?? []) as Row[])
  const bytes = Number(data?.bytes ?? 0)
  const sign = async (paths: string[]) => {
    if (!paths.length) return new Map<string, string>()
    const { data: s } = await supabase.storage.from('ikouzen-photos').createSignedUrls(paths, 3600)
    return new Map((s ?? []).filter((x) => x.signedUrl).map((x) => [x.path ?? '', x.signedUrl]))
  }
  const [thumbs, fulls] = await Promise.all([sign(rows.map((r) => r.thumb)), sign(rows.map((r) => r.path))])
  const photos: AlbumPhoto[] = rows.map(({ path, thumb, ...r }) => ({ ...r, url: fulls.get(path) ?? '', thumbUrl: thumbs.get(thumb) ?? '' }))
  return (
    <AlbumApp
      lang={lang}
      photos={photos}
      bytes={bytes}
      today={ymd(new Date())}
      prefill={searchParams.add ? { cat: String(searchParams.cat ?? ''), place: String(searchParams.place ?? '').slice(0, 60) } : null}
    />
  )
}
