import { Fragment } from 'react'
import { segsText, type RubySegs } from '@/lib/furigana'

/** Text with furigana above its kanji (falls back to the plain text). */
export function RubyText({ text, segs }: { text: string; segs?: RubySegs | null }) {
  if (!segs || segsText(segs) !== text.trim()) return <>{text}</>
  return (
    <>
      {segs.map((s, i) =>
        s.length === 2 ? (
          <ruby key={i} data-testid="ruby">
            {s[0]}
            <rt>{s[1]}</rt>
          </ruby>
        ) : (
          <Fragment key={i}>{s[0]}</Fragment>
        ),
      )}
    </>
  )
}

/** An explanation (several lines); its first line — the example sentence — with furigana. */
export function RubyExplanation({ text, first }: { text: string; first?: RubySegs | null }) {
  const [line1, ...rest] = text.split('\n')
  return (
    <>
      <RubyText text={line1} segs={first} />
      {rest.map((l, i) => (
        <Fragment key={i}>
          {'\n'}
          {l}
        </Fragment>
      ))}
    </>
  )
}
