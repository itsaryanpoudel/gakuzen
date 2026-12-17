'use client'

// Ikouzen album (0053): private photo grid with category chips, adding
// several photos at once (made smaller on the phone first), full-screen viewer.
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LOCALES, makeT, type DictKey, type Lang } from '@/lib/i18n'
import { deletePhoto, editPhoto, uploadPhoto } from '@/app/ikouzen/album/actions'

export interface AlbumPhoto {
  id: string
  cat: string
  place: string | null
  note: string | null
  taken: string
  w: number
  h: number
  url: string
  thumbUrl: string
}
type T = ReturnType<typeof makeT>

export const PHOTO_CATS = ['onsen', 'park', 'food', 'festival', 'drive', 'garden', 'other'] as const
export const CAT_EMOJI: Record<string, string> = { onsen: '♨️', park: '🌳', food: '🍜', festival: '🎆', drive: '🚗', garden: '🥕', other: '📷' }

const ymdJst = (ms: number) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })
const errText = (t: T, e: string) => t(e === 'too_many' ? 'ikz4.tooMany' : e === 'invalid' ? 'ikz4.invalid' : e === 'upload' ? 'ikz4.uploadFail' : 'ikz4.error')

/** Make a photo smaller on the phone: longest side `max` px, JPG. */
async function shrink(file: File, max: number, q: number) {
  let src: ImageBitmap | HTMLImageElement
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    src = await new Promise<HTMLImageElement>((ok, bad) => {
      const img = new Image()
      img.onload = () => ok(img)
      img.onerror = bad
      img.src = URL.createObjectURL(file)
    })
  }
  const k = Math.min(1, max / Math.max(src.width, src.height))
  const w = Math.max(1, Math.round(src.width * k))
  const h = Math.max(1, Math.round(src.height * k))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  c.getContext('2d')!.drawImage(src, 0, 0, w, h)
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', q))
  if (!blob) throw new Error('shrink')
  return { blob, w, h }
}

export function AlbumApp({ lang, photos, bytes, today, prefill }: {
  lang: Lang; photos: AlbumPhoto[]; bytes: number; today: string; prefill: { cat: string; place: string } | null
}) {
  const t = makeT(lang)
  const loc = LOCALES[lang]
  const [cat, setCat] = useState<string>('all')
  const [open, setOpen] = useState<number | null>(null)
  const [picked, setPicked] = useState<File[] | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const shown = useMemo(() => (cat === 'all' ? photos : photos.filter((p) => p.cat === cat)), [photos, cat])
  const count = (c: string) => photos.filter((p) => p.cat === c).length
  const mb = bytes / 1024 / 1024

  return (
    <div className="ikz" data-testid="ika-app">
      <div className="ikz-screen">
        <div className="ikz-top">
          <span><Link href="/ikouzen" className="ikz-q" data-testid="ika-back">← {t('ikz3.back')}</Link></span>
          <b>🖼 {t('ikz4.title')}</b>
          <span data-testid="ika-count">{t('ikz4.count', { n: String(photos.length), mb: mb < 10 ? mb.toFixed(1) : String(Math.round(mb)) })}</span>
        </div>
        {prefill?.place ? <p className="ikg-tip" data-testid="ika-prefill">{t('ikz4.forPlace', { place: prefill.place })}</p> : null}
        <label className="ikz-btn ika-addbtn" data-testid="ika-add">
          + {t('ikz4.add')}
          <input ref={fileRef} type="file" accept="image/*" multiple hidden data-testid="ika-file"
            onChange={(e) => { const f = [...(e.target.files ?? [])].slice(0, 30); if (f.length) setPicked(f); e.target.value = '' }} />
        </label>
        <div className="ikz-chips ika-chips">
          <button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')} data-testid="ika-cat-all">{t('ikz4.all')} {photos.length}</button>
          {PHOTO_CATS.filter((c) => c !== 'other' || count('other')).map((c) => (
            <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)} data-testid={`ika-cat-${c}`}>
              {CAT_EMOJI[c]} {t(`ikz4.cat.${c}` as DictKey)} {count(c) || ''}
            </button>
          ))}
        </div>
        {shown.length ? (
          <div className="ika-grid" data-testid="ika-grid">
            {shown.map((p, i) => (
              <button key={p.id} className="ika-cell" onClick={() => setOpen(i)} data-testid="ika-photo" aria-label={p.place ?? p.taken}>
                {p.thumbUrl ? <img src={p.thumbUrl} alt="" loading="lazy" /> : <span>{CAT_EMOJI[p.cat]}</span>}
              </button>
            ))}
          </div>
        ) : (
          <p className="ikz-empty" data-testid="ika-empty">{t(photos.length ? 'ikz4.noneHere' : 'ikz4.none')}</p>
        )}
        <p className="ikz-src">{t('ikz4.private')}</p>
      </div>
      {picked ? <AddSheet t={t} files={picked} today={today} prefill={prefill} close={() => setPicked(null)} /> : null}
      {open != null && shown[open] ? (
        <Viewer t={t} loc={loc} list={shown} index={open} setIndex={setOpen} today={today} />
      ) : null}
    </div>
  )
}

