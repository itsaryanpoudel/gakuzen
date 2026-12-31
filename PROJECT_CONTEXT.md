# Gakuzen (学善) — Project Context & Handoff

> **Read this first in any new Claude Code session.** It is the single
> source of truth for continuing the project without previous chat
> history. Last updated: 2026-11-29.
>
> Companion docs (more detail on specific areas):
> `docs/PROJECT_DECISIONS.md` (what is confirmed vs provisional — never
> re-decide these without asking), `docs/DATABASE_STRUCTURE.md`,
> `docs/ADMIN_GUIDE.md`, `docs/DEPLOYMENT_GUIDE.md`, `docs/CHANGELOG.md`,
> `docs/PROJECT_OVERVIEW.md`.

---

## 0. The owner and how to work with them

- The owner (GitHub `itsaryanpoudel`) is **not an experienced
  programmer**. Explain in plain, short English. Avoid jargon; when a step
  needs them (Supabase SQL Editor, Vercel settings), give exact click paths.
- They work mostly from an **iPad / phone** (Safari). They can't run
  terminal commands. They can paste SQL into Supabase and click around
  Vercel/GitHub.
- They often say **"talk before doing anything"** for design/product
  questions → propose options (with screenshots/mockups when visual) and
  wait for a choice. For clear bug fixes, just do them.
- They decide merges: open a PR, report, and **merge only when they say
  "merge"**. Never push to `main` directly.
- Ask **one important question at a time** for open product decisions.
- The original long "master prompt" used the name *Manabimori* — **that
  name is dropped; the product is Gakuzen** (confirmed).
- Long-term goal: sell to **Japanese language schools (日本語学校)**;
  users are young international students in Japan (often Nepali), plus
  Japanese teachers.

---

## 1. Architecture & technology stack

| Layer | Technology | Notes |
| --- | --- | --- |
| Framework | **Next.js 14.2 (App Router)**, React 18, TypeScript (strict) | Server Components + Server Actions; almost every page is dynamic |
| Styling | **Tailwind CSS 3.4** | Colors/fonts in `tailwind.config.ts`; `.input` class in `globals.css` |
| Fonts | Zen Old Mincho (headings), Noto Sans (body) via `next/font/google` | |
| Backend | **Supabase**: Postgres + Auth + Row Level Security | All business logic lives in SQL functions (RPC) |
| Supabase client | `@supabase/ssr` 0.5 + `@supabase/supabase-js` 2.x (2.119 installed) | `src/lib/supabase/{server,client}.ts` |
| Hosting | **Vercel** (Hobby), project `gakuzen` (team "chautarix") | Production: https://gakuzen.vercel.app — auto-deploys `main` |
| Source | GitHub `itsaryanpoudel/gakuzen` | Working branch: `claude/vigilant-cori-yu3o5h` |
| Question source | One **Google Sheet** (CSV export) | Imported via Admin → Questions |

### Request flow
1. `src/middleware.ts` runs on every non-static request: refreshes the
   Supabase session cookie and verifies it with `auth.getClaims()`;
   redirects logged-out users away from protected paths (`/dashboard`,
   `/jlpt`, `/quiz`, `/history`, `/notebook`, `/u`, `/community`,
   `/settings`, `/rules`, `/teacher`, `/admin`). Skips the auth call for
   link **prefetch** requests (speed).
2. Pages call `requireStudent()` / `requireTeacher()` / `requireAdmin()`
   from `src/lib/auth.ts`. `getSessionUser()` is wrapped in React
   `cache()` (one check per request shared by header + page) and uses
   `getClaims()` (local JWT verification when the project uses Supabase
   signing keys; falls back to a network `getUser()` with a legacy secret).
3. Pages read data with the **user's own JWT**, so **RLS applies**.
   All writes go through SQL functions (`supabase.rpc(...)`) that check
   `auth.uid()`, role and status. No service-role key is used anywhere.

### Security model (essential)
- RLS is on for every table. Students read only their own rows; teachers
  read (never write) rows of students in their classes; admins read all.
- Students never write tables directly (exception: deleting their own
  notebook entries). Quiz answers are checked **in the database**; the
  correct answer is never sent to the browser before answering.
- Credit balances are always `SUM()` of `credit_transactions` (no stored
  balance to drift). Idempotency keys prevent double rewards.
- Questions are never hard-deleted (deactivated), so history/notebooks
  stay valid.
- Admin role can only be granted via the Supabase SQL Editor.

---

## 2. Folder & file structure

```
PROJECT_CONTEXT.md        ← this file
README.md                 Overview + setup summary
content/questions.csv     1,500 JLPT questions (import into Google Sheets)
scripts/build-question-seed.mjs  CSV → supabase/migrations/0002_question_bank.sql
scripts/tiktok/                 TikTok video maker (marketing only, not the site): videos.json →
                                ready-to-post MP4s in Nepali + English; see its README and
                                the project skill .claude/skills/tiktok-video
docs/                     DECISIONS, OVERVIEW, DATABASE_STRUCTURE, ADMIN_GUIDE,
                          DEPLOYMENT_GUIDE, CHANGELOG
supabase/
  migrations/             0001–0022 (run in order in Supabase SQL Editor)
  tests/                  run_tests.sh, schema_test.sql, supabase_mock.sql
src/
  middleware.ts           session refresh + protected-route redirect
  app/
    layout.tsx            root layout: NavigationProgress, banner, header, footer
    page.tsx              public landing page
    about/page.tsx        About (placeholder text, translated)
    privacy|terms/page.tsx  Privacy Policy + Terms (text: src/lib/i18n/legal/,
                          layout: src/components/legal/legal-page.tsx)
    contact/page.tsx      Contact Us: form (saved for admins, 0027), quick answers
    login/ (page + actions.ts: email OR username login, suspension check)
    register/, forgot-password/, reset-password/   auth pages
    auth/callback/route.ts  email confirmation / password reset landing
    dashboard/            student home (daily bonus, level, credits, recent)
    jlpt/                 level + category picker → startQuizAction
    quiz/[id]/ + quiz/actions.ts   quiz screen + server actions (RPC calls)
    history/, history/[id]/        quiz history + answer review
    notebook/ (+ actions.ts)       Study Notebook (flash cards, practice quiz)
    u/[username]/         My Page (hero, goal, bio, streak, stats row, JLPT rings, badges + popup, charts)
    community/            Live Activity + Leaderboard (filters, rankings)
    rules/                Quiz Rules & Growth Levels (live from settings)
    settings/             language, leaderboard opt-out, My classes, password
    events/, events/[id]/ student Events & Announcements (Current/Past, detail + OK)
    referrals/            own referral code/link, Total Referrals, Referral Impact, list
    r/[code]/route.ts     referral link: remembers the code (cookie) → /register?ref=
    teacher/              teacher area: classes, class page, student progress,
                          messages/ (send to own classes, got it / まだ)
    admin/                admin panel (English only): overview/reports, students,
                          classes, events (Events & Announcements), questions
                          (Google Sheet import), quiz settings, credit settings,
                          growth levels, admin log
    actions/account.ts    language switch, sign out, settings, join/leave class
    actions/events.ts     all Events & Announcements server actions (admin save
                          incl. image upload to Storage, status, delete, prize;
                          teacher save/status/delete; student "OK, got it")
    suspended/, not-ready/  status pages
  components/
    header-nav.tsx / site-header.tsx   header (server picks links, client renders)
    navigation-progress.tsx  top progress bar + "Loading…" pill on link clicks
    ui/submit-button.tsx     form button with spinner (useFormStatus)
    ui/spinner.tsx
    quiz/quiz-runner.tsx     the quiz UI (timer, options, feedback, next)
    quiz/answer-review.tsx   one answered question in a review list
    student-progress.tsx     teacher's view of one student
    admin/*                  admin widgets (growth editor, question import, charts)
    events/*                 admin event form, teacher message form, audience picker
                             (classes / student search), confirmation list, image
                             field, event rows, ConfirmSubmit (asks before delete)
    auth/*                   login/register/forgot forms (client, take `lang`)
    progress-chart.tsx, growth-bar.tsx, notebook-card.tsx, password-form.tsx …
  lib/
    auth.ts               getSessionUser (cached), requireStudent/Teacher/Admin
    i18n/{index,en,ja,ne}.ts  interface text; ja/ne fall back to en per key
    i18n-server.ts        getLang() (cookie `lang`), getT()
    errors.ts             DB error code → translated message
    labels.ts             scope/category labels, dates, growthLabel(), timeAgo()
    types.ts              shared TypeScript types for DB rows/RPC results
    questions/sheet.ts    CSV parse, validation, Google-Sheets URL → CSV, diff
    badges.ts             60 collectible badges (computed from results + get_badge_extras, not stored)
    profile-extras.ts     My Page extras types, level colours, pct()
    username.ts           username preview (must match SQL username_base)
    constants.ts          site name, learning sections
    countries.ts          250 countries (code + English name), countryName(), flagUrl()
    jlpt-exams.ts         countdown maths: Japan start times, estimated dates, next exam
    referrals.ts          referral code format + cookie name
    events.ts             event types, icons, JST date helpers, image URL, states
    events-server.ts      loadAudience(): classes + students for the picker
```

---

## 3. Database schema & Supabase configuration

Full plain-English description: `docs/DATABASE_STRUCTURE.md`.

