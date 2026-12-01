# Gakuzen (学善)

A learning platform for people studying Japanese and living in Japan —
JLPT preparation first, with a Japanese driving-test section and a
daily-life-in-Japan quiz planned for later.

Live site: https://gakuzen.vercel.app

## Current status

Phases 1–6 are built (see `docs/PROJECT_OVERVIEW.md`). Several values are
**provisional** until confirmed — see `docs/PROJECT_DECISIONS.md`.

### What works

- **Accounts:** free registration (automatic usernames like
  `aryan_poudel`, `aryan_poudel1`), email confirmation, login with email
  **or** username, forgot / reset password, suspended accounts blocked.
- **JLPT quizzes:** N5–N1 and All Levels; Kanji, Vocabulary or both;
  random questions with shuffled options; countdown timer and timer bar;
  progress bar; answer locks instantly with green/red feedback and
  explanation; Skip; "Sorry, time is up."; results and full review.
  Everything is checked on the server — the browser never gets the answer
  early, and reloading doesn't reset the timer.
- **500 starter questions** (100 per level) in `content/questions.csv`.
- **Student dashboard:** growth level and progress, private credit
  balance, recent results, daily login bonus (+5, once per Japan day).
- **Study Notebook:** missed questions saved automatically, correct ones
  saved on request, flash-card review and a notebook practice quiz.
- **Public profiles:** level, totals, average/highest score, score
  distribution, progress graph, achievements, per-section progress. No
  private data.
- **Leaderboard & Live Activity** (teachers and admins; leaderboard first):
  filters (All, N1–N5, Driving, Daily-Life), rankings (highest score, most
  quizzes, highest average), opt-out in Settings.
- **English / Nepali** interface toggle.
- **Admin panel** (`/admin`): reports, students (details, quiz history,
  suspend, delete), credits (add/deduct/correct/delete), quiz settings,
  credit settings, growth levels with preview, Google Sheet question
  import with preview, admin activity log.

### Not built yet (on purpose)

- Driving Test and Daily-Life Quiz content (shown as "Coming soon").
- Grammar questions; spending credits.

## Setting it up

Follow **`docs/DEPLOYMENT_GUIDE.md`** — in short:

1. Run `supabase/migrations/0001_initial_schema.sql` and then
   `0002_question_bank.sql` in the Supabase SQL Editor.
2. Make yourself admin with one SQL line.
3. Set the Supabase Site URL / Redirect URLs and the two Vercel
   environment variables.

### Running locally

```bash
npm install
```

Create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, then:

```bash
npm run dev
```

## Project structure

- `src/app/` — pages (Next.js App Router). `admin/` is the admin panel,
  `quiz/` the quiz engine screen, `jlpt/` the level picker.
- `src/components/` — shared UI (header, quiz runner, charts, admin forms).
- `src/lib/` — Supabase helpers, login checks (`auth.ts`), translations
  (`i18n.ts`), Google Sheet reader (`questions/sheet.ts`), achievements.
- `supabase/migrations/` — the database (run in order in Supabase).
- `supabase/tests/` — automated database tests.
- `content/questions.csv` — the starter question bank (import into Google
  Sheets); `scripts/build-question-seed.mjs` turns it into
  `0002_question_bank.sql`.
- `docs/` — overview, decisions, database, admin guide, deployment,
  changelog.

## Continuing this project

Start with **`PROJECT_CONTEXT.md`** (full handoff: architecture, database,
features, open issues, next tasks, how to work), then
`docs/PROJECT_DECISIONS.md`.
