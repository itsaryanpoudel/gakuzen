// Ikouzen part 2: places near home from OpenStreetMap (Overpass API, free).
// Asked from the phone itself (not our server) and kept on the phone for a
// week, so the free service is asked rarely.

export type PlaceKind =
  | 'onsen' | 'sento' | 'park' | 'zoo' | 'michi' | 'view' | 'lake' | 'fall'
  | 'museum' | 'aquarium' | 'mall' | 'cinema' | 'fruit'

export interface Place {
  key: string // n123 / w45 / r6 (OpenStreetMap id)
  kind: PlaceKind
  name: string
  lat: number
  lon: number
  km: number
  min: number // estimated drive minutes
  notable: boolean // has a Wikipedia/Wikidata page
  hours?: string
  fee?: string
  web?: string
}

export const KIND_EMOJI: Record<PlaceKind, string> = {
  onsen: '♨️', sento: '🛁', park: '🌳', zoo: '🦒', michi: '🛣️', view: '🏞️', lake: '🛶', fall: '💧',
  museum: '🏛️', aquarium: '🐠', mall: '🛍️', cinema: '🎬', fruit: '🍓',
}

const OVERPASS = 'https://overpass-api.de/api/interpreter'

const nearQuery = (lat: number, lon: number) => `[out:json][timeout:25];
(
 nwr["amenity"="public_bath"](around:40000,${lat},${lon});
 wr["leisure"="park"]["name"]["wikidata"](around:25000,${lat},${lon});
 wr["leisure"="park"]["name"](around:5000,${lat},${lon});
 nwr["tourism"~"^(museum|aquarium|zoo)$"]["name"](around:30000,${lat},${lon});
 nwr["shop"="mall"]["name"](around:25000,${lat},${lon});
 nwr["amenity"="cinema"]["name"](around:25000,${lat},${lon});
 nwr["name"~"いちご狩り|苺狩り|イチゴ狩り|ぶどう狩り|りんご狩り|観光農園|フルーツ狩り|果物狩り"](around:40000,${lat},${lon});
);
out center tags;`

const driveQuery = (lat: number, lon: number) => `[out:json][timeout:25];
(
 nwr["name"~"^道の駅"](around:80000,${lat},${lon});
 nwr["tourism"="viewpoint"]["name"]["wikidata"](around:90000,${lat},${lon});
 nwr["natural"="waterfall"]["name"]["wikidata"](around:90000,${lat},${lon});
 wr["natural"="water"]["water"="lake"]["name"]["wikidata"](around:90000,${lat},${lon});
);
out center tags;`

/** Straight-line distance in km. */
export function km(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

/** Rough drive time: roads are ~1.35× the straight line; town roads slower. */
export function driveMin(straightKm: number) {
  const road = straightKm * 1.35
  const speed = road < 15 ? 25 : road < 40 ? 35 : 45
  return Math.max(3, Math.round((road / speed) * 60))
}

interface OsmEl {
  type: 'node' | 'way' | 'relation'
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

function kindOf(t: Record<string, string>): PlaceKind | null {
  const name = t.name ?? ''
  if (/狩り|観光農園/.test(name)) return 'fruit'
  if (/^道の駅/.test(name)) return 'michi'
  if (t.amenity === 'public_bath') return t['bath:type'] === 'onsen' || /温泉|スパ|spa/i.test(name) ? 'onsen' : 'sento'
  if (t.tourism === 'museum') return 'museum'
  if (t.tourism === 'aquarium') return 'aquarium'
  if (t.tourism === 'zoo') return 'zoo'
  if (t.shop === 'mall') return 'mall'
  if (t.amenity === 'cinema') return 'cinema'
  if (t.tourism === 'viewpoint') return 'view'
  if (t.natural === 'waterfall') return 'fall'
  if (t.natural === 'water') return 'lake'
  if (t.leisure === 'park') return 'park'
  return null
}

export function parseOsm(json: unknown, lat: number, lon: number, lang: string): Place[] {
  const els = ((json as { elements?: OsmEl[] })?.elements ?? []) as OsmEl[]
  const out = new Map<string, Place>()
  for (const e of els) {
    const t = e.tags ?? {}
    const plat = e.lat ?? e.center?.lat
    const plon = e.lon ?? e.center?.lon
    const kind = kindOf(t)
    const name = (lang === 'en' && t['name:en']) || t.name
    if (!kind || !name || plat == null || plon == null) continue
    const d = km(lat, lon, plat, plon)
    const key = `${e.type[0]}${e.id}`
    const web = t.website ?? t['contact:website']
    out.set(key, {
      key, kind, name: name.slice(0, 80), lat: plat, lon: plon,
      km: Math.round(d * 10) / 10, min: driveMin(d), notable: !!(t.wikidata || t.wikipedia),
      hours: t.opening_hours?.slice(0, 60),
      fee: t.charge?.slice(0, 40) ?? (t.fee === 'no' ? 'free' : undefined),
      web: web && /^https?:\/\//.test(web) ? web : undefined,
    })
  }
  return [...out.values()].sort((a, b) => a.km - b.km)
}

const WEEK = 7 * 86400000

async function cached(kind: 'near' | 'drive', lat: number, lon: number, lang: string): Promise<Place[]> {
  const key = `ikz-osm-v1-${kind}-${lang}-${lat.toFixed(2)},${lon.toFixed(2)}`
  try {
    const hit = JSON.parse(localStorage.getItem(key) ?? 'null') as { t: number; p: Place[] } | null
    if (hit && Date.now() - hit.t < WEEK && Array.isArray(hit.p)) return hit.p
  } catch {
    // storage blocked: just ask again
  }
  const q = kind === 'near' ? nearQuery(lat, lon) : driveQuery(lat, lon)
  const res = await fetch(OVERPASS, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(q),
  })
  if (!res.ok) throw new Error('overpass ' + res.status)
  const p = parseOsm(await res.json(), lat, lon, lang)
  try {
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), p }))
  } catch {
    // full or blocked: fine
  }
  return p
}

/** Places near home (onsen, parks, indoor ideas, fruit) + drive ideas. */
export async function loadPlaces(lat: number, lon: number, lang: string) {
  const [near, drive] = await Promise.all([cached('near', lat, lon, lang), cached('drive', lat, lon, lang)])
  return [...near, ...drive]
}

/** Opens the Google Maps app (or site) with directions from here. */
export const routeUrl = (lat: number, lon: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`

export const googleUrl = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`
export const tiktokUrl = (q: string) => `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`
