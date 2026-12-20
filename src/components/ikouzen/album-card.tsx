'use client'

// The "Album" card on Ikouzen's main screen (0053): newest pictures + count.
import Link from 'next/link'
import type { makeT } from '@/lib/i18n'
import type { AlbumSummary } from './app'

type T = ReturnType<typeof makeT>

export function AlbumCard({ t, a }: { t: T; a: AlbumSummary }) {
  return (
    <>
      <div className="ikz-sec">
        <b>🖼 {t('ikz4.title')}</b>
        <Link href="/ikouzen/album?add=1" className="ikz-q" data-testid="ikz-album-add">+ {t('ikz4.addShort')}</Link>
      </div>
      <Link href="/ikouzen/album" className="ikz-list ika-card" data-testid="ikz-album">
        {a.thumbs.length ? (
          <span className="ika-strip">
            {a.thumbs.map((u) => <img key={u} src={u} alt="" loading="lazy" />)}
          </span>
        ) : (
          <span className="ika-cardempty">{t('ikz4.cardEmpty')}</span>
        )}
        <span className="ikg-open">{t('ikz4.cardCount', { n: String(a.count) })} ›</span>
      </Link>
    </>
  )
}
