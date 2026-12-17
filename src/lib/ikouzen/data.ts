import { readFile } from 'node:fs/promises'
import path from 'node:path'

// Ikouzen's free data sources (no keys, no cost):
//  - Open-Meteo: forecast (16 days), past days (archive), place search
//  - Japan Meteorological Agency (JMA): area list and warnings
// Answers are cached by Next.js so each source is asked at most every
// 30 minutes (warnings 10 minutes) per place. For tests, IKOUZEN_MOCK_DIR
// points at a folder of saved answers instead of the internet.

const MOCK = process.env.IKOUZEN_MOCK_DIR

async function getJson<T>(url: string, revalidate: number, mockName: string): Promise<T | null> {
  try {
    if (MOCK) return JSON.parse(await readFile(path.join(MOCK, mockName), 'utf8')) as T
    const res = await fetch(url, { next: { revalidate }, headers: { 'User-Agent': 'Ikouzen (personal weather page)' } })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

const r1 = (n: number) => Math.round(n * 100) / 100

// ---------------- weather ----------------

export interface Day {
  date: string // YYYY-MM-DD
  code: number
  max: number
  min: number
  rain: number // chance %, -1 = unknown (past days)
  mm: number
}
export interface Forecast {
  now: { temp: number; code: number; wind: number }
  days: Day[] // today first, 16 days
  hours: { time: string; temp: number; rain: number; code: number }[] // next 24 hours from now
}

interface OmForecast {
  current?: { time: string; temperature_2m: number; weather_code: number; wind_speed_10m: number }
  hourly?: { time: string[]; temperature_2m: number[]; precipitation_probability: (number | null)[]; weather_code: number[] }
  daily?: {
    time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]
    precipitation_probability_max: (number | null)[]; precipitation_sum: (number | null)[]
  }
}

export async function getForecast(lat: number, lon: number): Promise<Forecast | null> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${r1(lat)}&longitude=${r1(lon)}` +
    '&current=temperature_2m,weather_code,wind_speed_10m' +
    '&hourly=temperature_2m,precipitation_probability,weather_code' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum' +
    '&timezone=Asia%2FTokyo&forecast_days=16&wind_speed_unit=ms'
  const d = await getJson<OmForecast>(url, 1800, 'forecast.json')
  if (!d?.current || !d.daily || !d.hourly) return null
  const days: Day[] = d.daily.time.map((date, i) => ({
    date,
    code: d.daily!.weather_code[i] ?? 0,
    max: Math.round(d.daily!.temperature_2m_max[i] ?? 0),
    min: Math.round(d.daily!.temperature_2m_min[i] ?? 0),
    rain: d.daily!.precipitation_probability_max[i] ?? 0,
    mm: d.daily!.precipitation_sum[i] ?? 0,
  }))
  const nowHour = d.current.time.slice(0, 13)
  const start = Math.max(0, d.hourly.time.findIndex((t) => t.slice(0, 13) === nowHour))
  const hours = d.hourly.time.slice(start, start + 24).map((time, j) => ({
    time,
    temp: Math.round(d.hourly!.temperature_2m[start + j] ?? 0),
    rain: d.hourly!.precipitation_probability[start + j] ?? 0,
    code: d.hourly!.weather_code[start + j] ?? 0,
  }))
  return {
    now: { temp: Math.round(d.current.temperature_2m), code: d.current.weather_code, wind: Math.round(d.current.wind_speed_10m) },
    days,
    hours,
  }
}

interface OmArchive {
  daily?: { time: string[]; weather_code?: number[]; temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[]; precipitation_sum: (number | null)[] }
}

/** What really happened on past days (for the Month view). */
export async function getPast(lat: number, lon: number, start: string, end: string): Promise<Day[]> {
  if (start > end) return []
  const url =
    `https://archive-api.open-meteo.com/v1/archive?latitude=${r1(lat)}&longitude=${r1(lon)}&start_date=${start}&end_date=${end}` +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Asia%2FTokyo'
  const d = await getJson<OmArchive>(url, 21600, 'past.json')
  if (!d?.daily) return []
  return d.daily.time
    .map((date, i) => ({
      date,
      code: d.daily!.weather_code?.[i] ?? ((d.daily!.precipitation_sum[i] ?? 0) >= 1 ? 61 : 2),
      max: Math.round(d.daily!.temperature_2m_max[i] ?? NaN),
      min: Math.round(d.daily!.temperature_2m_min[i] ?? NaN),
      rain: -1,
      mm: d.daily!.precipitation_sum[i] ?? 0,
    }))
    .filter((x) => Number.isFinite(x.max) && Number.isFinite(x.min))
}

export interface MonthNormal {
  month: number // 1–12
  max: number
  min: number
  mm: number // rain per month
  rainyDays: number // days with 1 mm or more
}

/** Normal weather by month: the average of the last 10 full years. */
export async function getNormals(lat: number, lon: number): Promise<MonthNormal[]> {
  const y = new Date().getFullYear() - 1
  const url =
    `https://archive-api.open-meteo.com/v1/archive?latitude=${r1(lat)}&longitude=${r1(lon)}&start_date=${y - 9}-01-01&end_date=${y}-12-31` +
    '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Asia%2FTokyo'
  const d = await getJson<OmArchive>(url, 2592000, 'normals.json')
  if (!d?.daily) return []
  const acc = Array.from({ length: 12 }, () => ({ max: 0, min: 0, mm: 0, wet: 0, n: 0 }))
  d.daily.time.forEach((date, i) => {
    const mx = d.daily!.temperature_2m_max[i], mn = d.daily!.temperature_2m_min[i]
    if (mx == null || mn == null) return
    const a = acc[Number(date.slice(5, 7)) - 1]
    const mm = d.daily!.precipitation_sum[i] ?? 0
    a.max += mx; a.min += mn; a.mm += mm; a.n += 1
    if (mm >= 1) a.wet += 1
  })
  const years = new Set(d.daily.time.map((t) => t.slice(0, 4))).size || 1
  return acc.map((a, i) => ({
    month: i + 1,
    max: a.n ? Math.round(a.max / a.n) : 0,
    min: a.n ? Math.round(a.min / a.n) : 0,
    mm: Math.round(a.mm / years),
    rainyDays: Math.round(a.wet / years),
  }))
}

