# Instructions for Claude Code

Before doing anything in this repository, read `PROJECT_CONTEXT.md` (full
project handoff) and `docs/PROJECT_DECISIONS.md` (confirmed vs open
decisions). Follow "Continuing in a fresh Claude Code session" in
PROJECT_CONTEXT.md.

Key rules:
- The owner is not a programmer: explain in plain English; give exact
  click paths for Supabase/Vercel steps.
- Propose and wait for a choice on design/product questions ("talk before
  doing"); ask one open question at a time.
- Work on a branch and open a PR; merge only when the owner says "merge".
- Database changes = a new numbered file in `supabase/migrations/` + tests;
  the owner runs it in the Supabase SQL Editor before merging.
- All interface text goes through `src/lib/i18n` (en/ja/ne).
- Never put Supabase secret/service-role keys in the app.
