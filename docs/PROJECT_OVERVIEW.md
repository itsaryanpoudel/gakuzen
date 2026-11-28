# Gakuzen — Project Overview

Gakuzen (学善) is a learning platform for people studying Japanese and
living in Japan. It has three sections:

1. **JLPT preparation** — N1 through N5, plus an "All Levels" mode. Built
   first; everything else waits for this to be solid.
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

All JLPT levels are meant to run through one quiz engine (to be built in
Phase 2) that takes a level, a category, and a settings object — rather
than five separate quiz apps. The Driving Test and Daily-Life sections
are expected to reuse the same engine once their question formats are
confirmed.

## Phases

1. Foundation (current) — branding, layout, landing page, auth screens,
   dashboard shell.
2. JLPT core — the quiz engine itself: question selection, randomization,
   timer, feedback, results.
3. Student system — Supabase-backed profiles, quiz history, Study
   Notebook.
4. Gamification — credits, daily login bonus, growth levels.
5. Community — Live Activity feed, Leaderboard.
6. Administration — admin dashboard for questions, students, credits,
   settings, and reports.
7. Finalization — security review, mobile testing, backups,
   documentation, deployment.

See `PROJECT_DECISIONS.md` for what's confirmed vs. still open within
each phase.
