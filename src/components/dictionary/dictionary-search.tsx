'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Lang } from '@/lib/i18n'
import { GakuzenSensei } from '@/components/zero/gakuzen-sensei'
import { useJaVoice } from '@/components/zero/use-voice'
import {
  buildIndex,
  posGroups,
  search,
  type DictIndex,
  type Kanji,
  type PosGroup,
  type RawKanji,
  type RawWord,
  type Word,
} from '@/lib/dict/search'
import type { DictLabels } from '@/lib/dict/labels'

// Tappable examples under the search bar: Japanese, romaji and English.
export const EXAMPLES = ['食べる', 'arigatou', 'water', '学校', 'きれい', 'work']
const LIMIT = 50
// Bump with the files' "v" (scripts/build-dict.mjs) so phones fetch the new copy.
const DATA_VERSION = 1

const KANJI_CHAR = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/

export function fill(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''))
}

// One shared copy per page visit (the files are ~1 MB compressed).
let loading: Promise<DictIndex> | null = null
export function loadIndex(): Promise<DictIndex> {
  if (!loading) {
    loading = Promise.all([
      fetch(`/dict/words.json?v=${DATA_VERSION}`).then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.json() as Promise<{ w: RawWord[] }>
      }),
      fetch(`/dict/kanji.json?v=${DATA_VERSION}`).then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.json() as Promise<{ k: RawKanji[] }>
      }),
    ])
      .then(([w, k]) => buildIndex(w.w, k.k))
      .catch((e) => {
        loading = null
        throw e
      })
  }
  return loading
}

