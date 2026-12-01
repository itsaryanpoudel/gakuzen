import { format, getDictionary, type Lang } from '@/lib/i18n'
import { signed } from '@/lib/labels'
import type { QuizAnswerRow } from '@/lib/types'
import { BlankSentence } from './blank-sentence'
import { RubyExplanation, RubyText } from '@/components/ruby-text'
import { furiganaForQuestion } from '@/lib/furigana/server'

/** One answered question in a results / history review. */
export function AnswerReview({ answer, lang, showCredits = true }: { answer: QuizAnswerRow; lang: Lang; showCredits?: boolean }) {
  const dict = getDictionary(lang)
  const outcomeText = {
    correct: dict['quiz.correct'],
    wrong: dict['quiz.wrong'],
    skipped: dict['quiz.skipped'],
    timeout: dict['quiz.timeout'],
  }[answer.outcome ?? 'skipped']
  const explanation = lang === 'ne' ? answer.explanation_ne || answer.explanation_en : answer.explanation_en
  // N5 vocabulary: furigana (server side — this review is only shown on server pages).
  const ruby = furiganaForQuestion(answer)

  return (
    <li id={`q-${answer.position}`} className="scroll-mt-24 rounded-2xl bg-white shadow-sm ring-1 ring-sand p-4">
      <div className="flex items-start justify-between gap-3">
        <p lang="ja" className={`font-heading text-ink ${answer.question_type === 'blank' ? 'text-lg leading-relaxed' : 'text-2xl'}`}>
          <span className="mr-2 align-middle text-xs text-ink/40">{answer.position}.</span>
          {answer.question_type === 'blank' ? (
            <BlankSentence
              text={answer.prompt}
              fill={answer.options[answer.correct_index]}
              segs={ruby?.prompt}
              fillSegs={ruby?.options[answer.correct_index]}
            />
          ) : (
            <RubyText text={answer.prompt} segs={ruby?.prompt} />
          )}
        </p>
        <span
          className={`shrink-0 text-xs font-medium ${answer.outcome === 'correct' ? 'text-correct' : 'text-incorrect'}`}
        >
          {outcomeText}
          {showCredits && answer.credit_change !== 0 && (
            <span className="ml-2 text-ink/50">{signed(answer.credit_change)}</span>
          )}
        </span>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {answer.options.map((option, i) => {
          const isCorrect = i === answer.correct_index
          const isWrongPick = answer.outcome === 'wrong' && i === answer.selected_index
          return (
            <li
              key={i}
              className={`rounded-lg border px-3 py-1 text-sm ${
                isCorrect
                  ? 'border-correct bg-correct/10 text-correct'
                  : isWrongPick
                    ? 'border-incorrect bg-incorrect/10 text-incorrect'
                    : 'border-sand/60 text-ink/50'
              }`}
            >
              <RubyText text={option} segs={ruby?.options[i]} />
              {isWrongPick && <span className="sr-only"> ({format(dict['history.yourAnswer'])})</span>}
            </li>
          )
        })}
      </ul>
      {explanation && (
        <p className="mt-3 whitespace-pre-line text-sm text-ink/60">
          {ruby ? <RubyExplanation text={explanation} first={ruby.explanation} /> : explanation}
        </p>
      )}
    </li>
  )
}
