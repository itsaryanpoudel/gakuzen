/**
 * The PDF record of a meeting room (Admin → Meeting rooms → Download PDF).
 *
 * Made in the admin's browser with PDFKit, so nothing extra is stored on the
 * server. Fonts (free, SIL Open Font License, in /public/fonts/pdf) are
 * loaded only when a PDF is made: Mukta for English and Nepali, Noto Sans JP
 * for Japanese and Noto Emoji for emoji (in black and white). Times are
 * Japan time, like everywhere on Gakuzen.
 */
import type { MeetingTranscript } from './meetings'

type FontKey = 'body' | 'bold' | 'jp' | 'emoji'
const FONT_FILES: Record<FontKey, string> = {
  body: '/fonts/pdf/Mukta-Regular.ttf',
  bold: '/fonts/pdf/Mukta-Bold.ttf',
  jp: '/fonts/pdf/NotoSansJP-Regular.ttf',
  emoji: '/fonts/pdf/NotoEmoji-Regular.ttf',
}

const EMOJI = new RegExp('\\p{Extended_Pictographic}|\\p{Regional_Indicator}|[\\u{1F3FB}-\\u{1F3FF}\\u200D\\uFE0F\\u20E3]', 'u')
// Japanese / Chinese characters, kana, full-width forms, and symbols Mukta does not have (arrows, ✓, ★ …)
const JP = /[\u2190-\u2BFF\u3000-\u30FF\u3190-\u31FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/

function graphemes(text: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(t: string): Iterable<{ segment: string }> } }).Segmenter
  if (Seg) return Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(text), (s) => s.segment)
  return Array.from(text)
}

/** Split text into runs that each use one font. */
export function fontRuns(text: string, base: FontKey): { font: FontKey; text: string }[] {
  const runs: { font: FontKey; text: string }[] = []
  for (const g of graphemes(text)) {
    const font: FontKey = EMOJI.test(g) ? 'emoji' : JP.test(g) ? 'jp' : base
    const last = runs[runs.length - 1]
    if (last && last.font === font) last.text += g
    else runs.push({ font, text: g })
  }
  return runs
}

