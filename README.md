# Gakuzen (学善)

A learning platform for people studying Japanese and living in Japan — JLPT
preparation first, with a Japanese driving-test section and a daily-life-in-
Japan quiz planned for later.

## Current status: Phase 1 — Foundation

This is the first slice of the project: branding, shared layout, the public
pages, the registration/login screens, and a dashboard shell. It is **not**
a working product yet.

### What works

- The site renders, is responsive, and uses one consistent look across
  every page.
- Registration and login call real Supabase Auth methods — once a
  Supabase project is connected (see below), creating an account and
  signing in with an email address will work.
- `/dashboard` is protected by middleware: visiting it while logged out
  redirects to `/login`.

### What does not work yet (on purpose — later phases)

- **Logging in with a username** — only email works for now. Resolving a
  username to its email needs the `profiles` table and a safe lookup
  function, neither of which exist yet.
- **Final username assignment** — the generation logic lives in
  `src/lib/username.ts` and is unit-testable on its own, but nothing writes
  a username to a database yet, because there is no database schema yet
  (that's Phase 3).
- **Forgot password**, the JLPT quiz itself, the Study Notebook, public
  profiles, the leaderboard, credits, growth levels, and the admin panel.
  These are later phases — see `docs/PROJECT_OVERVIEW.md`.

## Getting started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a free Supabase project, then copy `.env.example` to
   `.env.local` and fill in the three values from your project's API
   settings page.
3. Run the dev server:
   ```bash
   npm run dev
   ```
4. Open http://localhost:3000.

Until step 2 is done, every page shows a banner saying Supabase isn't
connected — that's expected, not a bug.

## Project structure

- `src/app/` — pages (Next.js App Router).
- `src/components/` — shared UI (header, footer, logo, status banner).
- `src/lib/` — Supabase client/server helpers, the username algorithm,
  and site-wide constants (including the three learning sections and
  their "available" / "coming soon" status).
- `src/middleware.ts` — keeps the auth session fresh and protects
  `/dashboard` from logged-out visitors.
- `docs/PROJECT_OVERVIEW.md` — what Gakuzen is and how it's organized.
- `docs/PROJECT_DECISIONS.md` — what's confirmed, and what's deliberately
  still open so nobody guesses at it later.

## Continuing this project

This is meant to be built in small, explained steps over a long period.
From here on, it's best continued inside Claude Code, where changes can
actually be committed to git, dependencies installed, and Supabase/Vercel
connected directly — this environment could only generate the source
files, not run or test them.

Read `docs/PROJECT_DECISIONS.md` before starting Phase 2 (the JLPT quiz
engine) — several details there (vocabulary question format, credit
values, growth-level thresholds, the question source) are intentionally
left open and should be confirmed, not guessed.