export function DictionarySearch({ labels, lang, initialQuery }: { labels: DictLabels; lang: Lang; initialQuery: string }) {
  const L = labels
  const [index, setIndex] = useState<DictIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const [input, setInput] = useState(initialQuery)
  const [query, setQuery] = useState(initialQuery.trim())
  const inputRef = useRef<HTMLInputElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const { ready: voiceReady, speak } = useJaVoice()

  const open = useCallback(() => {
    setFailed(false)
    loadIndex()
      .then(setIndex)
      .catch(() => setFailed(true))
  }, [])
  useEffect(open, [open])

  // Search a moment after typing stops, and keep the address (?q=) in step so it can be shared.
  useEffect(() => {
    const t = window.setTimeout(() => setQuery(input.trim()), 180)
    return () => window.clearTimeout(t)
  }, [input])
  useEffect(() => {
    const url = new URL(window.location.href)
    if (query) url.searchParams.set('q', query)
    else url.searchParams.delete('q')
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
  }, [query])

  const result = useMemo(() => (index && query ? search(index, query, LIMIT) : null), [index, query])

  const lookUp = (q: string) => {
    setInput(q)
    setQuery(q)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const posLabel = (g: PosGroup) => L[`dict.pos.${g}`]
  const nf = new Intl.NumberFormat(lang === 'ne' ? 'ne-NP' : lang === 'ja' ? 'ja-JP' : 'en-GB')

  return (
    <div className="pb-14" data-testid="dict-page">
      {/* Search hero */}
      <section className="px-4 pt-5 sm:px-5 sm:pt-10" ref={topRef}>
        <div className="relative mx-auto max-w-4xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#FF922B] via-[#F76707] to-[#D9480F] px-5 pb-7 pt-7 text-white shadow-xl shadow-[#F76707]/20 sm:px-10 sm:pb-10 sm:pt-10">
          <span className="pointer-events-none absolute -right-4 -top-8 select-none font-heading text-[8rem] leading-none text-white/10 sm:text-[12rem]" aria-hidden>
            辞
          </span>
          <span className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" aria-hidden />
          <div className="relative">
            <h1 className="font-heading text-3xl sm:text-4xl">
              {L['dict.title']} <span className="ml-1 text-xl text-white/70 sm:text-2xl">辞書</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">{L['dict.sub']}</p>

            <form
              role="search"
              className="relative mt-5"
              onSubmit={(e) => {
                e.preventDefault()
                setQuery(input.trim())
                inputRef.current?.blur()
              }}
            >
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl" aria-hidden>
                🔍
              </span>
              <input
                ref={inputRef}
                type="search"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={60}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={L['dict.placeholder']}
                aria-label={L['dict.searchLabel']}
                data-testid="dict-input"
                className="h-14 w-full rounded-2xl border-0 bg-white pl-12 pr-24 text-lg text-ink shadow-lg outline-none ring-4 ring-white/0 transition placeholder:text-ink/35 focus:ring-white/40 [&::-webkit-search-cancel-button]:hidden"
              />
              {input && (
                <button
                  type="button"
                  onClick={() => {
                    setInput('')
                    setQuery('')
                    inputRef.current?.focus()
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl px-3 py-2 text-sm font-bold text-ink/50 hover:bg-ink/5 hover:text-ink"
                  data-testid="dict-clear"
                >
                  ✕ {L['dict.clear']}
                </button>
              )}
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-bold text-white/80">{L['dict.try']}</span>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => lookUp(ex)}
                  className="rounded-full bg-white/15 px-3 py-1 font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25"
                  data-testid="dict-example"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto mt-5 max-w-4xl px-4 sm:px-5" aria-live="polite">
        {failed ? (
          <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-black/5" data-testid="dict-error">
            <p className="text-ink/70">{L['dict.loadError']}</p>
            <button type="button" onClick={open} className="mt-4 rounded-full bg-menu px-5 py-2 font-bold text-white shadow">
              {L['dict.retry']}
            </button>
          </div>
        ) : !index ? (
          <div className="flex items-center justify-center gap-3 rounded-3xl bg-white p-6 text-ink/60 shadow-sm ring-1 ring-black/5" data-testid="dict-loading">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#F76707] border-t-transparent" aria-hidden />
            {L['dict.loading']}
          </div>
        ) : !result ? (
          <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-8 text-center shadow-sm ring-1 ring-black/5 sm:flex-row sm:gap-6 sm:text-left" data-testid="dict-empty">
            <GakuzenSensei pose="teach" size={120} label="" />
            <div className="mt-3 sm:mt-0">
              <h2 className="font-heading text-xl text-ink">{L['dict.emptyTitle']}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{L['dict.emptyTip']}</p>
              <p className="mt-3 text-xs font-bold text-ink/40">
                {fill(L['dict.size'], { words: nf.format(index.words.length), kanji: nf.format(index.kanjiList.length) })}
              </p>
            </div>
          </div>
        ) : result.total === 0 && result.kanji.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-8 text-center shadow-sm ring-1 ring-black/5" data-testid="dict-none">
            <GakuzenSensei pose="think" size={110} label="" />
            <p className="mt-3 font-bold text-ink">{fill(L['dict.none'], { q: query })}</p>
            <p className="mt-1 text-sm text-ink/60">{L['dict.noneTip']}</p>
            <WebLinks q={query} lang={lang} L={L} big />
          </div>
        ) : (
          <>
            {lang !== 'en' && <p className="mb-3 text-xs font-bold text-ink/50">ℹ️ {L['dict.englishNote']}</p>}

            {result.kanji.length > 0 && (
              <section className="mb-6" data-testid="dict-kanji-section">
                <h2 className="mb-2 font-heading text-lg text-ink">{L['dict.kanjiTitle']}</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {result.kanji.map((k) => (
                    <KanjiCard key={k.char} k={k} L={L} onLookUp={lookUp} />
                  ))}
                </div>
              </section>
            )}

            {result.total > 0 && (
              <section data-testid="dict-words-section">
                <h2 className="mb-2 flex items-baseline gap-2 font-heading text-lg text-ink">
                  {L['dict.wordsTitle']}
                  <span className="font-sans text-sm font-bold text-ink/40" data-testid="dict-count">
                    {fill(L['dict.results'], { n: nf.format(result.total) })}
                  </span>
                </h2>
                <ul className="space-y-3">
                  {result.words.map((w) => (
                    <WordCard
                      key={w.id}
                      w={w}
                      L={L}
                      posLabel={posLabel}
                      index={index}
                      onLookUp={lookUp}
                      voice={voiceReady ? speak : null}
                    />
                  ))}
                </ul>
                {result.total > result.words.length && (
                  <p className="mt-4 text-center text-sm text-ink/50" data-testid="dict-more">
                    {fill(L['dict.resultsMore'], { shown: nf.format(result.words.length), n: nf.format(result.total) })}
                  </p>
                )}
              </section>
            )}
            <WebLinks q={query} lang={lang} L={L} />
          </>
        )}

        <p className="mt-10 text-center text-[11px] leading-relaxed text-ink/40" data-testid="dict-credit">
          {L['dict.credit']}{' '}
          <a href="https://www.edrdg.org/edrdg/licence.html" target="_blank" rel="noopener noreferrer" className="underline hover:text-ink/70">
            EDRDG
          </a>{' '}
          ·{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="underline hover:text-ink/70">
            CC BY-SA 4.0
          </a>
        </p>
      </div>
    </div>
  )
}

export function WordCard({
  w,
  L,
  posLabel,
  index,
  onLookUp,
  voice,
}: {
  w: Word
  L: DictLabels
  posLabel: (g: PosGroup) => string
  index: DictIndex
  onLookUp: (q: string) => void
  voice: ((text: string) => void) | null
}) {
  let lastPos = ''
  return (
    <li className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:p-5" data-testid="dict-word">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {w.reading && (
            <div className="text-sm font-bold text-[#E8590C]" data-testid="dict-reading">
              {w.reading}
            </div>
          )}
          <div className="font-heading text-3xl leading-tight text-ink" lang="ja" data-testid="dict-head">
            {Array.from(w.head).map((c, i) =>
              KANJI_CHAR.test(c) && index.kanji.has(c) ? (
                <button
                  key={i}
                  type="button"
                  onClick={() => onLookUp(c)}
                  title={fill(L['dict.lookUp'], { k: c })}
                  aria-label={fill(L['dict.lookUp'], { k: c })}
                  className="rounded-md decoration-[#F76707]/40 decoration-2 underline-offset-4 hover:bg-[#FFF4E6] hover:underline"
                  data-testid="dict-kanji-link"
                >
                  {c}
                </button>
              ) : (
                <span key={i}>{c}</span>
              ),
            )}
          </div>
        </div>
        {voice && (
          <button
            type="button"
            onClick={() => voice(w.reading || w.head)}
            className="shrink-0 rounded-full bg-[#FFF4E6] px-3 py-2 text-sm font-bold text-[#D9480F] transition hover:bg-[#FFE8CC]"
            aria-label={L['dict.listen']}
            data-testid="dict-listen"
          >
            🔊 <span className="hidden sm:inline">{L['dict.listen']}</span>
          </button>
        )}
      </div>

      <ol className="mt-3 space-y-2">
        {w.senses.map((s, i) => {
          const groups = posGroups(s.pos)
          const key = groups.join(',')
          const showPos = groups.length > 0 && key !== lastPos
          if (groups.length) lastPos = key
          return (
            <li key={i}>
              {showPos && (
                <div className="mb-1 flex flex-wrap gap-1">
                  {groups.map((g) => (
                    <span key={g} className="rounded-full bg-sky/15 px-2 py-0.5 text-[11px] font-bold text-[#1971C2]" data-testid="dict-pos">
                      {posLabel(g)}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-[15px] leading-snug text-ink/85">
                <span className="mr-1.5 font-bold text-ink/35">{i + 1}.</span>
                {s.gloss.join('; ')}
              </p>
            </li>
          )
        })}
      </ol>

      {w.also.length > 0 && (
        <p className="mt-3 text-xs text-ink/45">
          {L['dict.also']}{' '}
          <span lang="ja" className="text-ink/60">
            {w.also.join('、')}
          </span>
        </p>
      )}
    </li>
  )
}

export function KanjiCard({ k, L, onLookUp }: { k: Kanji; L: DictLabels; onLookUp: (q: string) => void }) {
  return (
    <div className="flex gap-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5" data-testid="dict-kanji">
      <button
        type="button"
        onClick={() => onLookUp(k.char)}
        className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFF4E6] to-[#FFE8CC] font-heading text-5xl text-ink ring-1 ring-[#F76707]/15"
        lang="ja"
        aria-label={fill(L['dict.lookUp'], { k: k.char })}
      >
        {k.char}
      </button>
      <div className="min-w-0 text-sm">
        <p className="font-bold leading-snug text-ink">{k.meanings.join(', ')}</p>
        {k.on.length > 0 && (
          <p className="mt-1 text-ink/70" lang="ja">
            <span className="mr-1 rounded bg-grape/10 px-1.5 text-[11px] font-bold text-grape">{L['dict.on']}</span>
            {k.on.join('、')}
          </p>
        )}
        {k.kun.length > 0 && (
          <p className="mt-1 text-ink/70" lang="ja">
            <span className="mr-1 rounded bg-mint/15 px-1.5 text-[11px] font-bold text-[#0CA678]">{L['dict.kun']}</span>
            {k.kun.map((r, i) => {
              const [stem, ...rest] = r.split('.')
              return (
                <span key={i}>
                  {i > 0 && '、'}
                  {stem}
                  {rest.length > 0 && <span className="text-ink/40">{rest.join('')}</span>}
                </span>
              )
            })}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
          {k.jlpt && <span className="rounded-full bg-[#F76707] px-2 py-0.5 text-white">{fill(L['dict.jlpt'], { n: k.jlpt })}</span>}
          {k.strokes > 0 && <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/60">{fill(L['dict.strokes'], { n: k.strokes })}</span>}
          {k.grade > 0 && k.grade <= 6 && <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/60">{fill(L['dict.grade'], { n: k.grade })}</span>}
        </div>
      </div>
    </div>
  )
}

/**
 * "Search the internet" for rare or new words the built-in dictionary does not
 * have. Opens well-known sites in a new tab; nothing is sent until tapped.
 */
export function webSearchLinks(q: string, lang: Lang) {
  const e = encodeURIComponent(q)
  const tl = lang === 'ne' ? 'ne' : lang === 'ja' ? 'ja' : 'en'
  return [
    { id: 'jisho', icon: '📘', name: 'Jisho.org', href: `https://jisho.org/search/${e}` },
    { id: 'translate', icon: '🌐', name: 'Google Translate', href: `https://translate.google.com/?sl=auto&tl=${tl}&text=${e}&op=translate` },
    { id: 'google', icon: '🔎', name: 'Google', href: `https://www.google.com/search?q=${encodeURIComponent(`${q} 意味`)}` },
  ]
}

export function WebLinks({ q, lang, L, big = false }: { q: string; lang: Lang; L: DictLabels; big?: boolean }) {
  if (!q) return null
  const links = webSearchLinks(q, lang)
  return (
    <div className={big ? 'mt-5 w-full max-w-md' : 'mt-6 text-center'} data-testid={big ? 'dict-web' : 'dict-web-more'}>
      <p className={big ? 'text-sm font-bold text-ink/70' : 'text-xs font-bold text-ink/45'}>{big ? L['dict.webTitle'] : L['dict.webMore']}</p>
      <div className={`mt-2 flex flex-wrap justify-center gap-2 ${big ? '' : 'text-xs'}`}>
        {links.map((l) => (
          <a
            key={l.id}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className={
              big
                ? 'flex items-center gap-1.5 rounded-full bg-[#FFF4E6] px-4 py-2 text-sm font-bold text-[#D9480F] ring-1 ring-[#F76707]/20 transition hover:bg-[#FFE8CC]'
                : 'flex items-center gap-1 rounded-full bg-white px-3 py-1.5 font-bold text-ink/60 ring-1 ring-black/10 transition hover:text-[#D9480F]'
            }
            data-testid={`dict-web-${l.id}`}
          >
            <span aria-hidden>{l.icon}</span>
            {l.name} <span aria-hidden className="text-ink/30">↗</span>
          </a>
        ))}
      </div>
    </div>
  )
}
