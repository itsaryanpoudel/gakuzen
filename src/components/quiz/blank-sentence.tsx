import { Fragment } from 'react'

// The gap in a grammar sentence: （　） (full- or half-width brackets with spaces).
const GAP = /（\s*）|\(\s*\)/

/**
 * A grammar ("fill in the blank") sentence with its （　） drawn as a gap.
 * With `fill`, the gap shows that word instead (the correct answer, after
 * answering or in a review).
 */
export function BlankSentence({ text, fill }: { text: string; fill?: string | null }) {
  const parts = text.split(GAP)
  if (parts.length < 2) return <>{text}</>
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 &&
            (fill ? (
              <span
                className="mx-0.5 rounded-md bg-correct/15 px-1 text-correct underline decoration-2 underline-offset-4"
                data-testid="blank-filled"
              >
                {fill}
              </span>
            ) : (
              <>
                <span
                  className="mx-1 inline-block w-[2.5em] border-b-[3px] border-indigo/60 align-baseline"
                  aria-hidden
                  data-testid="blank-gap"
                >
                  &nbsp;
                </span>
                <span className="sr-only">（　）</span>
              </>
            ))}
        </Fragment>
      ))}
    </>
  )
}