const jst = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', ...opts }).format(new Date(iso))
const dateTime = (iso: string) => jst(iso, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

/** A file name like Gakuzen-meeting-staff-meeting-2026-12-01.pdf */
export function meetingPdfName(title: string, when = new Date()): string {
  const slug = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'room'
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(when)
  return `Gakuzen-meeting-${slug}-${day}.pdf`
}

export async function buildMeetingPdf(t: MeetingTranscript, roleName: (key: string) => string): Promise<Blob> {
  const [mod, fonts] = await Promise.all([
    import('pdfkit/js/pdfkit.standalone.js'),
    Promise.all(
      (Object.keys(FONT_FILES) as FontKey[]).map(async (k) => {
        const res = await fetch(FONT_FILES[k])
        if (!res.ok) throw new Error(`Could not load the font ${FONT_FILES[k]}`)
        return [k, await res.arrayBuffer()] as const
      }),
    ),
  ])
  const PDFDocument = mod.default
  const M = { top: 54, bottom: 60, left: 54, right: 54 }
  const doc = new PDFDocument({
    size: 'A4',
    margins: M,
    bufferPages: true,
    info: { Title: `Gakuzen meeting room: ${t.room.title}`, Author: 'Gakuzen', Subject: 'Meeting room record' },
  })
  for (const [k, data] of fonts) doc.registerFont(k, data)
  const chunks: Uint8Array[] = []
  doc.on('data', (c) => chunks.push(c))
  const done = new Promise<void>((resolve) => doc.on('end', () => resolve()))

  const width = doc.page.width - M.left - M.right
  const INK = '#18212F'
  const GREY = '#5B6474'
  const BLUE = '#2F5BD3'

  /** Text in several fonts (English / Nepali / Japanese / emoji), wrapped to the page width. */
  const rich = (text: string, base: FontKey, size: number, color: string, gap = 0) => {
    const runs = fontRuns(text, base)
    if (runs.length === 0) return
    doc.fillColor(color)
    runs.forEach((r, i) => {
      doc.font(r.font).fontSize(size).text(r.text, { width, continued: i < runs.length - 1, lineGap: gap })
    })
  }
  const line = (color = '#DCE3EF') => {
    doc.moveDown(0.4)
    doc.strokeColor(color).lineWidth(0.7).moveTo(M.left, doc.y).lineTo(M.left + width, doc.y).stroke()
    doc.moveDown(0.6)
  }

  // ---- header
  doc.font('bold').fontSize(9).fillColor(BLUE).text('GAKUZEN · MEETING ROOM RECORD', { width })
  doc.moveDown(0.3)
  rich(t.room.title, 'bold', 20, INK)
  if (t.room.description) {
    doc.moveDown(0.2)
    rich(t.room.description, 'body', 11, GREY)
  }
  line()
  const roles = t.room.roles.map((k) => `All ${roleName(k).toLowerCase()}s`.replace(/ss$/, 's'))
  const facts: [string, string][] = [
    ['Opened', `${dateTime(t.room.created_at)}${t.room.created_by ? ` by ${t.room.created_by}` : ''}`],
    ['Closed', t.room.closed_at ? `${dateTime(t.room.closed_at)}${t.room.closed_by ? ` by ${t.room.closed_by}` : ''}` : 'Still open'],
    ['Who could join', [...roles, ...(t.named.length ? [`by name: ${t.named.join(', ')}`] : [])].join(' + ') || '—'],
    ['People who could open it', `${t.room.people} (admins included)`],
    ['Messages', String(t.messages.length)],
    ['PDF made', `${dateTime(new Date().toISOString())}`],
  ]
  for (const [k, v] of facts) {
    doc.font('bold').fontSize(9.5).fillColor(GREY).text(`${k}:  `, { width, continued: true })
    doc.font('body').fillColor(INK).text(v, { width })
  }
  doc.moveDown(0.3)
  doc.font('body').fontSize(8.5).fillColor(GREY).text('All times are Japan time (JST).', { width })
  line()

  // ---- messages, with a heading for each day
  if (t.messages.length === 0) {
    doc.font('body').fontSize(11).fillColor(GREY).text('No messages were sent in this room.', { width })
  }
  let day = ''
  for (const m of t.messages) {
    const d = jst(m.at, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
    if (d !== day) {
      day = d
      if (doc.y > doc.page.height - M.bottom - 80) doc.addPage()
      doc.moveDown(0.4)
      doc.font('bold').fontSize(10.5).fillColor(BLUE).text(d, { width })
      doc.moveDown(0.3)
    }
    if (doc.y > doc.page.height - M.bottom - 40) doc.addPage()
    const who = `${m.username}${m.role !== 'student' ? ` · ${roleName(m.role)}` : ''} · ${jst(m.at, { hour: '2-digit', minute: '2-digit' })}`
    rich(who, 'bold', 9, GREY)
    rich(m.body, 'body', 11, INK, 1)
    doc.moveDown(0.55)
  }

  // ---- page numbers
  const range = doc.bufferedPageRange()
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i)
    const bottom = doc.page.margins.bottom
    doc.page.margins.bottom = 0
    doc
      .font('body')
      .fontSize(8)
      .fillColor(GREY)
      .text(`Gakuzen meeting room record · page ${i + 1} of ${range.count}`, M.left, doc.page.height - 36, {
        width,
        align: 'center',
        lineBreak: false,
      })
    doc.page.margins.bottom = bottom
  }

  doc.end()
  await done
  return new Blob(chunks as BlobPart[], { type: 'application/pdf' })
}

/** Save a file on this device (desktop: Downloads; iPhone / iPad: asks where to save). */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
