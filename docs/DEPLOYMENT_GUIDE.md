# Deployment Guide

How Gakuzen goes live, and the one-time setup steps. Written for a
non-programmer: follow the steps in order.

## How it fits together

- **GitHub** holds the code. Every change is made on a branch and merged
  into `main` with a pull request.
- **Vercel** builds and hosts the website. Every push to `main` deploys to
  production (https://gakuzen.vercel.app) automatically. Pull requests get
  their own preview links.
- **Supabase** holds the database and the user accounts. The database
  structure lives in `supabase/migrations/` and is installed by pasting
  those files into the Supabase SQL Editor (Vercel does **not** do this).

## One-time setup (do these once, in order)

### 1. Install the database (Supabase → SQL Editor)

1. Open your project at https://supabase.com/dashboard → **SQL Editor** →
   **New query**.
2. Open `supabase/migrations/0001_initial_schema.sql` on GitHub, click
   **Raw**, copy everything, paste it into the SQL Editor, press **Run**.
   You should see "Success. No rows returned".
3. Do the same with `supabase/migrations/0002_question_bank.sql` (the 500
   starter questions).
4. Do the same with `supabase/migrations/0003_explicit_grants.sql` (lets
   the website read the tables; safe to run again).
5. Then `0004_japanese_language.sql` (allows Japanese as a language),
   `0005_teachers.sql` (teachers and classes), `0006_events.sql`
   (Events & Announcements, teacher messages and the `event-images`
   storage bucket for pictures), `0007_countdown_country_referrals.sql`
   (JLPT exam dates, countries, referrals, Live Activity for staff only)
   `0008_profile_activity.sql` (study streak and calendar on My Page)
   `0009_profile_extras.sql` (JLPT goal, "about me" and the
   accuracy numbers for badges and progress rings on My Page) and
   `0010_grammar.sql` (the Grammar test type and its own time per question)
   `0011_more_question_formats.sql` (kanji "which kanji?" questions;
   vocabulary sentence questions use the sentence time) and
   `0012_popups_roles_bonus.sql` (popup announcements, the roles list used by
   View As, daily bonus pop-up once a day) and
   `0013_flashcards.sql` (vocabulary and kanji flashcards, made from the
   questions), `0014_badge_awards.sql` (the "You won a badge!" pop-up) and
   `0015_staff_dashboards.sql` (dashboards for admins and teachers, with
   Dashboard settings) and `0016_dashboard_online_people.sql` (Online now
   and the People list) and `0017_levels_twice_as_hard.sql` (every level
   needs double the credits; nobody's level goes down) and
   `0018_my_badges.sql` (newest badges first on the Home card) and
   `0019_friends.sql` (friends: search, requests, friends list) and
   `0020_meeting_rooms.sql` (admin-only meeting room chats) and
   `0021_meeting_members.sql` (the members list inside a room) and
   `0022_kanji_fishing.sql` (the Kanji Fishing game) and
   `0023_fishing_rules.sql` (Kanji Fishing: credits, weight, storage, access) and
   `0024_fishing_auto_approve_fix.sql` (fixes the Auto-approve button) and
   `0025_fishing_passes.sql` (Kanji Fishing passes below level 5) and
   `0026_notifications.sql` (the 🔔 notifications) and
   `0027_contact_messages.sql` (Contact page messages, Admin → Messages) and
   `0028_welcome_every_3_hours.sql` ("Welcome to Gakuzen" at most every 3 hours) and
   `0029_welcome_settings.sql` (Admin → Welcome Animation: on/off, length, how often) and
   `0030_aquarium.sql` (My Aquarium + Admin → Aquarium) and
   `0031_more_badges.sql` (the new My Page badges: fishing, aquarium, friends, flashcards) and
   `0032_fishing_battle.sql` (Kanji Fishing battle with a friend + Admin farming list) and
   `0033_fishing_game_over_results.sql` (2 wrong fish = game over + Admin → Kanji Fishing → Match results) and
   `0034_event_species.sql` (special event species, Species Library, collection book) and
   `0035_aquarium_species.sql` (event creatures in the aquarium) and
   `0036_fishing_open_days.sql` (Kanji Fishing only on open days for students).
   After 0010 / 0011, load the questions with Admin → Questions →
   "Update from built-in list".

Run 0001 and 0002 **once** (0003 can be re-run safely). If 0001 says something "already exists", it was
already installed — don't run it again.

Accounts that registered before this step get a profile and username
automatically when 0001 runs.

### 2. Make yourself an administrator

In the SQL Editor, run (replace the username with yours — find it on your
dashboard after logging in):

```sql
update public.profiles set role = 'admin' where username = 'aryan_poudel';
```

Log out and back in. An **Admin** link appears in the header. Admin rights
can only be given this way (from the SQL Editor), never from the website.

### 3. Supabase login settings (Authentication → URL Configuration)

- **Site URL:** `https://gakuzen.vercel.app`
- **Redirect URLs:** `https://gakuzen.vercel.app/**`
  (add `http://localhost:3000/**` if you run the site on your computer)

This makes sign-up confirmation and password-reset emails link back to the
site. Both go through `/auth/callback`.

### 3b. Sending emails (own sender + 100 per hour)

Supabase's built-in sender allows only **2 emails per hour** and only
delivers to members of your Supabase team, so students may not get their
confirmation / password-reset emails. Connect your own sender (owner's
plan, Dec 2026: a Gmail account made for Gakuzen):

1. Gmail account for Gakuzen → myaccount.google.com → Security → turn on
   **2-Step Verification** → myaccount.google.com/apppasswords → name
   "Supabase" → Create → copy the 16-letter app password (never share it).
2. Supabase → **Authentication → Emails → SMTP Settings** → Enable custom
   SMTP: sender email and username = the Gmail address, sender name
   `Gakuzen`, host `smtp.gmail.com`, port `465`, password = the app password
   → Save.
3. **Authentication → Rate Limits** → emails per hour → **100** → Save (it
   starts at 30 once custom SMTP is on).
4. Test with "Forgot password" for an address outside your Supabase team.

Gmail allows about 500 emails a day. With your own domain later, a mail
service such as Resend or Brevo (sender `no-reply@your-domain`) lands in
spam less often.

### 4. Vercel environment variables (Project → Settings → Environment Variables)

| Name | Value | Where to find it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-id>.supabase.co` | Supabase → Connect, or Project Settings → Data API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the **publishable** key (`sb_publishable_…`) or legacy `anon` key | Supabase → Project Settings → API Keys |

Never put the **secret** / `service_role` key in Vercel or in the code. The
site doesn't need it.

After changing a variable, redeploy the **newest** deployment (Deployments →
top row → ⋯ → Redeploy). `NEXT_PUBLIC_` values are built into the site.

### 5. Question source (Google Sheet)

See [ADMIN_GUIDE.md](ADMIN_GUIDE.md#questions). In short: import
`content/questions.csv` into a Google Sheet, share it as "Anyone with the
link can view", and paste the link in **Admin → Questions**.

## Releasing a change

1. Changes are made on a branch and opened as a pull request.
2. Vercel builds a preview — check it.
3. If the pull request adds a new file in `supabase/migrations/`, run that
   file in the Supabase SQL Editor **before or right after** merging (the
   pull request description will say so).
4. Merge. Vercel deploys `main` to production automatically.

To undo a bad release: Vercel → Deployments → pick the last good one →
**Instant Rollback** (this does not undo database changes).

## Backups and recovery

GitHub keeps the **code** safe, but not the **data** (accounts, quiz
history, credits, notebooks, settings). Data lives only in Supabase.

Options (check what your plan includes under Supabase → Database → Backups):

- **Supabase Pro plan:** automatic daily backups (kept for 7 days), with
  optional point-in-time recovery as an add-on. Restore from the same page.
- **Any plan:** a manual export with the Supabase CLI:
  `supabase db dump --data-only -f backup.sql` (plus a schema dump), stored
  somewhere safe (e.g. a private cloud drive).

**Recommended (needs your decision):** Pro plan daily backups once real
students use the site, plus a monthly manual export kept for 12 months.
The schedule and retention period are still open — see
PROJECT_DECISIONS.md.

**Restoring safely:** restore into a *new* Supabase project first, check it,
then point Vercel's environment variables at it. Never restore over the live
database without a fresh backup of its current state.

## Running the tests (for developers)

- Database tests (needs a local PostgreSQL 15+):
  `PGHOST=… PGPORT=… PGUSER=postgres supabase/tests/run_tests.sh`
- Type check and build: `npx tsc --noEmit` and `npm run build`.
- Rebuild the question seed after editing `content/questions.csv`:
  `node scripts/build-question-seed.mjs`.