// ---------------- places (search a town) ----------------

interface JmaArea {
  offices: Record<string, { name: string; enName: string }>
  class10s: Record<string, { parent: string }>
  class15s: Record<string, { parent: string }>
  class20s: Record<string, { name: string; enName: string; kana: string; parent: string }>
}

async function areas(): Promise<JmaArea | null> {
  return getJson<JmaArea>('https://www.jma.go.jp/bosai/common/const/area.json', 604800, 'area.json')
}

/** Prefecture (JMA office) name, e.g. 110000 → 埼玉県. */
export async function officeName(office: string | null): Promise<string | null> {
  if (!office) return null
  const a = await areas()
  return a?.offices?.[office]?.name ?? null
}

export interface TownHit {
  area: string // JMA 7-digit city code (for warnings)
  office: string // JMA 6-digit office (prefecture) code
  name: string // 川越市
  en: string // Kawagoe City
  pref: string // 埼玉県
  prefEn: string // Saitama
}

const kata2hira = (s: string) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** Find a city/town/village in JMA's list by Japanese name, kana or English. */
export async function searchTowns(q: string): Promise<TownHit[]> {
  const a = await areas()
  const term = kata2hira(q.trim().toLowerCase())
  if (!a || term.length < 1) return []
  const hits: TownHit[] = []
  for (const [code, c] of Object.entries(a.class20s)) {
    if (!(c.name.includes(term) || c.kana.includes(term) || c.enName.toLowerCase().includes(term))) continue
    const office = a.class10s[a.class15s[c.parent]?.parent ?? '']?.parent ?? ''
    const o = a.offices[office]
    if (!o) continue
    hits.push({ area: code, office, name: c.name, en: c.enName, pref: o.name, prefEn: o.enName })
    if (hits.length >= 12) break
  }
  return hits
}

interface GeoResult { results?: { latitude: number; longitude: number; admin1?: string; population?: number }[] }

/** The map position of a town (Open-Meteo place search, by English name). */
export async function locateTown(en: string, prefEn: string): Promise<{ lat: number; lon: number } | null> {
  const name = en.replace(/\s+(City|Town|Village|Ward)$/i, '').replace(/-(shi|machi|cho|mura)$/i, '')
  const d = await getJson<GeoResult>(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&language=en&countryCode=JP`,
    604800,
    'geo.json',
  )
  const list = d?.results ?? []
  const pref = prefEn.split(' ')[0].toLowerCase()
  const best = list.find((r) => (r.admin1 ?? '').toLowerCase().includes(pref)) ?? null
  return best ? { lat: best.latitude, lon: best.longitude } : null
}

/** Garden climate zone from the prefecture (JMA office code). */
export function zoneOf(office: string, lat: number): 'cold' | 'cool' | 'temperate' | 'warm' | 'subtropical' {
  const p = office.slice(0, 2)
  if (p === '01') return 'cold' // Hokkaido
  if (p === '47') return 'subtropical' // Okinawa
  if (['02', '03', '04', '05', '06', '07', '20'].includes(p)) return 'cool' // Tohoku, Nagano
  if (['39', '45', '46'].includes(p) || lat < 32) return 'warm' // Kochi, Miyazaki, Kagoshima
  return 'temperate'
}

// ---------------- warnings ----------------

export interface Warning {
  code: string // JMA code, e.g. '21' = dry air advisory
  level: 'special' | 'warning' | 'advisory'
}

interface JmaWarning {
  areaTypes?: { areas: { code: string; warnings: { code?: string; status: string }[] }[] }[]
}

const SPECIAL = ['32', '33', '35', '36', '37', '38']
const WARN = ['02', '03', '04', '05', '06', '07', '08']

/** Warnings and advisories in force for this city right now. */
export async function getWarnings(office: string, area: string): Promise<Warning[] | null> {
  if (!/^\d{6}$/.test(office) || !/^\d{7}$/.test(area)) return null
  const d = await getJson<JmaWarning>(`https://www.jma.go.jp/bosai/warning/data/warning/${office}.json`, 600, 'warning.json')
  if (!d?.areaTypes) return null
  const mine = d.areaTypes.flatMap((t) => t.areas).find((x) => x.code === area)
  if (!mine) return []
  return mine.warnings
    .filter((w) => w.code && (w.status === '発表' || w.status === '継続'))
    .map((w) => ({ code: w.code!, level: SPECIAL.includes(w.code!) ? 'special' : WARN.includes(w.code!) ? 'warning' : 'advisory' }) as Warning)
    .sort((a, b) => ['special', 'warning', 'advisory'].indexOf(a.level) - ['special', 'warning', 'advisory'].indexOf(b.level))
}

/** All JMA warning codes we have names for (see i18n keys ikz.w.<code>). */
export const WARNING_CODES = ['02', '03', '04', '05', '06', '07', '08', '10', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '32', '33', '35', '36', '37', '38'] as const
