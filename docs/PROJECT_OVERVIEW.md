# Gakuzen — Project Overview

Gakuzen (学善) is a learning platform for people studying Japanese and
living in Japan. It has three sections:

1. **JLPT preparation** — N1 through N5, plus an "All Levels" mode.
   Working: kanji readings and vocabulary meanings.
2. **Japanese Driving Test** — practice questions for the written exam.
   Architecture-only for now.
3. **Daily Life in Japan** — practical knowledge (customs, public
   services, transportation, etc.). Architecture-only for now.

## Stack

- **Next.js** (App Router, TypeScript, Tailwind CSS) — frontend and
  server-side logic in one project.
- **Supabase** — Postgres database, authentication, and row-level
  security.
- **Vercel** — hosting, deployed from GitHub.
- **GitHub** — version history.

## Design language

- Headings use Zen Old Mincho (a Japanese-designed serif); body text uses
  Noto Sans, chosen because it covers Latin, Japanese, and Devanagari
  (Nepali) text consistently in one family.
- Core colors: a deep indigo (`#2D4F6B`) for interactive elements, a
  muted vermillion (`#B43C24`) used sparingly as an accent and for
  "incorrect" quiz feedback, a warm paper background (`#EFF2EF`), and
  sand (`#D8CBAE`) for borders and dividers.

## How the sections share code

All JLPT levels run through one quiz engine (database functions
`start_quiz` / `quiz_current` / `quiz_submit` + `src/components/quiz/quiz-runner.tsx`)
that takes a level, a category, and the admin settings for that level —
rather than five separate quiz apps. The Driving Test and Daily-Life sections
are expected to reuse the same engine once their question formats are
confirmed.

## Phases

1. Foundation — branding, layout, landing page, auth screens. **Done.**
2. JLPT core — quiz engine: random selection, shuffled options, timer,
   skip, time-out, feedback, results. **Done.**
3. Student system — profiles, quiz history, Study Notebook, public
   profiles. **Done.**
4. Gamification — credits, daily login bonus, growth levels, achievements.
   **Done (values are placeholders until confirmed).**
5. Community — Live Activity feed, Leaderboard, privacy opt-out. **Done.**
6. Administration — reports, students, credits, quiz/credit settings,
   growth levels, Google Sheet question import, admin log. **Done.**
7. Finalization — teacher review of questions, Nepali review, security
   review, mobile testing on real devices, backups, custom domain.
   **Next.**

See `PROJECT_DECISIONS.md` for what's confirmed vs. provisional, and
`DATABASE_STRUCTURE.md`, `ADMIN_GUIDE.md`, `DEPLOYMENT_GUIDE.md` for
details.

## Working on this project in a new Claude conversation

1. Read `docs/PROJECT_DECISIONS.md` first (never re-decide what's there
   without asking), then this file and `DATABASE_STRUCTURE.md`.
2. Database changes go in a **new** numbered file in
   `supabase/migrations/`, with tests in `supabase/tests/schema_test.sql`.
3. Interface text goes in `src/lib/i18n.ts` (English + Nepali).
4. Record notable changes in `docs/CHANGELOG.md`.
