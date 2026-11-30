import { Fragment } from 'react'
import { RubyText } from '@/components/ruby-text'
import { segsText, type RubySegs } from '@/lib/furigana'

// The gap in a grammar sentence: （　） (full- or half-width brackets with spaces).
const GAP = /（\s*）|\(\s*\)/

/**
 * A grammar ("fill in the blank") sentence with its （　） drawn as a gap.
 * With `fill`, the gap shows that word instead (the correct answer, after
 * answering or in a review).
 */
export function BlankSentence({
  text,
  fill,
  segs,
  fillSegs,
}: {
  text: string
  fill?: string | null
  /** Furigana for the sentence (N5 vocabulary) and for the filled-in word. */
  segs?: RubySegs | null
  fillSegs?: RubySegs | null
}) {
  // With furigana: split each plain part at the gap, keep kanji with their readings.
  if (segs && segsText(segs) === text.trim()) {
    let gapNo = 0
    return (
      <>
        {segs.map((s, i) =>
          s.length === 2 ? (
            <RubyText key={i} text={s[0]} segs={[s]} />
          ) : (
            <Fragment key={i}>
              {s[0].split(GAP).map((part, j, all) => (
                <Fragment key={j}>
                  {part}
                  {j < all.length - 1 && <Gap key={gapNo++} fill={fill} fillSegs={fillSegs} />}
                </Fragment>
              ))}
            </Fragment>
          ),
        )}
      </>
    )
  }
  const parts = text.split(GAP)
  if (parts.length < 2) return <>{text}</>
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 && <Gap fill={fill} />}
        </Fragment>
      ))}
    </>
  )
}

/** The gap, or the word filled into it. */
function Gap({ fill, fillSegs }: { fill?: string | null; fillSegs?: RubySegs | null }) {
  if (fill) {
    return (
      <span className="mx-0.5 rounded-md bg-correct/15 px-1 text-correct underline decoration-2 underline-offset-4" data-testid="blank-filled">
        <RubyText text={fill} segs={fillSegs} />
      </span>
    )
  }
  return (
    <>
      <span className="mx-1 inline-block w-[2.5em] border-b-[3px] border-indigo/60 align-baseline" aria-hidden data-testid="blank-gap">
        &nbsp;
      </span>
      <span className="sr-only">（　）</span>
    </>
  )
}
