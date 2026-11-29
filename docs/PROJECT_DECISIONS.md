# Gakuzen — Project Decisions

This file exists so decisions aren't re-made, or silently guessed at,
every time work resumes — including in a brand-new Claude conversation
that hasn't seen the earlier discussion.

## Confirmed

- Stack: Next.js + TypeScript + Tailwind, Supabase (Postgres/Auth/RLS),
  Vercel, GitHub.
- JLPT levels: N1–N5 plus "All Levels"; All Levels draws across levels, a
  specific level never mixes other levels.
- Initial JLPT categories: Vocabulary and Kanji only (no grammar yet).
- Kanji question format: show the word, choose the correct reading from
  multiple-choice options.
- Quiz defaults: 10 questions, 15 seconds per question — both
  admin-configurable, separately per level (N1–N5) and for All Levels.
- No repeated questions within a quiz; question order and answer-option
  order are both randomized.
- Answer locks immediately on selection (no changing it), timer stops,
  correct answer shown in green, a wrong selection shown in red, with an
  explanation where available.
- Timeout shows "Sorry, time is up." and reveals the correct answer —
  recorded separately from a skip or a wrong answer.
- Skip applies a penalty that is lighter than a wrong answer's penalty.
- Registration fields: first name, last name, email, password, confirm
  password — no manual username.
- Username: lowercase `first_last`; if taken, append the smallest
  available number with no separator (`aryan_poudel`, `aryan_poudel1`,
  ...).
- Login accepts email or username (username login needs the database —
  see Open Decisions).
- Study Notebook stores both missed questions and questions a student
  chooses to save when correct — not mistakes only. It survives question
  database updates via a stable question ID.
- Public profile shows: username, growth level, join date/duration, quiz
  totals, average/highest score, score distribution, a progress-over-time
  graph, achievements, and per-section progress.
- Never shown publicly: email, password, date of birth, first/last name,
  credit balance or credit transactions.
- Credits: two separate pools — a spendable balance and lifetime growth
  credits. Spending (or an admin deducting) the spendable balance never
  reduces lifetime growth credits.
- Daily login bonus: +5 credits, once per calendar day, Asia/Tokyo
  timezone, no streak multipliers.
- Growth levels: 30 levels, top level named "Master", calculated from
  lifetime credits only (never decreases). Admin can edit the max level,
  names, and thresholds, with a preview before saving.
- Admin Question Management only needs to support bulk-updating from one
  external source (format TBD — see Open Decisions), with a diff/preview/
  confirm workflow using stable question IDs. No individual question
  editor, search tool, or per-question deletion UI unless requested.
- Language: English default, Nepali is a toggle for interface text only.
  Japanese question content is never auto-translated; a missing
  translation shows the original rather than a fabrication.

## Provisional — chosen during the overnight build (Nov 2026), please review

These were needed to make the platform work end-to-end. Each is easy to
change; none is hard-coded beyond where noted.

- **Vocabulary question format:** show the Japanese word, choose the
  English meaning (`question_type = meaning`). Kanji uses `reading`. More
  formats can be added as new `question_type` values.
- **Starter question bank:** 500 questions (50 kanji + 50 vocabulary per
  level, N5–N1) in `content/questions.csv`, written by the developer (AI).
  They have been checked for duplicate/ambiguous options but **must be
  reviewed by a qualified Japanese teacher** before presenting to schools.
  `explanation_ne` is empty on purpose (no invented translations).
- **Question source:** Google **Sheets** (one sheet, columns in
  ADMIN_GUIDE.md), stable IDs like `N5-K-001`. Read via the sheet's share
  link or "Publish to web" CSV link.
- **Credit values (placeholders, shown with a warning in the admin panel):**
  correct / wrong / skip — N5 +2/−2/−1, N4 +3/−2/−1, N3 +4/−3/−1,
  N2 +5/−3/−2, N1 +6/−4/−2. Daily login +5 (confirmed).
- **Time-out penalty:** same as the skip penalty.
- **Growth levels (placeholders):** "Level 1" … "Level 29", "Master" at 30.
  Thresholds: 10·(n−1)² + 40·(n−1) lifetime credits (Level 2 = 50,
  Level 10 = 1,170, Master = 9,570).
- **Daily login bonus** is given when the student opens the dashboard on a
  new Japan calendar day (this also counts them as "active" that day).
- **Activity feed / leaderboard privacy:** students are **shown by default**
  and can opt out in Settings. Only username, quiz type/level and score
  are shown. (Open: confirm the default.)
- **Leaderboard tie-breaks:** more quizzes first, then whoever reached the
  score earlier. "Highest average" has no minimum number of quizzes.
- **All Levels quizzes** count in the "All Quizzes" leaderboard only (not
  in N1–N5 filters).
- **Spendable balance can go below zero** after penalties (nothing is
  spent with credits yet).
- **Admin "add credits"** counts toward lifetime growth by default (a
  checkbox can turn this off per entry). Admin deductions never lower growth.
- **Achievements (placeholders):** First Step, Steady Learner (10 quizzes),
  Dedicated (50), Perfect Score, Explorer (all five levels), Growing Strong
  (level 10). Calculated from results, defined in `src/lib/achievements.ts`.
- **Study Notebook practice quizzes** give no credits and don't appear in
  activity/leaderboard/profile stats.
- **Permanent deletion** removes login, profile, quiz history, notebook and
  credit records; the admin log keeps a record. Admins can't be deleted
  from the site.
- **Admin roles:** one role ("admin" can do everything). Granted only via
  the Supabase SQL Editor.
- **Nepali interface text** was drafted by the developer — needs review by
  a native speaker (`src/lib/i18n.ts`).
- **Profiles are visible to logged-in students only** (not to the public
  internet).
- **Branding:** the site keeps the existing name **Gakuzen (学善)** from
  Phase 1. The master prompt mentions "Manabimori (まなびの森)"; renaming is a
  one-line change in `src/lib/constants.ts` + `src/components/logo.tsx` —
  please confirm which name to use.

## Open — do not guess, ask before building

- Confirm or replace every provisional item above.
- Backup schedule and retention period for Supabase data (recommendation
  in DEPLOYMENT_GUIDE.md).
- Driving Test and Daily-Life Quiz: detailed question formats.
- Final About Us and Contact content.
- Grammar category (planned, not started).

## Not yet built (by design)

- Driving Test and Daily-Life sections (shown as "Coming soon").
- Spending credits (nothing to spend them on yet).
- Grammar questions.
