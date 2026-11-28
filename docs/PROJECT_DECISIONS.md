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

## Open — do not guess, ask before building

- Final vocabulary question format.
- Final N1–N5 correct/wrong/skip credit values.
- Final growth-level names and thresholds (beyond level 30 = "Master").
- Question source: Google Docs or Google Sheets, and its exact format
  and stable-ID structure.
- Exact quiz-completion screen layout.
- Backup schedule and retention period for Supabase data.
- Activity-feed and leaderboard privacy defaults (who can see what).
- Leaderboard tie-breaking rules.
- Admin roles/permissions beyond "administrator can do everything."
- How a username is safely resolved to an email for login, without
  exposing emails broadly (likely a Postgres function called over RLS).
- Driving Test and Daily-Life Quiz: detailed question formats.
- Final About Us and Contact content.

## Not yet built (by design — later phases)

- The database schema itself (Phase 3) — nothing in Supabase has been
  created yet, so profile rows, quiz data, credits, and levels don't
  exist in the database.
- The JLPT quiz engine (Phase 2).
- The admin panel (Phase 6).