function AddSheet({ t, files, today, prefill, close }: { t: T; files: File[]; today: string; prefill: { cat: string; place: string } | null; close: () => void }) {
  const router = useRouter()
  const [cat, setCat] = useState(PHOTO_CATS.includes(prefill?.cat as never) ? prefill!.cat : 'other')
  const [place, setPlace] = useState(prefill?.place ?? '')
  const [note, setNote] = useState('')
  const [day, setDay] = useState('')
  const [done, setDone] = useState<number | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const previews = useMemo(() => files.slice(0, 12).map((f) => URL.createObjectURL(f)), [files])
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews])

  const save = async () => {
    setErr(null)
    setDone(0)
    for (let i = 0; i < files.length; i++) {
      const f = files[i]
      try {
        const full = await shrink(f, 1600, 0.82)
        const thumb = await shrink(f, 360, 0.7)
        const fd = new FormData()
        fd.append('full', new File([full.blob], 'photo.jpg', { type: 'image/jpeg' }))
        fd.append('thumb', new File([thumb.blob], 'thumb.jpg', { type: 'image/jpeg' }))
        const own = f.lastModified ? ymdJst(f.lastModified) : today
        fd.append('taken', day || (own <= today ? own : today))
        fd.append('cat', cat)
        fd.append('place', place)
        fd.append('note', note)
        fd.append('w', String(full.w))
        fd.append('h', String(full.h))
        const e = await uploadPhoto(fd)
        if (e) { setErr(errText(t, e)); setDone(null); router.refresh(); return }
      } catch {
        setErr(t('ikz4.readFail', { name: f.name }))
        setDone(null)
        router.refresh()
        return
      }
      setDone(i + 1)
    }
    close()
    router.refresh()
  }

  return (
    <div className="ikg-sheet" role="dialog" data-testid="ika-sheet">
      <div className="ikg-sheetin">
        <b className="ikg-h">{t('ikz4.addN', { n: String(files.length) })}</b>
        <div className="ika-prev">{previews.map((u) => <img key={u} src={u} alt="" />)}</div>
        <div className="ikz-chips ikg-types">
          {PHOTO_CATS.map((c) => (
            <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)} data-testid={`ika-f-cat-${c}`}>{CAT_EMOJI[c]} {t(`ikz4.cat.${c}` as DictKey)}</button>
          ))}
        </div>
        <input value={place} maxLength={60} onChange={(e) => setPlace(e.target.value)} placeholder={t('ikz4.f.place')} data-testid="ika-f-place" />
        <textarea value={note} maxLength={300} rows={2} onChange={(e) => setNote(e.target.value)} placeholder={t('ikz4.f.note')} data-testid="ika-f-note" />
        <label className="ika-day">
          {t('ikz4.f.date')}
          <input type="date" value={day} max={today} onChange={(e) => setDay(e.target.value)} data-testid="ika-f-date" />
          {!day ? <span className="ikz-rd">{t('ikz4.f.dateAuto')}</span> : null}
        </label>
        {done != null ? <p className="ikz-msg" data-testid="ika-progress">{t('ikz4.saving', { n: String(done), total: String(files.length) })}</p> : null}
        {err ? <p className="ikz-err" data-testid="ika-err">{err}</p> : null}
        <div className="ikz-btns">
          <button className="ikz-btn" disabled={done != null} onClick={save} data-testid="ika-f-save">{t('ikz2.f.save')}</button>
          <button className="ikz-btn ikz-btn2" disabled={done != null} onClick={close}>{t('ikz2.f.cancel')}</button>
        </div>
      </div>
    </div>
  )
}

