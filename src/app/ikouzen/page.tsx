import type { Metadata, Viewport } from 'next'
import { requireStudent } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { getForecast, getNormals, getPast, getWarnings, officeName } from '@/lib/ikouzen/data'
import { gardenSummary } from '@/lib/ikouzen/garden-view'
import type { IkzGarden } from './garden/actions'
import { IkouzenGate } from '@/components/ikouzen/gate'
import { IkouzenApp } from '@/components/ikouzen/app'
import type { IkzLists, IkzProfile } from './actions'
import './ikouzen.css'

export const dynamic = 'force-dynamic'

// Its own name and home-screen icon (Safari → Share → Add to Home Screen).
export const metadata: Metadata = {
  title: 'Ikouzen 行こう善',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Ikouzen', statusBarStyle: 'default' },
  icons: { apple: '/ikouzen/apple-icon.png', icon: '/ikouzen/icon-192.png' },
}
export const viewport: Viewport = { themeColor: '#3d9cf5' }

const ymd = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })

/** Ikouzen (0050): hidden weather + outings section. Login + shared password. */
export default async function IkouzenPage() {
  const { supabase } = await requireStudent()
  const lang = getLang()
  const { data: status, error } = await supabase.rpc('ikouzen_status')
  if (error || !status) return <IkouzenGate lang={lang} notReady />
  if (!status.member) return <IkouzenGate lang={lang} passwordSet={!!status.password_set} />

  const profile = (status.profile ?? null) as IkzProfile | null
  if (!profile?.home_name || profile.lat == null || profile.lon == null) {
    return <IkouzenApp lang={lang} profile={profile} data={null} />
  }
  const { lat, lon } = profile
  const today = ymd(new Date())
  const monthStart = today.slice(0, 8) + '01'
  // the archive lags a few days behind: past days up to 2 days ago
  const pastEnd = ymd(new Date(Date.now() - 2 * 86400000))
  const [forecast, warnings, normals, past, places, lists, pref, garden] = await Promise.all([
    getForecast(lat, lon),
    profile.jma_office && profile.jma_area ? getWarnings(profile.jma_office, profile.jma_area) : Promise.resolve(null),
    getNormals(lat, lon),
    pastEnd >= monthStart ? getPast(lat, lon, monthStart, pastEnd) : Promise.resolve([]),
    Promise.all((profile.places ?? []).map(async (p) => ({ name: p.name, f: await getForecast(p.lat, p.lon) }))),
    supabase.rpc('ikouzen_my_lists').then((r) => (r.data ?? null) as IkzLists | null),
    officeName(profile.jma_office),
    supabase.rpc('ikouzen_garden').then((r) => gardenSummary(lang, profile.zone, (r.data ?? null) as IkzGarden | null, today)),
  ])
  return (
    <IkouzenApp
      lang={lang}
      profile={profile}
      data={{
        today,
        forecast,
        warnings,
        normals,
        past,
        places: places.map((p) => ({ name: p.name, temp: p.f?.now.temp ?? null, code: p.f?.now.code ?? null })),
        lists: lists ?? { items: [], saved: [], plan: [] },
        pref,
        garden,
      }}
    />
  )
}