### Migrations (all already run on the live Supabase project)
| File | Purpose |
| --- | --- |
| `0001_initial_schema.sql` | Tables, RLS, quiz engine, credits, notebook, community, admin functions, initial settings (quiz 10 q / 15 s; placeholder credits; 30 placeholder growth levels) |
| `0002_question_bank.sql` | 500 starter questions (generated from `content/questions.csv`) |
| `0003_explicit_grants.sql` | `grant select` to `authenticated` (newer Supabase projects don't auto-grant) + backfill missing profiles |
| `0004_japanese_language.sql` | allow `preferred_language = 'ja'` |
| `0005_teachers.sql` | `teacher` role, `classes` (6-char join code), `class_members`, teacher RLS + functions, admin class functions |
| `0007_countdown_country_referrals.sql` | `jlpt_exams` (+ Dec 2026 official date), `countries`, `profiles.country_code`, `profiles.referral_code` (backfilled), `referrals`, new `handle_new_user` (country + referrer at sign-up), referral/admin functions, activity feed + leaderboard teacher/admin only. **Must be run before merging the countdown/referrals PR.** |
| `0008_profile_activity.sql` | `get_profile_activity(username)`: study days, current/best streak for My Page. **Must be run before merging the My Page PR.** |
| `0010_grammar.sql` | `grammar` category / `blank` question type, `quiz_settings.grammar_seconds` (30), `quiz_answers.seconds` (time per question, checked by `quiz_current`/`quiz_submit`), new `start_quiz`/`start_notebook_quiz`/`_public_question`/`admin_update_quiz_settings`, grammar numbers in `get_profile_extras`. Safe to run twice. **Must be run before merging the grammar PR.** |
| `0011_more_question_formats.sql` | `writing` question type (kanji "which kanji?"); new `start_quiz`/`start_notebook_quiz` give every `blank` question (grammar **and** vocabulary sentences) the sentence time `grammar_seconds`. Safe to run twice. **Must be run before merging the kanji/vocabulary expansion PR.** |
| `0012_popups_roles_bonus.sql` | `roles` table (profiles.role → FK), `popup_announcements` + `popup_receipts` with `my_popups`/`popup_mark`/`admin_*_popup(s)`, `daily_activity.bonus_seen_at` + `mark_daily_bonus_seen`, `my_summary.daily_bonus_unseen`. Safe to run twice. **Must be run before merging the popups / View As PR.** |
| `0013_flashcards.sql` | Flashcards: generated column `questions.flashcard` (word, reading, meaning, example from the explanation's last line; kanji/vocabulary only) + index, view `flashcard_cards` (one card per level/type/word), `flashcard_progress` (spaced-repetition box per user and card), `flashcard_days` (cards reviewed per Japan day), `my_flashcards`/`flashcard_answer`/`my_flashcard_summary`, new `get_profile_activity` (10+ cards in a day = study day). Safe to run twice; no existing data changed. **Must be run before merging the flashcards PR.** |
| `0014_badge_awards.sql` | `badge_awards` (user, badge id, earned_at; no table access) + `claim_badges(ids)`: returns the badges not congratulated before, once per account. Accounts that existed at install get a `_baseline` mark so their first check is silent. Safe to run twice. **Must be run before merging the badge pop-up PR.** |
| `0015_staff_dashboards.sql` | Staff dashboards: `role_dashboard_widgets` (which boxes each role sees; defaults in `_dashboard_widgets()`: admin all, teacher 10, new roles none; `credits` + `adminlog` admin-only), `staff_dashboard(days 1/7/30/90, view_as)` (one JSON with only the allowed boxes; admin = everyone, any other role = students in classes they teach), `admin_dashboard_settings` / `admin_set_dashboard_widgets` (logged), 5 indexes, `badge_awards.silent` + new `claim_badges` (baseline badges marked silent). Safe to run twice. **Must be run before merging the dashboards PR.** |
| `0016_dashboard_online_people.sql` | Dashboards v2: boxes Questions to check / Goal level / Day by day removed; new `online` and `people` boxes (on for admins and teachers); `user_presence` + `touch_presence()` (last time a page was open); `staff_people(tab, q, offset, view_as)` (tabs per role, search, 20 per page); `_staff_live`, `staff_dashboard` replaced — students with `show_in_community = false` are no longer listed by name in Live activity, Top students or Online now. Safe to run twice. **Must be run before merging the PR.** |
| `0017_levels_twice_as_hard.sql` | Levels twice as hard, nobody goes down: `growth_level_floors` (each student's kept level + credits at that moment, no user access), `growth_for_user(user, credits)` (level from credits, never below the floor), `_raise_growth_floors()`; `my_summary`, `get_public_profile`, `admin_get_student`, `teacher_class_students`, `teacher_get_student`, `_current_level` use it; `admin_preview_growth_levels` / `admin_save_growth_levels` keep everyone's level; once only (`platform_settings.growth_levels_doubled_at`): save everyone's level, then double every `min_lifetime_credits`, logged in Admin → Log. No credits changed. Safe to run twice. **Must be run before merging the PR.** |
| `0018_my_badges.sql` | `my_badges()`: the signed-in student's own won badges (`badge_id`, `earned_at`, newest first, without the `_baseline` marker) for the badge icons on the Home card. Read-only, in `READ_ONLY_RPCS`. The Home page works without it (badges in their usual order). Safe to run twice. **Run before merging the PR.** |
| `0019_friends.sql` | Friends: `friendships` (pending / accepted / declined, one row per pair, no user access), `profiles.allow_friend_requests`; `search_people`, `friend_status`, `send_friend_request` (20/day, 300 friends), `respond_friend_request`, `cancel_friend_request`, `remove_friend`, `my_friends`, `friend_request_count`, `set_allow_friend_requests`. Declining is silent. Safe to run twice. **Run before merging the PR.** |
| `0020_meeting_rooms.sql` | Meeting rooms: `meeting_rooms` (live `audience_roles`, open/closed, `exported_at`), `meeting_room_people`, `meeting_messages` (username + role kept), `meeting_reads`; member functions `my_meeting_rooms`, `meeting_room`, `send_meeting_message`, `mark_meeting_read`, `my_meeting_counts`; admin `admin_find_people`, `admin_meeting_rooms`, `admin_get_meeting_room`, `admin_save_meeting_room`, `admin_close/reopen_meeting_room`, `admin_meeting_transcript`, `admin_mark_meeting_exported`, `admin_erase_meeting_room` (only closed + PDF downloaded), `admin_delete_meeting_message`. No table access for users. Safe to run twice. **Run before merging the PR.** |
| `0021_meeting_members.sql` | Meeting room members list: `meeting_room_members(room)` (usernames, role, online dot respecting `show_in_community`, me; online first; max 300 + total). Needs 0020. Safe to run twice. **Run before merging the PR.** |
| `0024_fishing_auto_approve_fix.sql` | Fixes `admin_set_fishing_auto_approve` (UPDATE now has `where id`; Supabase's safe-update rule refuses UPDATE/DELETE without WHERE from the API — "UPDATE requires a WHERE clause"). Rule for new functions: **every UPDATE/DELETE needs a WHERE** (single-row tables: `where id`; all rows: `where true`); `schema_test.sql` checks all functions. Safe to run twice. |
| `0025_fishing_passes.sql` | Kanji Fishing passes: `fishing_passes` (user pk, until, given_by, given_at; no user access); `_fishing_access` = `approved` while a pass runs; `fishing_status` adds `pass_until`; `admin_fishing_overview` adds `passes`; `admin_give_fishing_pass(username, until)` (future, ≤ 366 days, logged) and `admin_end_fishing_pass(username)` (logged); "Ask for a pass": `fishing_pass_requests`, `request_fishing_pass()` (below the level; again a day after a decline), `admin_decline_fishing_pass(username)` (logged), `fishing_status.pass_request`, overview `pass_requests`. Needs 0023. Safe to run twice. **Run before merging the PR.** |
| `0026_notifications.sql` | Notifications (🔔): `notifications`, `notification_seen`, `platform_settings.notifications_since`; triggers on `fishing_access`, `fishing_pass_requests`, `fishing_passes`, `friendships`, `credit_transactions` (level up), `badge_awards` save them (errors ignored, so the real action never fails); events, meeting rooms and the pass-ending reminder are read directly; `my_notification_count()`, `my_notifications(limit)`, `mark_notifications_seen()`. Needs 0025. Safe to run twice. **Run before merging the PR.** |
| `0027_contact_messages.sql` | Contact Us: `contact_messages` (no user access); `send_contact_message(name, email, topic, message, lang)` for anyone (checks + limits: 3/hour per email or account, 30 per 10 min site-wide; 🔔 `contact_message` to every admin); admin `admin_contact_messages(status)`, `admin_set_contact_status(id, status)`, `admin_delete_contact_message(id)` (logged). Needs 0026. Safe to run twice. **Run before merging the PR.** |
| `0028_welcome_every_3_hours.sql` | `welcome_seen` (no user access) + `mark_welcome_seen()`: true at most once every 3 hours per account (any device) — the dashboard's "Welcome to Gakuzen" animation. Safe to run twice. **Run before merging the PR.** |
| `0030_aquarium.sql` | `aquarium_fish` (one per caught fish; alive while `fed_until > now()`); `platform_settings.aquarium_fish_cost / feed_cost / feed_hours / max_hours`; credit kind `aquarium`; `my_aquarium()`, `aquarium_add_fish(catch)`, `aquarium_feed(fish)`, `get_aquarium(username)`, `admin_aquarium_overview()`, `admin_set_aquarium_settings(...)` (logged). Needs 0023. Safe to run twice. **Run before merging the PR.** |
| `0031_more_badges.sql` | `get_badge_extras(username)`: read-only numbers for the new badges — fish (count, kg, golden, `top_weeks` = Japan weeks as #1 by kg among visible students), aquarium (added, strongest, longest_days, most_alive), accepted friends, flashcards (reviewed, best_streak). Any logged-in user (like the profile); null for unknown/suspended. In `READ_ONLY_RPCS`. The app works without it (the new badges stay at 0). Needs 0013, 0019, 0023, 0030. Safe to run twice. **Run before merging the PR.** |
| `0036_fishing_open_days.sql` | Kanji Fishing open days for students (Japan time; default Sat + Sun; optional hours): `platform_settings.fishing_days_on / fishing_days / fishing_open_from / fishing_open_to`; `_fishing_window`, `_fishing_require_open`, `fishing_schedule()`, admin `admin_set_fishing_schedule(on, days, from, to)`; `start_fishing_round`, `battle_invite`, `battle_respond` check it (teachers/admins always play). Needs 0023, 0032. Safe to run twice. **Run before merging the PR.** |
| `0038_aquarium_sell.sql` | Sell aquarium fish and creatures: `platform_settings.aquarium_sell_prices` (jsonb N5…N1, common…legendary), `aquarium_sell_golden_x`, `aquarium_sell_per_day` (0 = off); `aquarium_fish` / `aquarium_species` get `sold_at`, `sold_price` (rows kept). Unique species-in-tank rule becomes a partial index (`sold_at is null`). New `aquarium_sell_fish(id)`, `aquarium_sell_species(id)`, `admin_set_aquarium_sell(prices, golden_x, per_day)`; `my_aquarium`, `aquarium_feed`, `get_aquarium`, `admin_aquarium_overview`, `my_aquarium_species`, `aquarium_add_species`, `aquarium_feed_species`, `get_aquarium_species`, `admin_fishing_activity` leave sold fish out / show sales. Needs 0030, 0034, 0035, 0037. Safe to run twice; no data deleted or changed. **Run before merging the PR.** |
| `0039_daily_goals.sql` | Daily goals reminder: table `daily_goals (user_id, day, popup_shown_at, hidden_at, claimed_at)`, credit kind `daily_goals`; `my_daily_goals()`, `daily_goals_mark_shown()`, `daily_goals_hide()`, `daily_goals_claim()` (+5 once a Japan day). Needs 0013, 0022, 0025, 0032, 0035, 0036. Safe to run twice; no data changed. **Run before merging the PR.** |
| `0040_aquarium_decor.sql` | Aquarium decorations + diver: tables `aquarium_decor_items` (shop, 19 items), `aquarium_decor_owned`, `aquarium_decor_placed`; `my_aquarium_decor()`, `aquarium_buy_decor(key)`, `aquarium_place_decor(spot, key)`, `get_aquarium_decor(username)`, `aquarium_feed_all()`, `admin_aquarium_decor()`, `admin_set_decor(key, price, active)`. Needs 0030, 0038. Safe to run twice; no data changed. **Run before merging the PR.** |
| `0041_announce_whats_new.sql` | Ready-made "What's new" DRAFTS: 5 announcements (aquarium decorations, selling fish, daily goals, new Home, special creatures; en/ja/ne, pictures `site/*.jpg` = `public/announce/`) + 1 popup linking to /events. Inserts only (fixed ids, `on conflict do nothing`); students see nothing until an admin publishes. Needs 0006, 0012. **Run before merging the PR.** |
| `0042_aquarium_flag.sql` | Free country flag: decoration kind/spot `flag` (check lists widened), item `country_flag` (price 0); `_aquarium_decor_json` adds `country` (only while the flag is placed), `my_aquarium_decor` adds `my_country`; `aquarium_buy_decor` (error `decor_no_country`) and `aquarium_place_decor` accept the flag spot. Plus 1 draft announcement. Needs 0007, 0040. Safe to run twice; no data deleted or changed. **Run before merging the PR.** |
| `0043_aquarium_sell_unlimited.sql` | Sales a day may be -1 = unlimited (check widened to -1..100; set to -1 now); `aquarium_sell_fish`, `aquarium_sell_species` skip the limit when -1; `admin_set_aquarium_sell` accepts -1. Needs 0038. Safe to run twice; only that one setting changes. **Run before merging the PR.** |
| `0044_push_notifications.sql` | Phone notifications (web push): `push_subscriptions` (phones), `push_queue` (waiting pushes), `push_settings` (public key + sha256 fingerprint of PUSH_SECRET only); student `push_subscribe`/`push_unsubscribe`; trigger on `notifications` queues friend_request/friend_accepted; `admin_push_overview`, `admin_set_push_keys`, `admin_push_send`; `push_claim`/`push_report` (anon, need PUSH_SECRET) for the website; fish-hungry once a Japan day; What's-new draft `0e5a0044-…-001`. Needs 0026, 0030, 0038. Safe to run twice; no existing data changed. **Run before merging the PR.** |
| `0045_coupons.sql` | Coupon codes: `coupons` (8-char code, credits, max people, on/off), `coupon_redemptions` (once per person), `coupon_attempts` (10 wrong tries/hour); credit kind `coupon` (spendable only); `redeem_coupon`, `admin_coupons`, `admin_create_coupon`, `admin_set_coupon_active` (logged). Students redeem from the thin 🎟️ bar at the bottom of the dashboard → popup (`components/redeem-coupon.tsx`; moved out of Settings 24 Dec 2026). Needs 0039. Safe to run twice; no existing data changed. **Run before merging the PR.** |
| `0046_roles_permissions.sql` | Five roles (student, senior, teacher, subadmin, admin); `permissions` + `role_permissions` (tick table: "use" study features, "manage" admin areas); `feature_blocks` (per-person block, reason, no end date); `require_admin()` lets a non-admin through only for admin functions mapped to a ticked area (`admin_function_perms`); admin-log guard stops non-admins acting on staff or themselves; `_use_guard` triggers refuse blocked features (`feature_blocked`); `my_permissions()`; admin-only `admin_role_permissions`/`admin_set_role_permissions`/`admin_set_role`; `admin_set_user_blocks` (m_suspend), `admin_blocked_people`. App: Admin → Roles & Permissions, student page → Block features, 🔒 lock screens + locked JLPT levels, admin menu shows only ticked pages (`src/lib/admin-areas.ts`). |
| `0047_game_hero_names.sql` | Game World hero names: `game_heroes` (one name per player, unique ignoring capitals and full-width letters, 2–12 en/ja/ne letters or numbers, rude and staff-looking names refused by `game_name_blocked`, 5 changes a day); table closed to direct reads; `my_game_hero()`, `set_game_hero_name(text)` → {ok, name} or {ok: false, error: name_invalid/name_not_allowed/name_taken/name_too_many}. |
| `0048_game_race.sql` | Game World Treasure Race: `game_rooms` (4-letter code, host, waiting/playing/done, seed, player count), `game_room_players` (slot 1–4, hero name and kind, finished, place), `game_room_chests` (who took which chest); all closed to direct reads. Functions: `game_create_room`, `game_join_room` (needs a 0047 hero name, max 4, waiting rooms only), `game_room_state` (members only; ends the race when everyone finished, 60 s after the winner or after 15 min), `game_start_room` (host, 2+), `game_take_chest` (first taker wins, one copy per right word, 5 at most), `game_drop_chest`, `game_finish_race` (checks the 3 right words), `game_leave_room` (host passes on). Rooms older than a day are deleted when a new one is made. |
| `0049_game_freeze.sql` | Game World freeze attacks: `game_rooms.freeze_on` (host switch, off by default), `game_room_players.froze/frozen/frozen_at/shot_at`. Functions: `game_set_room_freeze` (host, waiting room), `game_freeze_player` (race playing, neither finished, 8 s cooldown, 5 s ice + 3 s shield); `game_room_state` now also returns `freeze` and per-player `froze`, `frozen`, `fz`. |
| `0050_ikouzen.sql` | Ikouzen (行こう善, hidden outings + garden section at `/ikouzen`): `ikouzen_settings` (one bcrypt shared password), `ikouzen_members` (who has opened it), `ikouzen_attempts` (10 wrong tries/hour), `ikouzen_profiles` (private home area: town, lat/lon, JMA office/area codes, climate zone, up to 3 favourite places). All closed to direct reads. Functions: `ikouzen_status`, `ikouzen_unlock`, `ikouzen_save_home`, admin `admin_ikouzen`, `admin_set_ikouzen_password`, `admin_remove_ikouzen_member` (logged). Admins are always in. Needs 0046. Safe to run twice; no existing data changed. **Run before merging the PR.** |
| `0051_ikouzen_outings.sql` | Ikouzen part 2: `ikouzen_items` (events/offers "added by you"), `ikouzen_saved` (♡ places from OpenStreetMap), `ikouzen_plan` (day plan stops). Private to each member (closed tables). Functions `ikouzen_my_lists`, `ikouzen_add_item`, `ikouzen_delete_item`, `ikouzen_toggle_save`, `ikouzen_add_plan`, `ikouzen_delete_plan`; past items hidden the next day (JST). Needs 0050. Safe to run twice. |
| `0052_ikouzen_garden.sql` | Ikouzen part 3: `ikouzen_vegs` ("Add a vegetable": name, type, picture name, months, depth/spacing/days, about, tips; max 50) and `ikouzen_beds` (what is growing: built-in id or my vegetable, sown/planted, date, place; max 60). Private to each member. Functions `ikouzen_garden`, `ikouzen_save_veg`, `ikouzen_delete_veg`, `ikouzen_add_bed`, `ikouzen_delete_bed`. The 40 built-in vegetables live in the app (`src/lib/ikouzen/garden*.ts`). Needs 0050. Safe to run twice. |
| `0053_ikouzen_album.sql` | Ikouzen album: `ikouzen_photos` (id set by the app, group onsen/park/food/festival/drive/garden/other, place?, note?, taken date, w/h, bytes; max 3,000 per person) + private storage bucket `ikouzen-photos` (JPG, 2 MB; each person can read/add/delete only their own folder `user-id/…`, and only with Ikouzen access). Functions `ikouzen_album`, `ikouzen_add_photo`, `ikouzen_edit_photo`, `ikouzen_delete_photo`. Photos are shrunk in the browser (1600 px + 360 px thumb). Needs 0050. Safe to run twice. **Run before merging the PR.** |
| `0054_game_save.sql` | Treasure Hunt solo save: `game_saves` (one per player: `data` jsonb made by the game, at most 64 KB, `updated_at`). Closed table; functions `game_save(p_data)`, `game_load()`, `game_clear()` (own save only). The game also keeps a copy on the device (the newer one wins). Needs 0001. Safe to run twice. **Run before merging the PR.** |
| `0055_zero_course.sql` | Japanese Zero Course: `profiles.start_path` (null / 'zero' / 'jlpt', from the sign-up choice; `handle_new_user` reads it), `zero_settings` (one row: enabled, max_lesson 21, credits lesson 2 / review 5 / graduation 20), `zero_progress` (user, lesson 1–50, best_stars, tries, passed_at, last_at). Closed tables; functions `my_zero_progress()`, `zero_complete(lesson, correct, total)` (stars, pass = at most half wrong, must have passed the lesson before, credits once with kind `zero_course`), `set_start_path(path)`, teacher `teacher_class_zero(class)`, admin `admin_zero_overview()`, `admin_zero_students(search, limit)`, `admin_zero_save_settings(...)`. `get_badge_extras` adds `zero` (Hiragana/Katakana Master). Lesson content lives in the app (`src/lib/zero/`). Needs 0007, 0032. Safe to run twice. **Run before merging the PR.** |
| `0056_zero_course_part2.sql` | Zero Course part 2: opens lessons 22–50 (`zero_settings.max_lesson` default and current value 50, only raised, never lowered) and replaces `my_zero_progress()` so each lesson also has `passed_on` (date first passed, Japan time; used on the graduation certificate). No new tables. Lesson content (words, numbers, kanji, sentences, graduation test) lives in the app (`src/lib/zero/items.ts`, `course.ts`, `text2-en/ja/ne.ts`). Needs 0055. Safe to run twice. **Run before merging the PR.** |
| `0057_jlpt_apply_guide.sql` | JLPT application guide: adds nullable columns to `jlpt_exams` (`apply_from`, `apply_until`, `fee_yen`, `voucher_from`, `results_from`, `guide_note`, with checks) and `admin_save_jlpt_guide(...)` (admin only, logged). Edited in Admin → JLPT Exam Dates → “Japan application guide”; shown on `/jlpt/apply` (`src/lib/jlpt-guide.ts`). No data changed. Safe to run twice. **Run before merging the PR.** |
| `0058_daily_life.sql` | Daily life (日常): `daily_themes` (10, fixed order), `daily_parts`, `daily_items` (draft/published; students see published only), `daily_settings` (credits 2 lesson / 5 quiz, pass 70 %), `daily_progress`; functions `my_daily_progress`, `daily_read_part`, `daily_quiz_complete` (credits once, kind `daily_life`), admin `admin_daily_overview`, `admin_daily_set_status`, `admin_daily_save_item`, `admin_daily_save_settings` (logged). Pages `/daily`, `/daily/[theme]`, `/daily/[theme]/quiz`, Admin → Daily life. Safe to run twice. **Run before merging the PR.** |
| `0059_daily_numbers_time.sql` | Daily life theme 1 content (数字・時間・日付): 9 parts, 125 words with readings, en/ne meanings, example sentences and tips — **all drafts** (students see nothing until published in Admin → Daily life). Generated by `scripts/build-daily-seed.mjs` from `content/daily/numbers_time.json`. Needs 0058. Safe to run twice (never overwrites admin edits). **Run before merging the PR.** |
| `0060_daily_greetings_safety_disaster.sql` | Daily life themes 2–4 content: greetings (8 parts, 118 words), factory_safety (9 parts, 125 words), disaster (7 parts, 80 words) — **all drafts** until published in Admin → Daily life. Generated by `scripts/build-daily-seed.mjs` from `content/daily/*.json`. Needs 0058. Safe to run twice. **Run before merging the PR.** |
| `0061_daily_work_health_living_transport_food_money.sql` | Daily life themes 5–10 content: work_manners (7 parts, 83 words), health (6, 89), living (6, 73), transport (5, 62), food (6, 80), money (5, 60) — **all drafts** until published in Admin → Daily life. Generated by `scripts/build-daily-seed.mjs` from `content/daily/*.json`. Needs 0058. Safe to run twice. **Run before merging the PR.** |
| `0062_credit_gifts.sql` | Admin → Send credits & codes: `credit_gifts` table; `admin_send_credits` (credits straight to usernames, optional message, show or hide the admin's name; spendable only; 🔔 `credit_gift` notification; Admin Log), `admin_credit_gifts`, `take_credit_gifts` (the Home "Congratulations!" pop-up, once per gift); codes get `show_name` + `message` (new 6-argument `admin_create_coupon`; `admin_coupons` and `redeem_coupon` updated, same 0045 rules). Needs 0045 + 0026. Safe to run twice. **Run before merging the PR.** |
| `0037_admin_fishing_leaderboard.sql` | Admin-only, read-only: `admin_fishing_leaderboard(mode solo/battle, period week/month/all, sort, limit)` (everyone, also hidden players; solo kg/fish/rounds/golden/best, battle wins/draws/losses/forfeits/win %), `admin_fishing_activity(type, search, days, limit, offset)` (rounds, records, golden, battles, invites, species, aquarium add/feed/died, passes). No tables, no data changed. Needs 0023, 0025, 0030, 0032, 0034, 0035. Safe to run twice. **Run before merging the PR.** |
| `0035_aquarium_species.sql` | Event creatures in the aquarium: `aquarium_species` (one per user per species, `feeds` 0–30, never die); `my_aquarium_species()`, `aquarium_add_species(species)` (free, must be caught), `aquarium_feed_species(id)` (free, once per Japan day), `get_aquarium_species(username)`. Needs 0030, 0034. Safe to run twice. **Run before merging the PR.** |
| `0034_event_species.sql` | Special event species: `species` (100 seeded, pictures in `public/species`), `species_events`, `species_event_items` (chance, limits, who, where, question level, bonus credits, legendary 🔔), `species_spawns`, `species_catches`; `species_roll/tap/answer`, `my_species_events()`, `my_species_collection()`; admin `admin_species_list`, `admin_save_species`, `admin_species_events`, `admin_save_species_event`, `admin_delete_species_event`, `admin_species_event_catches`; credit kind `species`; storage bucket `species-images`. Needs 0023, 0026, 0032. Safe to run twice. **Run before merging the PR.** |
| `0033_fishing_game_over_results.sql` | Kanji Fishing: `finish_fishing_round` stops at the 2nd wrong fish (game over; early finish allowed; returns `game_over`); admin `admin_fishing_results(kind, search, limit, offset)` (every finished round + battle). Needs 0023, 0032. Safe to run twice. **Run before merging the PR.** |
| `0032_fishing_battle.sql` | Kanji Fishing battle: `fishing_battles` (inviter, invitee, level, status invited/declined/expired/cancelled/playing/finished, words, idx + idx_since, seen/stun per player, kg/fish per player, result win/draw/forfeit, winner), `fishing_battle_catches` (first catch per kanji); `battle_friends()`, `battle_invite(username, level)` (friend online in 2 min, both have access, credits), `my_battle_invite()`, `battle_respond(id, accept)` (both pay `fishing_cost`), `battle_state(id)`, `battle_catch(id, idx)`, `battle_wrong(id)` (3 s), `battle_quit(id)`, `my_battles(limit)`, admin `admin_battle_suspects(days)`; `get_badge_extras` adds `battle {played, wins}`. Needs 0016, 0019, 0023, 0031. Safe to run twice. **Run before merging the PR.** |
| `0029_welcome_settings.sql` | `platform_settings.welcome_enabled / welcome_seconds (2–10, default 4) / welcome_every_hours (1–168, default 3)`; `mark_welcome_seen()` uses them (off = false); `admin_set_welcome_settings(enabled, seconds, every_hours)` (admin, logged). Needs 0028. Safe to run twice. **Run before merging the PR.** |
| `0023_fishing_rules.sql` | Kanji Fishing new rules: settings `fishing_auto_approve` / `fishing_min_level` (5) / `fishing_cost` (10); `fishing_access`, `fishing_catches` (storage); `fishing_status`, `request_fishing_access`, `start_fishing_round` (pays 10 credits), `finish_fishing_round` (kg, −3 s per wrong fish), `my_fish_storage`; admin `admin_fishing_overview`, `admin_set_fishing_auto_approve`, `admin_decide_fishing`. Turns off the 0022 functions for users (data kept). Needs 0022. Safe to run twice. **Run before merging the PR.** |
| `0022_kanji_fishing.sql` | Kanji Fishing: `fishing_games`; credit kind `game`; `start_fishing(level)`, `finish_fishing(game, events)` (scored here, 50 s+, 1 credit per fish up to 10 a Japan day), `fishing_overview(level)` (best, week rank, credits today, top 10; "show me" off hidden from others). Safe to run twice. **Run before merging the PR.** |
| `0009_profile_extras.sql` | `profiles.goal_level/goal_date/bio`, `set_my_profile_extras`, `get_profile_extras(username)` (extras + answered/correct per level and kanji/vocabulary). **Must be run before merging the badges PR.** |
| `0006_events.sql` | Events & Announcements: `events`, `event_targets`, `event_confirmations`, functions for admin/teacher/student, RLS, Storage bucket `event-images` (admin-only upload). **Must be run before merging the Events PR.** |

**Rule:** never edit a migration that has been run on the live project.
Add a new numbered file (e.g. `0006_...sql`), add tests to
`supabase/tests/schema_test.sql`, and tell the owner to run it in the
Supabase SQL Editor **before** merging the PR that needs it.

### Tables (public schema)
`profiles` (username unique, first/last name, role student|teacher|admin,
status active|suspended, show_in_community, preferred_language en|ja|ne) ·
`questions` (stable text id, level N1–N5, category kanji|vocabulary,
question_type reading|meaning, prompt, correct_answer, wrong_answers[],
explanation_en/ne, is_active) · `quiz_settings` (per scope N1–N5/ALL) ·
`credit_rules` (per level; skip < wrong enforced) · `platform_settings`
(single row: daily bonus, question source URL, "confirmed" flags) ·
`growth_levels` · `quiz_sessions` · `quiz_answers` (snapshot of each
question + outcome) · `notebook_entries` · `credit_transactions`
(spendable_delta, lifetime_delta, kind, idempotency_key) ·
`daily_activity` · `admin_logs` · `classes` · `class_members` ·
`events` (category, audience, dates, prize, confirmation, status,
created_by + role) · `event_targets` (class or student) ·
`event_confirmations` ("OK, got it").

### Key SQL functions (called via `supabase.rpc`)
- Quiz: `start_quiz(scope, category)`, `start_notebook_quiz()`,
  `quiz_current(session)` (starts the question timer once; auto time-out),
  `quiz_submit(session, position, action, choice)` (idempotent),
  `notebook_save_from_quiz`.
- Student: `claim_daily_bonus()`, `my_summary()`, `update_my_settings`,
  `get_public_profile`, `get_activity_feed`, `get_leaderboard`,
  `join_class(code)`, `leave_class`, `my_classes`.
- Login: `resolve_login_email(username, password)` (anon; returns email
  only if password matches — username login without exposing emails).
- Teacher: `teacher_create_class`, `teacher_rename_class`,
  `teacher_new_class_code`, `teacher_delete_class`, `teacher_remove_student`,
  `teacher_classes`, `teacher_class_info`, `teacher_class_students`,
  `teacher_get_student`; RLS helper `teaches(student)`.
- Admin: `admin_list_students`, `admin_get_student`,
  `admin_set_student_status`, `admin_delete_student`, `admin_set_role`,
  `admin_adjust_credits`, `admin_edit_credit_transaction`,
  `admin_delete_credit_transaction`, `admin_update_quiz_settings`,
  `admin_update_credit_rules`, `admin_preview_growth_levels`,
  `admin_save_growth_levels`, `admin_apply_question_import`,
  `admin_reports`, `admin_list_classes`, `admin_create_class`,
  `admin_class_add_student`.
- Events: `save_event(id, jsonb)` (admin: anything; teacher: announcements
  to own classes/students only), `set_event_status`, `delete_event`
  (returns image path), `get_event`, `my_events(view, limit)`,
  `my_pending_confirmations`, `confirm_event`, `event_confirmation_status`,
  `event_counts`, `admin_list_events`, `teacher_list_events`,
  `admin_award_event_reward` (credits, once per student). Visibility is
  decided by `event_visible(id)` (RLS).

### Supabase project configuration (live)
- Auth → URL Configuration: Site URL `https://gakuzen.vercel.app`,
  Redirect URLs `https://gakuzen.vercel.app/**`.
- Sign-up email confirmation is ON; confirmation and password-reset links
  go through `/auth/callback` (PKCE code exchange; falls back gracefully
  when opened on another device).
- API keys: the site uses the **publishable** key. Never use the secret /
  service-role key in the app.
- The owner's account has `role = 'admin'` (set via SQL).
- Region: pages render in Vercel `hnd1` (Tokyo); Supabase is in Asia
  (~50 ms per round trip, measured Dec 2026) — see §6 (performance).
- Supabase email templates are still the defaults (English only).

### Testing the database locally
`supabase/tests/run_tests.sh` creates throw-away databases on a local
PostgreSQL 15+, loads `tests/supabase_mock.sql` (fake `auth` schema,
roles, `auth.uid()`, pgcrypto in `extensions`; mimics a *new* Supabase
project with no automatic grants), applies every migration, and runs
`schema_test.sql` (~35 checks). Example:
`PGHOST=/var/tmp/pgtest PGPORT=54329 PGUSER=postgres supabase/tests/run_tests.sh`
(In the cloud container the developer ran its own PostgreSQL 16 as the
`postgres` OS user with data in `/var/tmp/pgtest`.)

---

## 4. Completed features (all live on production)

**Accounts & auth**
- Free registration (first/last name, email, password); automatic
  usernames `first_last`, then `first_last1`, `first_last2`… (race-safe).
- Email confirmation via `/auth/callback`; login with **email or
  username**; forgot/reset password; suspended accounts blocked at login
  and in every function.

**JLPT quiz engine**
- N5–N1 and All Levels; Kanji (choose reading), Vocabulary (choose
  English meaning), or both. Random questions, no repeats, shuffled
  options. Timer per question with server-side deadline (+2 s grace);
  reload doesn't reset it. Answer locks instantly; ✓/✗ + green/red;
  explanation; Skip; "Sorry, time is up."; results + full review; history.
- Leaving a quiz mid-question records it as timed out.
- Study Notebook: missed/skipped/timed-out added automatically; correct
  ones saved on request; flash cards; notebook practice quiz (no credits).

**Gamification**
- Spendable credits + lifetime growth credits; per-level rewards/penalties
  (values set by the owner in Admin); time-out costs the same as a skip;
  daily login bonus (+5, once per Japan day, on opening the dashboard).
- 30 growth levels from lifetime credits (never decrease); placeholder
  names/thresholds; Rules page shows estimated correct answers per level.
  Dec 2026 (0017): every level needs double the credits; nobody went down
  (`growth_level_floors` keeps each student's level, also on later edits in
  Admin → Growth levels).
- Placeholder achievements on profiles.

**Community**
- Public profiles (logged-in users only): level, totals, average/highest,
  score distribution, progress chart, achievements, per-section progress.
  Never shows email, real name or credits.
- Live Activity + Leaderboard — teachers/admins only since 0007 (filters All/N1–N5/Driving/Daily; rankings
  highest score / most quizzes / highest average). Opt-out in Settings.

**Teachers (sub-admins)**
- Admin makes a user a teacher (Admin → Students → Role).
- Teacher (`/teacher`, label 教師用 in Japanese) creates classes with a
  6-character code; students join in Settings → My classes (and can
  leave). Admin can also add/remove students (Admin → Classes).
- Teacher sees, read-only, for their students: real name, username,
  email, growth level, credit balance + lifetime credits, quiz history
  with every answer, score distribution, JLPT progress, Study Notebook.

**Events & Announcements** (migration 0006 — live once the Events PR is merged)
- Admin → Events & Announcements (megaphone): filters, search, create/edit
  (category, image, prize, dates in Japan time, audience everyone /
  classes / students, confirmation + deadline, status), publish /
  unpublish / delete, who pressed OK, Give prize.
- Teachers → Messages: announcements to own classes/students, 確認済み /
  まだ list. Never "everyone", no images/prizes.
- Students: up to 3 on the dashboard (waiting-for-OK first, number badge),
  `/events` Current / Past, detail page with the orange "OK, got it".

**JLPT countdown, country, referrals** (migration 0007 — live once its PR is merged)
- JLPT page: live countdown to the next exam (Admin → JLPT Exam Dates;
  level-specific Japan start time; auto rollover; estimated fallback).
- Registration: required searchable country list with flags
  (`public/flags/*.svg`, MIT "flag-icons"); flag next to the username on
  the dashboard and public profile; Settings → Country.
- Leaderboard & Live Activity: teachers/admins only (students: Invite tab).
  The leaderboard comes first (owner, Dec 2026).
- Referrals page for every account; Admin → Referrals with warnings.

**My Page** (`/u/<username>`, migration 0008): hero card (flag, level ring,
"studying for N days"), 🔥 streak / best / study days, keep-your-streak
button on your own page (`components/profile/level-ring.tsx`). The 12-week
study calendar was removed in Nov 2026 (owner: too much space); its data and
`get_profile_activity` are kept for the streak numbers.
Migration 0009 adds: 🎯 JLPT goal with "N days
to go", short "about me", ✏️ Edit my page → Settings → My Page; 22
collectible badges with progress bars (`lib/badges.ts`,
`components/profile/badge-grid.tsx`); JLPT progress rings per level +
kanji/vocabulary accuracy (`jlpt-rings.tsx`); numbers count up; smoother
progress chart.

**Grammar (文法)** (migration 0010): fourth test-type card after Kanji /
Vocabulary (Mixed now includes grammar). Fill-in-the-blank sentences
(`components/quiz/blank-sentence.tsx` draws the （　） gap and fills it with
the answer), own time per level (Admin → Quiz Settings → Grammar seconds),
same credits, 3-line explanation (sentence / English / note), Grammar bar on
My Page, 8 grammar badges. 1,500 questions (300 per level, IDs
`N5-G-001`…`N1-G-300`) in `content/questions.csv`; the same rows without a
header in `content/questions_grammar_1500_no_header.csv`.

**500 kanji + 500 vocabulary per level** (migration 0011, Nov 2026): two
JLPT-style formats added — kanji "which kanji?" (`question_type = 'writing'`:
hiragana prompt in 「」, kanji choices, instruction "Choose the correct
kanji.") and vocabulary "which word fits?" (`blank`, drawn like grammar).
Per level: 250 kanji reading, 250 writing, 250 vocabulary meaning, 250
vocabulary sentences, 300 grammar = 1,300; 6,500 in total. New IDs:
`N?-K-151…250`, `N?-W-001…250`, `N?-V-151…250`, `N?-C-001…250`; the 3,500 new
rows without a header in `content/questions_kanji_vocab_3500_no_header.csv`.
Sentence questions (grammar and vocabulary) use the level's "Sentence
seconds" (Admin → Quiz Settings; DB column still `grammar_seconds`), so the
Vocabulary card shows a range ("⏱ 15–30s each"). Labels: `lib/labels.ts`
`instructionKey()`. Admin import preview now reads the bank in pages of
1,000 (Supabase's row limit).

**My Page clean-up, badge popups, MENU button** (Nov 2026, no migration):
My Page order is hero → one row of 4 numbers (quizzes completed, questions
answered, average, highest) → JLPT progress → badges → score charts → a
one-line "coming soon". Badges are buttons (`components/profile/badge-board.tsx`,
client) that open a small popup: what it means (`badge.m.<group>`), how to
get it (`badge.h.<group>` / `badge.h.<id>`), progress; texts built server-side
in `badge-grid.tsx`; every badge has a `group` in `lib/badges.ts`. The header
menu button is an orange "MENU" (`bg-menu`, Tailwind colour `menu`); left
of it (logged in) a red "▶ Start quiz" button to `/jlpt` (`bg-quiz`,
testid `start-quiz-button`; on computers `start-quiz-desktop` in the link
row, which has no separate "JLPT" link; hidden on `/quiz/*` while a quiz
runs). The logo is the owner's design (Nov
2026): `components/logo.tsx` draws the emblem `public/brand/logo-mark.png`
+ "Gakuzen" (header, footer; `compact` hides 学善 when logged in so the
buttons fit), `FullLogo` = `public/brand/logo-full.png` (home page). Icons
via Next.js file conventions: `src/app/favicon.ico` (sakura flower),
`apple-icon.png` (iPhone home screen), `opengraph-image.png` (link
previews; `metadataBase` in `layout.tsx`). All of these are made from
`docs/brand/logo-original.png` by `python3 scripts/brand-assets.py`.
Investigation report and learning-system plan:
`docs/LEARNING_SYSTEM_PLAN.md`.

**Popup announcements, daily bonus once a day, View As** (migration 0012):
`components/login-popups.tsx` (server, in the root layout) loads `my_popups`;
`components/popup-announcements.tsx` shows them one at a time (waits for
`data-celebrating` set by `celebrations.tsx`, skips `/quiz/*`, records
shown/closed/clicked via `app/actions/popups.ts`). Admin pages
`/admin/popups` (+ `new`, `[id]`, `components/admin/popup-form.tsx`,
`lib/popups.ts`). Daily bonus pop-up: `Celebrations` asks
`markDailyBonusSeenAction` (DB, first call of the day wins) instead of
localStorage. **View As**: `lib/view-as.ts` (cookie `gz_view_as`, read-only
client allow-list `READ_ONLY_RPCS`), `lib/supabase/server.ts` returns the
read-only client whenever the cookie is set, `lib/auth.ts` swaps
`profile.role` and exposes `realRole`/`viewAs`, middleware drops the cookie
for non-admins, purple bar in `header-nav.tsx`, `/admin/view-as`,
`app/actions/view-as.ts`. New read-only database functions must be added to
`READ_ONLY_RPCS` or they are blocked during previews.

**About page** (Dec 2026): `src/app/about/page.tsx` (metadata + JSON-LD, sections), `components/about/`
(`hero-scene.ts` three.js Fuji/torii/sakura/kana, `hero-canvas.tsx` lazy + pause off screen,
`kanji-draw.tsx` + `kanji-strokes.ts` KanjiVG strokes, `kana-origin.tsx`, `about-motion.tsx`
reveal/count-up + sticky CTA); CSS `about-*` in `globals.css`; texts `about.*`.
`src/app/sitemap.ts`, `src/app/robots.ts`, `lib/site-url.ts`.

**Home dashboard, design A** (Dec 2026, no migration): `app/dashboard/page.tsx` (tiles, recent,
friends); `components/home-hero.tsx` (white card, streak), `components/home-badges.tsx` (gold badges card), `components/dashboard/count-up.tsx`, `components/dashboard/fishing-tile.tsx` (countdown via
`fishing_schedule`); `LevelRing` has a `light` style. Animations are CSS classes `gzd-*` in `globals.css`
(off with reduce motion). Uses `my_flashcard_summary`, `fishing_schedule`, `my_friends` (online = active
in the last 5 minutes). Challenge = `/fishing?battle=<name>#battle`. Test: `e2e_home2.mjs`.

**Admin fishing leaderboard & activity** (Dec 2026, migration 0037): `app/admin/fishing/leaderboard/page.tsx`
(tabs board / activity via search params) uses `admin_fishing_leaderboard(mode, period, sort, limit)` and
`admin_fishing_activity(type, search, days, limit, offset)` (both in `READ_ONLY_RPCS`). Solo = `fishing_games`
+ catches with `game_id`; battles = finished `fishing_battles`. Test: `e2e_fishlb.mjs`.
The Kanji Fishing admin pages are translated (keys `anav.*`, `adm.*`, `af.*`, `afp.*`, `afr.*`, `alb.*`,
`aaq.*`, `asp.*`, `asev.*`). Client components get a translated label record from the server page
(`adminLabels(t, prefixes)` in `app/admin/species/labels.ts`, `fill()` in `lib/fill-labels.ts`).
The activity feed merges consecutive feeds of the same fish (`mergeFeeds`).

**Sell aquarium fish** (Dec 2026, migration 0038): `aquarium-view.tsx` shows a 💰 Sell button per fish
(and passes `sellPrices`/`onSell` to `SpeciesAquariumPanel` for creatures) and one confirm dialog;
`sellAquariumAction(kind, id)` in `app/actions/aquarium.ts`. Price helper `fishSellPrice` in `lib/aquarium.ts`.
Sales are credit transactions (kind `aquarium`, key `aquarium-sell:fish|species:<id>`, lifetime 0).
Admin form: `saveAquariumSellAction` (Admin → Aquarium). Test: `e2e_sell.mjs`.

**Full-screen tank + flag** (Dec 2026, migration 0042): `FishTank` wraps every tank in `FullScreenBox`
(tap/⛶ → fixed overlay, rotated 90° on a portrait phone, ← Back/Esc). The flag is `countryFlag()` in
`decor-3d.ts` (canvas texture from `/flags/xx.svg`, waving cloth) and an `<img>` in `decor-layer.tsx` (2D).
Rainbow Decorate button: `.decor-btn` in globals.css. Test: `e2e_flag.mjs`.

**Feature tours** (Dec 2026, migration 0041): `?tour=<name>` on a page starts a guided-arrow tour
(`components/tour/feature-tour.tsx`, mounted in the root layout; steps in `lib/tours.ts`, texts `tour.*`).
Announcements listed in `EVENT_TOURS` show "▶ Show me how" on `/events/[id]`. Event pictures starting
`site/` come from `public/announce/` (`eventImageUrl`); deleting such an event never touches storage.

**Aquarium decorations** (Dec 2026, migration 0040): pictures in `components/aquarium/decor-art.tsx`
(SVG, CSS animations `decor-*` in globals.css; `BG_THEMES`, `SAND_COLORS`), placed by `decor-layer.tsx`
(fixed spots + swimming diver) inside `FishTank` (`decor` prop; 3D background/sand via `Tank3D.setTheme`,
2D via `FishTank2D theme`). Shop: `decor-shop.tsx`; actions `app/actions/decor.ts`; types `lib/decor.ts`.
Admin table on Admin → Aquarium (`saveDecorItemAction`). Keys `dec.*`, `aaq.dec*`. Test: `e2e_decor.mjs`.

**Daily goals reminder** (Dec 2026, migration 0039): `components/daily-goals/daily-goals-button.tsx`
(📋 button + popup, auto-opens once a day when no `data-celebrating` and no other `[role=dialog]`),
mounted for students by `components/daily-goals/mount.tsx` in the root layout. Actions in
`app/actions/daily-goals.ts`; types and hidden paths (`goalsHiddenOn`) in `lib/daily-goals.ts`. Keys `dg.*`.
Test: `e2e_goals.mjs` (the e2e reset marks the popup as shown for new accounts so other tests aren't covered).

**Aquarium guide** (Dec 2026, no migration): `components/guide-spot.tsx` (`GuideSpot` glowing frame +
bubble that follows a `data-testid`, `guideOff`/`setGuideOff` in localStorage `gz-guide-aquarium`; CSS
`gzd-guide*`). Step 1 in `fishing-game.tsx` results (`guide` prop; `app/fishing/page.tsx` passes it when
`my_aquarium` has no fish), steps 2–4 in `aquarium-view.tsx` (`guide` prop). Texts `guide.*`. Test: `e2e_guide.mjs`.

**Admin menu** (Dec 2026): `components/admin/admin-nav.tsx` (grouped sidebar on `lg`, "☰ Admin menu"
button below); the groups and links are `GROUPS` in `app/admin/layout.tsx` — add new admin pages there.

**Kanji Fishing open days** (Dec 2026; migration 0036): `FishingSchedule` + `dayNames` in `lib/fishing.ts`;
`components/fishing/fishing-closed.tsx` (closed box with countdown; staff note) used in the lobby of
`fishing-game.tsx` (`schedule` prop); the battle box is hidden on closed days; Admin → Kanji Fishing
"Open days" form (`setFishingScheduleAction`). Test DBs switch it off (`fishing_days_on = false`).

**Special event species, Part 1** (Dec 2026; migration 0034): `lib/species.ts` (types, rarity
defaults/styles); `components/species/` (`species-encounter.tsx` roll → creature crosses the pond →
bonus question → `species-congrats.tsx` / miss; `species-event-banner.tsx`; `collection-book.tsx`;
`species-art.tsx`); `app/actions/species.ts`; `/fishing/collection`; the solo round pauses
(`pauseRound` in `fishing-game.tsx`, `setPaused` in `pond-3d.ts`); battles keep running.
Admin: `/admin/species` (library, upload) and `/admin/species/events` (`?catches=id`). CSS `sp-*`.
**Part 2** (migration 0035): `components/species/aquarium-species.tsx` (`SpeciesSwimmers` — movement
per kind on top of `FishTank` via its `species` prop, 3D and emoji tanks; `SpeciesAquariumPanel` —
cards, free daily feed, add picker); `creatureScale` in `lib/species.ts` (1×–2× at 30 feeds);
profile aquarium box has `id="aquarium"`; friends list 🐠 button (`friend-aquarium`) → `/u/name#aquarium`.

**Kanji Fishing game over + match results** (Dec 2026; migration 0033): `MAX_WRONG` (2) in
`lib/fishing.ts`; hearts (`fish-hearts`) and "Game over!" in `components/fishing/fishing-game.tsx`
(normal rounds only); `/admin/fishing/results` (filter `?kind=round|battle`, `?q=`, `?page=`), linked
from `/admin/fishing`.

**Kanji Fishing battle** (Dec 2026; migration 0032): `lib/battle.ts` (types, label keys, poll
times), `app/actions/battle.ts` (all blocked in View As), `/fishing/battle/[id]`
(`components/fishing/battle-game.tsx`: waiting room, shared 3D pond via `Pond3D` + `drop(key)`,
polls `battle_state` every 0.9 s, results), `components/fishing/battle-lobby.tsx` (on
`/fishing`, `?battle=username`), invite pop-up `components/fishing/battle-invite-watcher.tsx`
via `components/battle-invite-tracker.tsx` in the root layout (polls every 5 s while visible),
⚔️ links on `/friends` and `/u/[username]`, admin list on `/admin/fishing`.

**Aquarium** (Dec 2026; migration 0030): `/aquarium` (`components/aquarium/aquarium-view.tsx`:
cards with countdown, Feed with floating "−N", Add-a-fish picker, memorial;
`app/actions/aquarium.ts`), `components/aquarium/fish-tank.tsx` loads the 3D tank `tank-3d.ts` (three.js: sand with
caustics, seaweed, rocks; fish from `fish-model.ts` = lathe body with painted scale skin +
bump, fins, eyes; designs per level in `DESIGN`; CSS2D labels `tank-fish-<id>` and food
`aq-food`) and falls back to the emoji tank `fish-tank-2d.tsx` without WebGL. Swimming speed
from `fishEnergy` in `lib/aquarium.ts` (time left vs one feed's time + strength); `feedKey`
drops hiragana food the fish chase and eat; reduce motion = still; paused when off-screen),
profile box on `/u/[username]` (`get_aquarium`), MENU tile `aquarium`, admin
`/admin/aquarium` (`saveAquariumSettingsAction`). `my_aquarium` and `get_aquarium` are in
`READ_ONLY_RPCS`; add/feed are blocked in View As.

**"Welcome to Gakuzen"** (Dec 2026; migrations 0028 + 0029):
`components/welcome-splash.tsx` (full-screen, length from `seconds` 2–10:
the opening plays up to 1.5× slower, then the logo floats, petals fall and
the shine repeats; tap/Skip ends it; English-only letter spacing) is shown
by `Celebrations` (props `welcome` + `welcomeSeconds`, dashboard only; the
dashboard reads `platform_settings.welcome_enabled / welcome_seconds`) when
`markWelcomeSeenAction` (`mark_welcome_seen`) returns true — at most once
every `welcome_every_hours` per account, any device. Admin page
`/admin/settings/welcome` (`components/admin/welcome-preview.tsx` plays a
preview, nothing saved). Other pop-ups
(daily bonus, level up, badges, announcements) wait until it has finished.
Not in View As (the function is not in `READ_ONLY_RPCS`). Animations are Tailwind keyframes
`welcome-*` in `tailwind.config.ts`. The quiz picker's test-type cards use the
`nudge` keyframe (colour via the `--halo` CSS variable) while a level is
picked but no type yet.

**Staff dashboards** (migration 0015): `components/dashboard/staff-dashboard.tsx`
(server component: header with username + `RoleChip`, live "studying now",
period links `?days=1|7|30|90`, 8 tiles with sparklines, boxes; role chips
next to every username) + `auto-refresh.tsx` (router.refresh every 60 s),
types/helpers in `lib/staff-dashboard.ts` (`WIDGETS`, `badgeTitle`,
`roleLabel`; built-in roles translated via `role.*`). Shown on `/admin`
(replaces Overview & Reports) and at the top of `/teacher` (teachers; during
View As with `p_view_as`). Live box "See all" → `/admin/activity` or
`/teacher/activity` (`components/dashboard/activity-page.tsx`, RPC
`staff_activity`, 50 per page with `?before=`, `?days=1|7|30`, `?kind=`;
floating "Back to dashboard" button above the phone tab bar). "Online now"
(seen in the last 5 minutes) comes from `components/presence-tracker.tsx` →
`presence-ping.tsx` (root layout; calls `touch_presence` on open and about
once a minute while visible; not during View As). "People" box:
`components/dashboard/people-box.tsx` (client; tabs, debounced search, Show
more) → `app/actions/people.ts` → `staff_people`. `RoleChip` lives in
`components/dashboard/role-chip.tsx`. Admin → Dashboard settings
(`/admin/dashboard-settings`, checkbox table, `actions.ts`). Texts `sd.*`.
`staff_dashboard` is in `READ_ONLY_RPCS`. Data scope is enforced in SQL, so a
ticked box can never show a teacher other teachers' students.

**Installable app (PWA)** (no migration): `app/manifest.ts`
(/manifest.webmanifest: standalone, start `/dashboard`, icons in
`public/icons` from `scripts/brand-assets.py`, maskable icon, shortcuts),
`public/sw.js` (only: navigation → network, offline → cached `/offline`;
`/offline` = `app/offline/route.ts`, HTML in EN/JA/NE from i18n; logo kept
for offline), registered by `components/pwa-setup.tsx` (production only).
Install UI in `components/install-app.tsx` (`InstallButton` on `/app`,
`InstallBanner` on Home, `InstallMenuLink` in the MENU) using `lib/pwa.ts`
(keeps Android's `beforeinstallprompt`; iOS → Safari steps; hidden in
standalone). Middleware skips `sw.js` and the manifest. Play Store later:
wrap this PWA as a Trusted Web Activity (e.g. PWABuilder) + assetlinks.json.

**Furigana for N5 vocabulary** (no migration): readings above kanji for
N5 vocabulary questions only. Data: `src/lib/furigana/n5-vocabulary.json`
(text → segments `[kanji, reading] | [kana]`, ~110 KB, server only via
`lib/furigana/server.ts` → `furiganaForQuestion` / `furiganaOf`), made by
`scripts/build-furigana.mjs` (kuromoji, not a dependency: `npm i --no-save
kuromoji@0.1.2 && node scripts/build-furigana.mjs`) + hand fixes in
`scripts/furigana-fixes.txt`. Attached in `app/quiz/actions.ts`
(`question.ruby`, `result.explanation_ruby`), `answer-review.tsx`,
`notebook/page.tsx`; drawn by `components/ruby-text.tsx` and
`BlankSentence` (`segs` / `fillSegs`); style `ruby rt` in globals.css. A text
not in the list (edited in the sheet since) shows without readings — re-run
the script after changing N5 vocabulary.

**"You won a badge!" pop-up** (migration 0014): `Celebrations` with
`checkBadges` (dashboard, quiz results after finishing, flashcards overview)
calls `app/actions/badges.ts` → `checkNewBadgesAction` (computes badges like
My Page via `badgeStatsFrom` + `computeBadges`, then `claim_badges`). Shown
after the daily bonus / level-up pop-ups, before announcements; confetti;
"See all my badges" → `/u/<username>#badges` (`id="badges"` on the badge
board, `scroll-mt` below the sticky header). Nothing during View As.

**Logged in → Home** (Dec 2026, no migration): `src/middleware.ts` sends a
logged-in GET/HEAD of `/`, `/login` or `/register` (`GUEST_ONLY`) to
`/dashboard`, keeping refreshed session cookies.

**Friends** (migration 0019): `/friends` (`app/friends/page.tsx`, tabs
`?tab=friends|requests|add`, search `?q=`), actions in
`app/actions/friends.ts` (redirect back with `?ok=<code>&name=` or `?error=`),
`components/friends/friend-button.tsx` (Add friend / Request sent + Cancel /
Accept · Decline / Friends ✓ / not accepting) used in search results and on
My Page (`friend_status`). Header: `friend_request_count` → red number on the
MENU tile and desktop link + a red dot on the MENU button (`badge` on
`NavLink`). Settings → "Allow friend requests" (`set_allow_friend_requests`).
Read-only RPCs are in `READ_ONLY_RPCS`. Texts `friends.*`, `err.*`.

**Meeting rooms** (migration 0020): members `/meetings` (list, `AutoRefresh`
20 s) and `/meetings/[id]` (`components/meetings/meeting-chat.tsx`: asks
`pollMeetingAction` every 3 s while visible, only newer messages, a full
reload every 10th time so deleted ones disappear; `sendMeetingMessageAction`;
`markMeetingReadAction` then one `router.refresh()` for the header; Enter
sends on non-touch screens, never while `isComposing`; the mobile tab bar is
hidden on `/meetings/<id>`). Actions in `app/actions/meetings.ts` (server
actions, so View As stays read-only; `READ_ONLY_RPCS` has `my_meeting_rooms`,
`meeting_room`, `my_meeting_counts`). Header: `my_meeting_counts` → MENU tile
"Meetings" (icon `meetings`) and a 💬 icon-only desktop link (`iconOnly` on
`NavLink`, nav gap 8 px then) only when `rooms > 0`. Admin:
`app/admin/meetings/` (list, `new`, `[id]` with edit + close, or Step 1 PDF →
Step 2 erase + reopen), `components/admin/meeting-room-form.tsx` (role
checkboxes + people search via `findPeopleAction`),
`components/admin/meeting-pdf-button.tsx` → `lib/meeting-pdf.ts` (PDFKit
browser build `pdfkit/js/pdfkit.standalone.js`, loaded on demand; fonts in
`public/fonts/pdf/`: Mukta for Latin + Devanagari, Noto Sans JP, Noto Emoji;
text split into runs per font; Japan time; page numbers). PDFKit is used
because pdf-lib does not place Nepali vowel signs correctly. Texts
`meetings.*`, `nav.meetings`, `err.meeting_*`. Members list (0021):
`meetingMembersAction` every 30 s; the page loads it with the room; shown in
an `<aside>` column on `lg` screens and behind the "👥 N people" button
(`meeting-members-toggle`) below that; `READ_ONLY_RPCS` has
`meeting_room_members`.

**Pull to reload** (Dec 2026, no migration): `components/pull-to-refresh.tsx`
in the root layout, on every page (owner: simple, everywhere); touch
listeners on `document` (touchmove non-passive, `preventDefault` only while
pulling, which also stops the browser's own pull so it never reloads twice);
arms when the page reaches the top; `PULL_NEEDED` = 160 px of finger travel →
`window.location.reload()`; ignored inside a box that is itself scrolled and
for two-finger gestures.

**Loading screen** (Dec 2026, no migration): `components/loading-screen.tsx`
(logo bob, petals, dots, random word from `lib/loading-words.ts`, picked in
the browser; CSS `gz-*` keyframes in `globals.css`, off for reduced motion).
Used by `loading.tsx` in dashboard, jlpt, notebook, flashcards, friends,
meetings, referrals, rules and settings (re-exporting
`components/route-loading.tsx`; first load / reload; fades in after 0.25 s).
Never put a `loading.tsx` above pages that call `notFound()` (admin, teacher,
detail pages): streaming starts before the page decides, so their 404 would
become 200. Also used by
`components/navigation-progress.tsx` (link changes slower than 0.5 s: overlay
`z-20` under the header `z-30` and tab bar `z-40`). The root layout wraps
`SiteHeader` (fallback: a plain header with the logo, same height) and
`SiteTabBar` in `Suspense`, so the first bytes and the loading screen are not
held up by the header's Supabase calls. Texts `loading.*`.

**Kanji Fishing** (migrations 0022 + 0023 — 0023 rules: 10 credits a round, N5–N1, kg, storage `/fishing/storage`, Top Fisherman by kg, level 5 + admin approval / Auto-approve, Admin → Kanji Fishing `/admin/fishing`, wrong fish −3 s via `endsAt` in the game; status from `fishing_status`, rounds via `start_fishing_round` / `finish_fishing_round`; types + `FISHING_LABEL_KEYS` in `lib/fishing.ts` because a `'use client'` file's exports can't be used by the server page): `/fishing` (`app/fishing/page.tsx` → `components/fishing/fishing-game.tsx`: start screen, 60-s round full screen `z-50` with `data-no-pull` so pull-to-refresh ignores it, results). The 3D pond is `components/fishing/pond-3d.ts` (three.js 0.170, imported on demand; fish = low-poly meshes, readings = `CSS2DObject` HTML labels with `data-testid="fish"` / `data-reading`; taps = the touched label or the nearest fish within 64 px; lanes far → near; caught fish leap with a splash ring and drops; wrong fish dart away). Sounds: `lib/fishing-sound.ts` (Web Audio, unlocked by the Start tap; mute in `localStorage` `gz-fishing-muted`). Words/answers (with level and kg) come from `start_fishing_round`; the client sends events `{q, r}` to `finish_fishing_round`, which saves the catches. Rules shown in the browser: `lib/fishing.ts` (`KG_RANGE`, `WRONG_PENALTY`, `fishSize`). No `router.refresh` after a round (it could swap the screen to the loading state). MENU tile `fishing` 🎣 for everyone (students 11 tiles, teachers 13, admins 14) and `dash-fishing` card on Home. Texts `fish.*`, `home.fish*`, `nav.fishing`, `sd.kind.game`, `err.fishing_*`.

**Home card** (Dec 2026; navy design in `components/home-hero.tsx`, level ring
on the right, "WELCOME BACK" in small capitals): role chip (`RoleChip`, dark) next to the username;
the "🎁 +5" daily-bonus chip was replaced by the badges the student has won
as small round icons (`components/home-badges.tsx`, up to 6 + "+N", newest
first via `my_badges()` from 0018, badges not recorded yet first; tap → My
Page `#badges`). Badges are computed like My Page (`computeBadges` +
`badgeStatsFrom`). The daily bonus pop-up is unchanged.

**"Please read carefully before answering"** (owner, Dec 2026; app only, no
database): `components/quiz/quiz-runner.tsx` remembers the last 3 answers
(time taken = the question's time minus what was left; skips and time-outs
break the run). `lib/quiz-rush.ts` → `isRushing`: all 3 under 3 seconds and
at least 2 wrong → `components/quiz/rush-warning.tsx` pop-up, shown on the
answer screen before "Next Question" (so it never uses quiz time), then the
count starts again. Only a warning: credits are unchanged. Not shown to
quick students who get most answers right.

**Flashcards** (migration 0013): `/flashcards` (overview: level chips,
vocabulary and kanji decks with learned/due/new/missed counts, "Study",
"Difficult words") and `/flashcards/study?level=&deck=&mode=` (server page
calling `my_flashcards`, then `components/flashcard-session.tsx`: tap to
flip, "Review again" / "I know it" via `app/actions/flashcards.ts` →
`flashcard_answer`; Space/Enter flips, ← / → answer). Types and deck look in
`lib/flashcards.ts`. Cards come from the question bank (no separate content):
the last line of each kanji/vocabulary explanation, "word（reading）—
meaning". Boxes 1–5 come back after 1, 3, 7, 14, 30 days; "Review again"
resets to box 0 (due now). Order: words missed in a quiz since the last
review, then due cards, then up to 10 new ones (20 per session). No
credits; 10+ cards in a Japan day counts for the 🔥 streak. Links: Home
card under "Start quiz", JLPT page, desktop header. Grammar cards are
planned for later.

**Dictionary (辞書)** (no migration): `/dictionary`, public (logged in or
not), MENU tile 📖 for everyone + sitemap. Data: `public/dict/words.json`
(22,685 common JMdict words) and `kanji.json` (3,100 KANJIDIC2 kanji with a
grade, JLPT level or frequency rank), built by `scripts/build-dict.mjs` from
the jmdict-simplified release files (re-run it to refresh; bump `v` in the
script and `DATA_VERSION` in the component). Licence: EDRDG, CC BY-SA 4.0 —
the credit line on the page must stay. The search runs in the browser
(`lib/dict/search.ts`, wanakana for romaji): Japanese (kanji/kana,
katakana = hiragana), romaji (forgiving: konnichiwa → こんにちは, tokyo →
とうきょう) or English meanings; ranked exact → starts with → contains, then
by how common the word's kanji are; 50 results shown. Kanji in the search
(or an exact English kanji meaning, "water" → 水) show kanji cards (on/kun,
strokes, school grade, JLPT — KANJIDIC's old level 2 shows "N2–N3").
Tapping a kanji in a word looks it up; ?q= keeps the search in the address.
Meanings are English only (a note says so in ja/ne). The middleware skips
`/dict/` files. Text: `dict.*` keys; label list in `lib/dict/labels.ts`.
No results → "Search the internet" (Jisho.org, Google Translate — to the
user's language —, Google "word 意味"), new tab; a smaller "search online"
line also sits under normal results (`WebLinks` in dictionary-search.tsx).
Dashboard quick search (`components/dictionary/dict-quick-search.tsx`): a
slim white bar inside the sticky countdown strip (`JlptCountdown below=`;
under the countdown on phones, same line on lg), so it stays in view while
scrolling. Tap → bottom-sheet popup rendered in a portal (the strip's
backdrop-blur would trap a fixed element), keyboard opens at once
(flushSync + focus inside the tap), 20 results, Esc / ✕ / backdrop / swipe
down closes, "Open full dictionary →" goes to /dictionary?q=. The data is
only downloaded once the bar is touched. PC left column sticks at lg:top-32
so it stays below the strip.

**Quiz screens**: one progress dot per question (green/red/grey, kept after
a reload), round countdown timer, question slides in, "+N 🪙" floats up
after a correct answer. Results: 1–3 stars (50/70/90%), score counts up,
tappable ✓/✗ recap that jumps to each answer, confetti from 80%.

**Admin panel** (`/admin`, English only, owner use)
- Reports (daily active users, registrations, quizzes; 7/30/90 days),
  students (search, details, suspend/reactivate, permanent delete with
  typed confirmation, role), credits (add/deduct/correct/delete with
  reasons), classes, quiz settings, credit settings, growth levels with
  preview, Google Sheet question import (new/edited/unchanged/removed
  preview, row errors, fingerprint check), admin log.

**Languages**
- Interface in **English (default), Japanese, Nepali** — header switcher
  (EN / 日本語 / नेपाली) + Settings. Japanese covers all student, teacher
  and public pages; admin stays English. Japanese question content is
  never translated.

**UX / design**
- Brighter palette, white rounded cards, bottom tab bar on phones,
  playful dashboard and quiz (streaks, pop/shake), celebrations (daily
  bonus pop-up, level-up, confetti on perfect score).

**UX / performance**
- Instant feedback: top progress bar on every link click, "Loading…" pill
  after 0.5 s, spinner on every form button, spinners in the quiz.
- Fewer Supabase round trips (cached session, `getClaims`, prefetch skip).

**Content**
- 1,500 questions (150 kanji + 150 vocabulary per level; 1,000 added on
  29 Nov 2026), drafted by the AI developer, in `content/questions.csv`.
  Admin → Questions → "Update from built-in list" applies that file
  (bundled as `src/lib/questions/builtin.ts`, regenerated by the
  `prebuild` script); a Google Sheet link can still be used instead.

---

## 5. Mobile design refresh ("A + B mix") — implemented

**Status:** built (see CHANGELOG 2026-11-29). Owner chose extras: confetti
on a perfect score, "Level up!" celebration, daily-bonus pop-up. **Not**
chosen: vibration, results count-up/stars. The notes below describe the
design for future reference.

**Goal:** the mobile version looks pale; young students want it more
colorful and interactive, while the site must still look professional to
schools.

**Approved direction ("mix"):**
- **Option A (site-wide):** brighter, cleaner palette; white rounded cards
  with soft shadows (`rounded-2xl`, `shadow-sm`, `ring-1`) instead of beige
  borders; stronger buttons; thicker progress bars.
  Mockup palette A (tailwind colors): `ink #18212F`, `indigo #2F5BD3`,
  `paper #F3F6FB`, `sand #DCE3EF`, `correct #1F9D55`, `incorrect #E5484D`,
  `vermillion #EF6C33`; extra accents `sun #F5A524`, `mint #16A673`,
  `coral #EF6C33`, `grape #7048E8`.
- **Option B touches (mainly mobile):** gradient welcome card on the
  dashboard (grape → pink → coral) with ⭐ level badge and 🎁 bonus badge;
  colorful emoji stat tiles (📝 quizzes, 🪙 credits, 🔥 lifetime); colored
  answer-letter bubbles; "🎉 Correct!"; "🔥 N in a row!" streak chip
  (display only, no credit effect).
- **Both:** mobile **bottom tab bar** (Home · Quiz · Notebook · Ranking ·
  Me) shown below the `xl` breakpoint — must be rendered **outside** the
  `<header>` (its `backdrop-blur` breaks `position: fixed` children) and
  `<main>` needs bottom padding; big "Start quiz" button on the dashboard;
  timer bar colored green → yellow → red; correct answer solid green.
- **Animations (short, respect `prefers-reduced-motion`):** correct option
  "pop", wrong option "shake", cards "rise", buttons scale down on press
  (`active:scale-95`). Mockup keyframes: pop 300 ms, shake 300 ms, rise
  250 ms.
- **Extras implemented:** confetti on a perfect score, "Level up!"
  pop-up (+ confetti), daily-bonus pop-up — `src/components/celebrations.tsx`
  (uses `localStorage` keys `gz-bonus-<user>-<tokyo day>` and
  `gz-level-<user>`). **Declined:** vibration, count-up/stars. **No sound.**
- Desktop: same palette; bottom bar and the biggest effects are
  mobile-only. Teacher/admin pages keep a calmer look.
- Keep all text translatable (EN/JA/NE) — mockup strings like "Quizzes",
  "Start a quiz 🚀", "3 in a row!" need dictionary keys.

**How to verify:** take phone-size screenshots (Playwright, iPhone 13
viewport) of dashboard, JLPT picker, quiz (question + correct + wrong),
results; show the owner before/after; run all browser tests.

---

## 6. Outstanding bugs, risks & performance issues

**Performance**
- **Live speed check (21 Dec 2026) — PARKED, owner said "save this for
  later".** Owner reported the site/app "takes an awful lot of time to
  open" (blank white screen in the installed iPhone app). Measured on the
  live site:
  - Region is OK: `x-vercel-id` shows pages render in `hnd1` (Tokyo);
    one Supabase round trip from the server ≈ 50 ms (timed a login action
    with and without the `resolve_login_email` call), so Supabase is in
    Asia. The old iad1 worry no longer applies.
  - **Cold starts are the main cause:** first request after idle 2.0 s
    TTFB vs ~0.35 s warm. The installed app shows white until HTML arrives.
  - Dashboard makes **36 DB calls** (header/menu alone 8 on every page:
    profiles, my_popups, friend_request_count, my_meeting_counts,
    my_daily_goals, my_notification_count, touch_presence,
    my_battle_invite), in ~5 sequential rounds (getClaims → profile →
    claim_daily_bonus → aquarium_auto_feed → Promise.all of 16).
  - Every page is dynamic (root layout reads cookies), even /terms.
  - The 4 s "Welcome to Gakuzen" animation every 3 h is by design.
  - **Plan, waiting for the owner's go-ahead:** (1) owner: Vercel →
    Gakuzen project → Settings → Functions → turn on **Fluid Compute** →
    Save (fewer cold starts); (2) one `my_header` RPC instead of the 8
    header calls (new migration 0056); (3) dashboard from ~5 rounds to 2
    (merge claim_daily_bonus + my_summary, run the rest in parallel);
    (4) show the loading screen at once instead of blank white. 2–4 in one
    PR, full suite, before/after timings.
- **Speed pass (24 Dec 2026, owner: "admin dashboard takes a lot of time
  to load")** — done in code, no DB change: dashboard no longer waits for
  `aquarium_auto_feed`; only `my_summary`, `get_public_profile` and
  `get_badge_extras` wait for `claim_daily_bonus`, everything else runs at
  once (3 rounds → 2). Header: `myManagePerms` + `friend_request_count` +
  `my_meeting_counts` + `my_notification_count` in one `Promise.all`
  (4 → 1). `StaffDashboard`: `staff_dashboard` and `staff_people` together.
  The `/admin` and `/teacher` home pages moved into `(home)` route
  groups with their own `loading.tsx` (sub-pages unchanged), and
  `teacher/layout.tsx` runs `requireTeacher()` before the loading screen so
  non-teachers still get a real 404 status. Local 50 ms-latency test: admin
  dashboard 281 → 240 ms. Live: cold start still ~2.1 s vs ~0.4 s warm
  (`x-vercel-id` …`hnd1`), so Fluid Compute is still worth turning on.
  Still open: one `my_header` RPC; `staff_dashboard` reads every quiz answer
  in the period (`ev` CTE) — 0.2–0.7 s with 300 students / 360k answers in a
  test copy, fine at today's size; pre-aggregate per day if it grows (needs a
  migration).
- `getClaims()` only avoids a network call if the Supabase project uses
  **asymmetric JWT signing keys** (Supabase → Project Settings → JWT
  Keys). With a legacy HS256 secret it falls back to `getUser()`. Not
  verified for the live project.
- Measured locally with 150 ms simulated latency: page change ~355 ms,
  2–3 Supabase requests. Dashboard does 2 sequential RPCs
  (`claim_daily_bonus` then `my_summary`) — could be merged into one.
- At larger scale: `get_leaderboard`, `credit_totals` (SUM per student)
  and `admin_list_students` compute on the fly; fine now, may need
  indexes/materialized summaries with thousands of students.

**Known limitations / not done**
- Admin panel is English only (by decision).
- No `explanation_ja` column — Japanese UI shows English explanations.
- Supabase auth emails (confirmation, reset) are English-only defaults.
- Header shows the full link row only at ≥1280 px (`xl`); below that a
  bright orange MENU button plus the bottom tab bar.
- Spendable balance can go negative (nothing to spend credits on yet).
- Placeholders still in production: growth level names/thresholds,
  achievements, About text.
- The browser end-to-end test harness (a Node mock of the Supabase
  Auth/REST API + Playwright scripts for student, admin and teacher flows)
  existed only in the developer's temporary scratch folder and is **not
  in the repo**. Recreating/committing it (e.g. `tests/e2e/`) is a
  worthwhile task.

**Content review needed**
- The 500 questions were written by the AI developer: needs review by a
  qualified Japanese teacher before showing to schools.
- Japanese and Nepali interface text: native-speaker review.

No known functional bugs at the time of writing.

---

## 7. Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel (Production/Preview) + `.env.local` for local dev | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same | Supabase **publishable** key (`sb_publishable_…`) or legacy anon key |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `PUSH_SECRET`, `CRON_SECRET` | Vercel (Production) only | Phone notifications (0044). Made in the browser on Admin → Phone Notifications → Make keys (shown once). Not `NEXT_PUBLIC_`. Without them pushes are simply not sent. |
| `NEXT_PUBLIC_SITE_URL` | may exist in Vercel (owner asked about it) | currently **unused** by the code — safe to leave or remove |

- `NEXT_PUBLIC_*` values are inlined at **build** time → after changing
  them, redeploy the **newest** deployment in Vercel.
- **Never** add the Supabase secret / service-role key or DB password to
  the app or to any `NEXT_PUBLIC_` variable.
- `.env*.local` is git-ignored.

---

## 8. Important design decisions (summary — details in docs/PROJECT_DECISIONS.md)

- Name/brand: **Gakuzen (学善)**; colors indigo/paper/sand/vermillion
  (to be refreshed per §5); headings Zen Old Mincho, body Noto Sans.
- JLPT first; Driving Test & Daily-Life shown as "Coming soon".
- Kanji = choose reading; Vocabulary = choose English meaning (provisional
  format); categories extensible via `question_type`.
- Quiz defaults 10 questions / 15 s, admin-configurable per level + ALL.
- Credits: two pools (spendable vs lifetime); skip penalty < wrong
  penalty; time-out = skip; values set by owner in admin; daily bonus +5
  per Japan calendar day; levels from lifetime credits only.
- Question source: one Google Sheet; stable IDs; preview/confirm import;
  deactivate instead of delete.
- Privacy: public profiles/leaderboard show username + results only;
  students shown in community by default with opt-out (provisional).
- Teachers: read-only access to their class students incl. name, email,
  level, credits; linking by class code **and** admin assignment.
- Languages: EN default, JA, NE; admin English only; no auto-translation
  of question content.
- Security: all writes via checked SQL functions; RLS everywhere; no
  service key in the app.
- Still open: backups schedule/retention; auto-switch to Japanese for
  Japanese browsers; final growth levels/achievements;
  leaderboard tie-breaks; Driving/Daily formats; teacher review of the
  AI-written questions.

---

## 9. Next development tasks (suggested order)

1. ~~Mobile design refresh~~ (done).
2. **Speed fix (parked, see §6 "Live speed check")** — Fluid Compute,
   one header RPC, fewer dashboard rounds, instant loading screen.
3. Commit a reusable **e2e test harness** (`tests/e2e/`: mock Supabase
   API incl. a small Storage stand-in + Playwright flows) so future
   changes can be browser-tested.
4. Merge `claim_daily_bonus` + `my_summary` into one RPC (new migration).
5. Optional: auto-select Japanese for `Accept-Language: ja` visitors
   (owner decision pending).
6. `explanation_ja` column + sheet column + UI fallback (owner decision).
7. Real About content (owner to supply). Privacy Policy + Terms are done
   (Dec 2026); when a feature changes what is stored or who sees it, update
   `src/lib/i18n/legal/` (all three languages) and `LEGAL_UPDATED`.
8. Final growth level names/thresholds (owner can do in Admin).
9. Backups plan (Supabase Pro daily backups and/or scheduled dumps) —
   owner decision.
10. Later phases: Driving Test and Daily-Life sections (formats TBD),
    spending credits.
11. A Japanese teacher should review the AI-written questions (grammar and
    the 3,500 kanji/vocabulary added in Nov 2026), N2/N1 first. Also the
    Zero Course texts (`src/lib/zero/text*-ja.ts` and the Nepali
    `text*-ne.ts`, written by AI in Dec 2026).
12. Learning system (plan in `docs/LEARNING_SYSTEM_PLAN.md`, owner to choose
    the order): weakness practice + "what next?" study plan → flashcards with
    spaced repetition → workbook per level → teacher/admin reports.
    Weak-spot practice was dropped for now; flashcards (vocabulary + kanji)
    are built; grammar cards later.
13. Roles to discuss with the owner (not started): moderator, sub-admin,
    support, quality control — what each may see and do. The `roles` table,
    popup audiences and View As already pick up new roles; permissions
    need design + code.

---

## 10. Continuing in a fresh Claude Code session

1. **Read** this file, then `docs/PROJECT_DECISIONS.md`. Don't re-ask
   confirmed decisions; do ask (one at a time) about open ones.
2. **Git:** work on branch `claude/vigilant-cori-yu3o5h` (or the branch
   the session specifies). Start from the latest `main`:
   `git fetch origin main && git checkout -B <branch> origin/main`. If the
   remote branch has older (already squash-merged) commits, merge it
   (`git merge origin/<branch>`) rather than force-pushing. Open a PR to
   `main`; the owner says "merge" → squash-merge. Vercel deploys `main`.
3. **Install & check:** `npm install`, then `npx tsc --noEmit` and
   `npm run build` (needs the two `NEXT_PUBLIC_` env vars; any dummy
   values work for a build). Revert the auto-modified `next-env.d.ts`
   before committing if the build changed it.
4. **Database changes:** new migration file + tests in
   `supabase/tests/schema_test.sql`; run `supabase/tests/run_tests.sh`
   against a local PostgreSQL; in the PR description put a clear
   "⚠️ run this SQL in Supabase before merging" section with the file
   name; give the owner the GitHub link to the file on the branch
   (`…/blob/<branch>/supabase/migrations/<file>`) because files are not
   on `main` until merged.
5. **Interface text:** add keys to `src/lib/i18n/en.ts` (source of truth
   for the key type) and translations to `ja.ts` / `ne.ts`. Server code
   uses `getT()`; client components receive `lang` and use `makeT(lang)`.
6. **Forms:** use `SubmitButton` for server-action forms; long client
   actions should show a `Spinner`.
7. **Auth in pages:** always start with `requireStudent()` /
   `requireTeacher()` / `requireAdmin()`; never trust client input —
   validate in server actions and rely on SQL functions + RLS.
8. **Verify visually:** for UI changes, run the production build against
   a local mock or real Supabase project and take Playwright screenshots
   at phone size (iPhone 13) and desktop; check no horizontal overflow
   and no hydration warnings.
9. **Docs:** update `docs/CHANGELOG.md` (and DECISIONS / DATABASE_STRUCTURE
   / ADMIN_GUIDE when relevant) in the same PR.
10. **Explain** results to the owner in short, plain English: what changed,
    what they need to do (SQL / settings), what to test.

## Game World (Dec 2026)
2D multiplayer Japanese treasure hunt inside Gakuzen at `/game`, built with
Phaser 3.90.0 (pinned; never Phaser 4). Stage 1–6 done (giant 50,000 ×
4,000 px world, camera, movement, environments, phone controls); stage 7:
"Gakuzen Treasure Hunt" sentence puzzle rounds (3 N5 sentences with a
blank, 9 chests with 3 right + 6 wrong words, bag of 5, 🏠 Home Door fill
screen, stars; `src/game/puzzles.ts`), treasure explorer (30 frames),
lantern-light shot, start menu (Settings saved in localStorage), Web Audio
sounds (`src/game/sound.ts`); later: layered areas with lava, 🗺️ mini
map, phone rotation fit, test password screen (`src/lib/game-pass.ts`,
hash only), 15 chests with look-alike wrong words (the 🔒 kanji-reading
chest locks and magic-opens-chest were removed on Dec 22 2026), 20 grown-up heroes each with its own magic ball (Dec 17 2026,
`src/game/hero-art.ts`; same speed for all), sharp 2× drawing on retina
screens (`src/game/view.ts`), unique hero names (migration 0047), Treasure Race
multiplayer (0048 + Supabase Realtime Broadcast, `src/game/race.ts`), a Boss
Oni fight after every solo round (`src/game/boss.ts`), and (Dec 21 2026)
▶ Next round fades back to the start of the world with 3.5 s of safe time
and a big painted "Round N" card (`world.nextRound()`, `roundCardTexture`).
Plan, architecture and remaining stages: `docs/GAME_WORLD.md`.

