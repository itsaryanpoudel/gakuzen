import type { Metadata } from 'next'
import { getLang, getT } from '@/lib/i18n-server'
import type { DictKey } from '@/lib/i18n'
import { SITE_NAME } from '@/lib/constants'
import { DictionarySearch } from '@/components/dictionary/dictionary-search'
import { DICT_LABEL_KEYS, type DictLabels } from '@/lib/dict/labels'

export function generateMetadata(): Metadata {
  const t = getT()
  const title = t('dict.metaTitle')
  const description = t('dict.metaDesc')
  return {
    title,
    description,
    alternates: { canonical: '/dictionary' },
    keywords: ['Japanese dictionary', 'Japanese English dictionary', 'kanji dictionary', 'JLPT', 'romaji', 'Japanese for Nepali', '辞書', 'Gakuzen'],
    openGraph: { title, description, url: '/dictionary', siteName: SITE_NAME, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  }
}

/**
 * Dictionary (辞書): free for everyone, logged in or not. The search runs in
 * the browser on the files in public/dict (JMdict / KANJIDIC2, CC BY-SA 4.0),
 * so it needs no database and costs nothing per search.
 */
export default function DictionaryPage({ searchParams }: { searchParams: { q?: string } }) {
  const t = getT()
  const lang = getLang()
  const labels = Object.fromEntries(DICT_LABEL_KEYS.map((k) => [k, t(k as DictKey)])) as DictLabels
  const q = typeof searchParams.q === 'string' ? searchParams.q.slice(0, 60) : ''
  return <DictionarySearch labels={labels} lang={lang} initialQuery={q} />
}
