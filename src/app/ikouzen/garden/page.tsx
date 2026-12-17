import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { gardenView } from '@/lib/ikouzen/garden-view'
import { GardenApp } from '@/components/ikouzen/garden'
import type { IkzProfile } from '../actions'
import type { IkzGarden } from './actions'
import '../ikouzen.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Ikouzen 行こう善', robots: { index: false, follow: false } }

const ymd = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })

/** Ikouzen part 3 (0052): the vegetable garden. Members only. */
export default async function GardenPage() {
  const { supabase } = await requireStudent()
  const lang = getLang()
  const { data: status } = await supabase.rpc('ikouzen_status')
  if (!status?.member) redirect('/ikouzen')
  const profile = (status.profile ?? null) as IkzProfile | null
  const { data: garden } = await supabase.rpc('ikouzen_garden')
  const today = ymd(new Date())
  const { items, beds } = await gardenView(lang, profile?.zone ?? null, (garden ?? null) as IkzGarden | null, today)
  return <GardenApp lang={lang} items={items} beds={beds} today={today} zone={profile?.zone ?? null} />
}