function Viewer({ t, loc, list, index, setIndex, today }: { t: T; loc: string; list: AlbumPhoto[]; index: number; setIndex: (i: number | null) => void; today: string }) {
  const router = useRouter()
  const p = list[index]
  const [editing, setEditing] = useState(false)
  const [busy, start] = useTransition()
  const [f, setF] = useState({ cat: p.cat, place: p.place ?? '', note: p.note ?? '', taken: p.taken })
  useEffect(() => { setEditing(false); setF({ cat: p.cat, place: p.place ?? '', note: p.note ?? '', taken: p.taken }) }, [p])
  const go = (d: number) => setIndex(Math.max(0, Math.min(list.length - 1, index + d)))
  const touch = useRef<number | null>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); if (e.key === 'Escape') setIndex(null) }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  return (
    <div className="ika-view" role="dialog" data-testid="ika-viewer"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
      onTouchEnd={(e) => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1) }}>
      <div className="ika-vtop">
        <span>{index + 1} / {list.length}</span>
        <button onClick={() => setIndex(null)} aria-label="close" data-testid="ika-close">×</button>
      </div>
      <div className="ika-vimg">
        {index > 0 ? <button className="ika-nav ika-l" onClick={() => go(-1)} aria-label="previous" data-testid="ika-prev">‹</button> : null}
        {p.url ? <img src={p.url} alt={p.place ?? ''} data-testid="ika-full" /> : null}
        {index < list.length - 1 ? <button className="ika-nav ika-r" onClick={() => go(1)} aria-label="next" data-testid="ika-next">›</button> : null}
      </div>
      <div className="ika-info" data-testid="ika-info">
        {editing ? (
          <div className="ikz-form">
            <div className="ikz-chips ikg-types">
              {PHOTO_CATS.map((c) => <button key={c} className={f.cat === c ? 'on' : ''} onClick={() => setF({ ...f, cat: c })}>{CAT_EMOJI[c]}</button>)}
            </div>
            <input value={f.place} maxLength={60} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder={t('ikz4.f.place')} data-testid="ika-e-place" />
            <input value={f.note} maxLength={300} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder={t('ikz4.f.note')} data-testid="ika-e-note" />
            <input type="date" value={f.taken} max={today} onChange={(e) => setF({ ...f, taken: e.target.value })} />
            <div className="ikz-btns">
              <button className="ikz-btn" disabled={busy} data-testid="ika-e-save" onClick={() => start(async () => { await editPhoto({ id: p.id, ...f }); setEditing(false); router.refresh() })}>{t('ikz2.f.save')}</button>
              <button className="ikz-btn ikz-btn2" onClick={() => setEditing(false)}>{t('ikz2.f.cancel')}</button>
            </div>
          </div>
        ) : (
          <>
            <b>{CAT_EMOJI[p.cat]} {p.place || t(`ikz4.cat.${p.cat}` as DictKey)}</b>
            <span className="ikz-rd"> · {new Date(p.taken + 'T12:00:00+09:00').toLocaleDateString(loc, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
            {p.note ? <p data-testid="ika-note">{p.note}</p> : null}
            <div className="ikz-btns">
              <button className="ikz-btn ikz-btn2" onClick={() => setEditing(true)} data-testid="ika-edit">{t('ikz3.edit')}</button>
              <button className="ikz-btn ikz-btn2 ikg-del" disabled={busy} data-testid="ika-delete" onClick={() => {
                if (confirm(t('ikz4.deleteAsk'))) start(async () => {
                  await deletePhoto(p.id)
                  setIndex(list.length > 1 ? Math.min(index, list.length - 2) : null)
                  router.refresh()
                })
              }}>{t('ikz3.delete')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
