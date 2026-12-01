// Shapes of the data returned by the Supabase tables and functions in
// supabase/migrations/0001_initial_schema.sql.

export type JlptLevel = 'N1' | 'N2' | 'N3' | 'N4' | 'N5'
export type QuizScope = JlptLevel | 'ALL'
export type QuizCategory = 'kanji' | 'vocabulary' | 'grammar' | 'mixed'
/** reading = choose the hiragana; writing = choose the kanji; meaning = choose the English;
 *  blank = fill in the （　） in a sentence (grammar, vocabulary). */
export type QuestionType = 'reading' | 'writing' | 'meaning' | 'blank'
export type Outcome = 'correct' | 'wrong' | 'skipped' | 'timeout'

export const JLPT_LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1']
export const QUIZ_SCOPES: QuizScope[] = ['N5', 'N4', 'N3', 'N2', 'N1', 'ALL']

export interface Profile {
  id: string
  username: string
  /** student / teacher / admin, or a role added later in public.roles (migration 0012). */
  role: 'student' | 'teacher' | 'admin' | (string & {})
  status: 'active' | 'suspended'
  preferred_language: 'en' | 'ja' | 'ne'
  show_in_community: boolean
}

export interface Growth {
  level: number
  name: string
  current_min?: number
  next_level: number | null
  next_name: string | null
  next_min?: number | null
  max_level: number
  lifetime_credits?: number
}

export interface PublicQuestion {
  position: number
  question_id: string
  level: JlptLevel | null
  category: 'kanji' | 'vocabulary' | 'grammar'
  question_type: QuestionType
  prompt: string
  options: string[]
  /** This question's time limit (grammar has its own). Missing for quizzes started before migration 0010. */
  seconds?: number | null
  /** Furigana (N5 vocabulary), added by the server action. */
  ruby?: import('./furigana').QuestionRuby
}

export interface QuizResult {
  position: number
  outcome: Outcome
  selected_index: number | null
  correct_index: number
  explanation_en: string | null
  explanation_ne: string | null
  credit_change: number
  finished: boolean
  duplicate?: boolean
  /** Furigana for the explanation's example sentence (N5 vocabulary), added by the server action. */
  explanation_ruby?: import('./furigana').RubySegs | null
}

export interface QuizSessionInfo {
  id: string
  mode: 'standard' | 'notebook'
  scope: QuizScope
  category: QuizCategory
  question_count: number
  seconds_per_question: number
  status: 'in_progress' | 'completed' | 'abandoned'
}

export interface QuizCurrent {
  session: QuizSessionInfo
  question?: PublicQuestion
  remaining_ms?: number
  result?: QuizResult
  finished: boolean
}

export interface QuizSessionRow {
  id: string
  user_id: string
  section: string
  mode: 'standard' | 'notebook'
  scope: QuizScope
  category: QuizCategory
  question_count: number
  seconds_per_question: number
  status: 'in_progress' | 'completed' | 'abandoned'
  correct_count: number
  wrong_count: number
  skipped_count: number
  timeout_count: number
  credits_change: number
  started_at: string
  completed_at: string | null
}

export interface QuizAnswerRow {
  session_id: string
  position: number
  question_id: string
  level: JlptLevel | null
  category: string
  question_type: QuestionType
  prompt: string
  options: string[]
  correct_index: number
  explanation_en: string | null
  explanation_ne: string | null
  outcome: Outcome | null
  selected_index: number | null
  credit_change: number
}

export interface NotebookEntry {
  id: string
  question_id: string
  level: JlptLevel | null
  category: string
  question_type: QuestionType
  prompt: string
  correct_answer: string
  explanation_en: string | null
  explanation_ne: string | null
  reason: 'missed' | 'saved'
  created_at: string
}
