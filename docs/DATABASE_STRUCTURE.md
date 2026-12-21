# Database Structure

The database is Supabase PostgreSQL. Its full definition is in
`supabase/migrations/` (run in order). This file explains it in plain
English.

## Security model (the most important part)

- **Row Level Security is on for every table.** Students can only *read*
  their own private rows; admins can read everything.
- **Students never write to tables directly.** Every change (starting a
  quiz, answering, claiming the daily bonus, saving to the notebook,
  changing settings) goes through a database function that checks who is
  calling and whether they're allowed. The only direct write a student can
  do is deleting their own notebook entries.
- **Quiz answers are checked in the database.** The browser receives a
  question's options but never its correct answer until it has been
  answered. Scores and credits are calculated by the database, not the
  browser.
- **Admin functions** check that the caller is an *active* administrator
  every time, and write to the admin log.
- **Suspended accounts** are rejected by every function, and blocked at
  login.
- The site only uses the public (publishable/anon) key. No secret keys are
  needed or stored in the code.

## Tables

| Table | What it holds | Who can read it |
| --- | --- | --- |
| `profiles` | One row per account: username (unique), first/last name, role (`student`/`admin`), status (`active`/`suspended`), language, leaderboard opt-in. Created automatically on sign-up. | Own row; admins |
| `questions` | The question bank. Stable `id`, level, category (`kanji`/`vocabulary`), question type (`reading`/`meaning`), prompt, correct answer, wrong answers, explanations (EN/NE), `is_active`. Never deleted, only deactivated. | Admins only (contains answers) |
| `quiz_settings` | Questions per quiz, seconds per question and `grammar_seconds` (0010; shown as "Sentence seconds" and used for every `blank` question since 0011) for N1–N5 and ALL. | Logged-in users |
| `credit_rules` | Correct reward / wrong penalty / skip penalty per level. Database enforces skip < wrong. | Logged-in users |
| `platform_settings` | Single row: daily login bonus, question source link, "values confirmed" flags. | Logged-in users |
| `growth_levels` | Level number, name, lifetime credits needed. | Logged-in users |
| `quiz_sessions` | One row per quiz: student, mode (`standard`/`notebook`), level scope, category, the settings used, status (`in_progress`/`completed`/`abandoned`), counts of correct/wrong/skipped/timed-out, net credits. | Own rows; admins |
| `quiz_answers` | One row per question in a quiz, with a **copy** of the question, its shuffled options and correct position, its own time limit (`seconds`, 0010; empty for older quizzes), when it was shown, the outcome and credit change. The copy keeps history correct even if the question is later edited. | Own **answered** rows; admins |
| `notebook_entries` | Study Notebook: a copy of the question + answer, reason (`missed`/`saved`). One per student per question. | Own rows; admins |
| `credit_transactions` | Every credit change: spendable change, lifetime change, type, reason, source, admin (if manual), unique `idempotency_key` that prevents the same reward being given twice. | Own rows; admins |
| `daily_activity` | One row per student per Japan calendar day they visited (daily bonus + "daily active users"). | Admins |
| `classes` | A teacher's class: name, teacher, unique 6-character join code. | Its teacher; its members; admins |
| `class_members` | Which students are in which class, when they joined, and who added them (empty = joined with the code). | The student; the class's teacher; admins |
| `events` | Events & Announcements: title, description, category (`announcement`/`event`/`challenge`), image path, prize credits, start/end, publication date, audience (`everyone`/`classes`/`students`), confirmation required + deadline, status (`draft`/`published`/`completed`), who created it (admin or teacher). | Its audience once published and its publication date has passed; the teacher who sent it; admins |
| `event_targets` | The classes or students an entry is for. Class targets are checked against current membership, so students who join later see it and students who leave stop seeing it. | The sender; admins |
| `event_confirmations` | Who pressed "OK, got it" and when. | The student; the sender; admins |
| `jlpt_exams` | Official JLPT dates with start times in Japan (N1/N2 morning, N3–N5 afternoon); since 0057 also the Japan application guide numbers (application period, fee in yen, voucher arrival, results date, note). | Logged-in users (changes: admins via functions) |
| `daily_themes`, `daily_parts`, `daily_items` | Daily life (日常) themes, lesson parts and words (draft / published). | Published words: logged-in users; drafts: admins |
| `daily_settings`, `daily_progress` | Daily life credits + pass mark; each learner's parts read and quiz result per theme. | Settings: logged-in users; progress: own rows, admins |
| `countries` | 250 countries (ISO code + English name). | Everyone |
| `referrals` | Who brought whom: one row per referred account (so at most one referrer), how (`link`/`code`), the code used. Written only by the sign-up trigger; nobody can change it. | The referrer; the referred person; admins |
| `admin_logs` | Every admin action: admin, action, student, reason, details. Kept even if the student is deleted. | Admins |

### Credits

- **Spendable balance** = sum of `spendable_delta`.
- **Lifetime growth credits** = sum of `lifetime_delta`. Penalties,
  spending and admin deductions only touch the spendable side, so growth
  never goes down in normal use.
- Balances are always calculated from the transactions, so deleting or
  correcting an entry automatically fixes the balance.

### Growth level

The highest level whose `min_lifetime_credits` is ≤ the student's lifetime
credits — but never below the student's **level floor** (migration 0017).
Recalculated every time, so changing the table never loses data.

- `growth_level_floors` (user_id, level, credits, set_at): the level a
  student had when the level table was made harder, and their lifetime
  credits at that moment (the progress bar to the next level starts there).
  Only ever raised. Saved for everyone by `_raise_growth_floors()` just
  before Admin → Growth levels saves new numbers, and once by 0017 before it
  doubled every level. No table access for users.
- `growth_for_user(user, credits)` = `growth_for_credits(credits)` with the
  floor applied (capped at the top level if levels were removed). Used by
  My Page, the public profile, admin and teacher student pages, the
  teacher's class list and referrals.
- `platform_settings.growth_levels_doubled_at`: when 0017 doubled the
  levels (so running the file again does not double them again).

### Meeting rooms (migration 0020)

- `meeting_rooms` (title ≤80, description ≤500, `audience_roles` = role keys,
  live; status `open` / `closed`; created_by/at, closed_by/at, `exported_at`
  = when the PDF of the closed room was downloaded).
- `meeting_room_people` (room, user): people added by name.
- `meeting_messages` (room, user, username + role kept for the PDF, body
  1–1,000 characters, created_at).
- `meeting_reads` (room, user, last_read_id): for the red number.
- No table access for users. Who is in a room (`_meeting_can_join`): active
  admins, people with one of its roles, people added by name. Members see a
  room only while it is open; admins always.
- Member functions: `my_meeting_rooms()`, `meeting_room(room, after)` (latest
  300 or only newer than `after`), `send_meeting_message(room, body)` (20 a
  minute, 5,000 per room), `mark_meeting_read(room, last)`,
  `my_meeting_counts()` ({rooms, unread} for the header).
- Admin functions: `admin_find_people(q)`, `admin_meeting_rooms()`,
  `admin_get_meeting_room(room)`, `admin_save_meeting_room(id, title,
  description, roles, usernames)` (30 open rooms, 500 named people),
  `admin_close_meeting_room`, `admin_reopen_meeting_room`,
  `admin_meeting_transcript` (everything for the PDF),
  `admin_mark_meeting_exported` (closed rooms), `admin_erase_meeting_room`
  (closed + PDF downloaded; deletes room, people, messages, read marks; logs
  `meeting_room_erased` with counts only), `admin_delete_meeting_message`.
  Every admin action is in the Admin Log (`meeting_room_*`).

### Kanji Fishing (migration 0022)

- `fishing_games` (user, level N5 / N4, `words` served `[{id, golden}]`,
  started_at, finished_at, score, caught, missed, wrong, best_combo, credits).
  No table access for users.
- `credit_transactions.kind` may now also be `game` (source `fishing:<game>`,
  one per game).
- Functions: `start_fishing(level)` (40 random active kanji `reading`
  questions with near-miss readings, ~1 in 7 golden, plus a pool of readings),
  `finish_fishing(game, events)` (events in order `{q, r: c|m|w}`; 50 s after
  the start at the earliest; 10 + 2 × combo (max +10) per fish, golden ×3, each
  word once; 1 credit per fish up to 10 a Japan day), `fishing_overview(level)`
  (best, this week's best and rank, credits today, top 10). Internal:
  `_fishing_week_start`, `_fishing_credits_today`, `_fishing_week_board`.

### Kanji Fishing new rules (migration 0023)

(0024 fixes `admin_set_fishing_auto_approve`: on Supabase every UPDATE /
DELETE called from the website needs a WHERE — single-row tables use
`where id`, "all rows" uses `where true`. The database tests check every
function for this.)

- `platform_settings`: `fishing_auto_approve` (default off), `fishing_min_level`
  (default 5), `fishing_cost` (default 10).
- `fishing_games`: level may now be `ALL` (new rounds); new `total_kg`, `cost`.
  `words` served `[{id, golden, kg, level}]`.
- `fishing_access` (user, status pending / approved / declined, requested_at,
  decided_at, decided_by) and `fishing_catches` (the storage: user, game,
  question, word, reading, level N5–N1, kg, golden, caught_at). No table
  access for users.
- Functions: `fishing_status()` (access: admin / open / approved / pending /
  declined / none / locked; level, min_level, cost, balance, storage, this
  week's kg and rank, top 10), `request_fishing_access()`,
  `start_fishing_round()` (checks access + credits; 40 random kanji `reading`
  questions N5–N1, ~1 in 8 golden, kg by level; charges `-cost` spendable as
  kind `game`, key `fishing-cost:<game>`), `finish_fishing_round(game, events)`
  (events `{q, r: c|m|w}`; not before 60 − 3 × wrong − 10 seconds; each word
  once; at most one fish a second; saves catches; returns kg, heaviest,
  record, week kg, rank, balance), `my_fish_storage(limit, offset)`.
  Admin: `admin_fishing_overview()`, `admin_set_fishing_auto_approve(on)`,
  `admin_decide_fishing(username, approve)` (logged `fishing_auto_approve`,
  `fishing_approved`, `fishing_declined`). Internal: `_fishing_access`,
  `_fishing_kg`, `_fishing_kg_board`.
- The 0022 functions `start_fishing`, `finish_fishing`, `fishing_overview` are
  no longer callable by users (kept for history).

### Kanji Fishing passes (migration 0025)

- `fishing_passes` (user primary key, `until`, given_by, given_at): an admin's
  pass lets someone play until `until`, even below the level. One row per
  person (a new pass replaces the old end). No table access for users.
- `_fishing_access` returns `approved` while a pass is running (after the admin
  check), so the round functions need no change. `fishing_status()` adds
  `pass_until` (null = no running pass). `admin_fishing_overview()` adds
  `passes` (running passes: username, name, role, level, until, given_at,
  given_by username, fish, kg; soonest end first).
- Admin: `admin_give_fishing_pass(username, until)` (until in the future, at
  most 366 days ahead; logged `fishing_pass_given` with until; answers a
  waiting request), `admin_end_fishing_pass(username)` (logged
  `fishing_pass_ended`).
- "Ask for a pass": `fishing_pass_requests` (user primary key, status pending /
  given / declined, requested_at, decided_at, decided_by; no user access).
  `request_fishing_pass()` (only when locked by level; `fishing_pass_wait` for a
  day after a decline), `admin_decline_fishing_pass(username)` (logged
  `fishing_pass_declined`). `fishing_status()` adds `pass_request`
  ({status: pending} or {status: declined, ask_after}); the overview adds
  `pass_requests` (waiting ones, oldest first).

### Notifications (migration 0026)

- `notifications` (id, user, kind, actor = who it is about, data jsonb,
  created_at; index user + time) and `notification_seen` (user, seen_at = last
  visit of the page). `platform_settings.notifications_since` = install time
  (before someone's first visit, only later things count as new). No table
  access for users.
- Saved by triggers on existing tables (no existing function changed):
  `fishing_access` (asked → every active admin `fishing_play_request`; yes / no
  → `fishing_play_approved` / `_declined`), `fishing_pass_requests`
  (`fishing_pass_request` → admins, `fishing_pass_declined`), `fishing_passes`
  (`fishing_pass_given` with until, `fishing_pass_ended` when ended early),
  `friendships` (`friend_request`, `friend_accepted`; a request taken back
  deletes its notification), `credit_transactions` (`level_up` with level,
  name, fishing = just reached the Kanji Fishing level), `badge_awards`
  (`badge`, not silent / `_baseline`). Every trigger ignores its own errors.
- Read directly (not saved): published events for me (`event`, at = later of
  publish and creation time), open meeting rooms I am in by role or name and
  didn't make (`meeting`), `fishing_pass_ending` one day before a pass longer
  than a day ends.
- Functions: `my_notification_count()` (bell; 0 for suspended / logged out),
  `my_notifications(limit)` → {seen_at, items: [{id, kind, at, actor username,
  data, new}]} (last 60 days, newest first, max 100), `mark_notifications_seen()`.
  Internal: `_notify`, `_notify_admins`, `_notification_items`,
  `_notifications_seen_at`, `_tg_notify_*`.

### "Welcome to Gakuzen" every 3 hours (migration 0028)

- `welcome_seen` (user_id → profiles, deleted with the account; seen_at): when
  the account last saw the dashboard's welcome animation. No table access for
  users.
- `mark_welcome_seen()` → true (and saves the time) only if the account has
  not seen it in the last 3 hours, so only one page view on one device plays
  it. Suspended accounts get `account_suspended`. Blocked during View As.

### Aquarium (migration 0030)

- `aquarium_fish` (id, user_id, catch_id → fishing_catches, unique, set null
  if the catch is removed; word, reading, level, kg, golden copied from the
  catch; feeds, added_at, last_fed_at, fed_until). A fish is alive while
  `fed_until > now()`; dead fish are kept. No table access for users.
- `platform_settings.aquarium_fish_cost` (default 200), `aquarium_feed_cost`
  (3), `aquarium_feed_hours` (24), `aquarium_max_hours` (168).
- Credit kind `aquarium` in `credit_transactions` (spendable only).
- `my_aquarium()` → settings, balance, fish, up to 60 caught fish not yet added.
- `aquarium_add_fish(catch)` / `aquarium_feed(fish)` → own fish only; errors
  `aquarium_fish_not_found`, `aquarium_already_added`, `aquarium_fish_dead`,
  `aquarium_fish_full`, `aquarium_not_enough_credits`.
- `get_aquarium(username)` → living fish (with hours left), dead count; any
  logged-in user (like the profile). Null for unknown / suspended accounts.
- `admin_aquarium_overview()`, `admin_set_aquarium_settings(fish, feed,
  hours, max)` — admins only; logged as `aquarium_settings`.

### Kanji Fishing battle (migration 0032)

- `fishing_battles`: one row per invite or battle. It holds:
  - who invited whom, at which level;
  - status: invited, declined, expired, cancelled, playing, finished;
  - the 40 kanji;
  - the kanji now in the pond (`idx`, since when);
  - per player: last contact, "wrong fish" pause, kg and fish;
  - the result (win / draw / forfeit) and the winner.
- `fishing_battle_catches`: one row per caught kanji (battle, idx is the
  primary key, so only the first catch counts). The fish also go to
  `fishing_catches` (the storage).
- No table access for users. Functions: `battle_friends`, `battle_invite`,
  `my_battle_invite`, `battle_respond`, `battle_state`, `battle_catch`,
  `battle_wrong`, `battle_quit`, `my_battles`, and the admin-only
  `admin_battle_suspects(days)`.
- Each player pays `platform_settings.fishing_cost` (credit kind `game`)
  when the battle starts.

### Kanji Fishing: game over + match results (migration 0033)

- No new tables. `finish_fishing_round` (normal rounds only) now stops at
  the 2nd wrong fish: anything sent after it is ignored, `wrong` is at most
  2, a round ended by 2 wrong fish may finish early, and it returns
  `game_over`.
- `admin_fishing_results(kind, search, limit, offset)` (admins only): every
  finished round (`fishing_games`) and battle (`fishing_battles`), newest
  first, with players, fish, kg, wrong fish, credits paid and the result.
  `kind` is `all`, `round` or `battle`; `search` is part of a username.

### Aquarium decorations (migration 0040)

- `aquarium_decor_items (key, kind, price, active, sort)`: the shop (25
  items). `kind` is the spot it fits: background, sand, center, side (left
  or right), corner, diver, equipment.
- `aquarium_decor_owned (user_id, item_key, price, bought_at, last_used_day)` and
  `aquarium_decor_placed (user_id, spot, item_key)` (one item per spot, an
  item in one spot). No direct access (RLS on).
- `my_aquarium_decor()`, `aquarium_buy_decor(key)` (credit kind `aquarium`,
  key `aquarium-decor:<user>:<item>`, spendable only; auto-placed in a free
  spot), `aquarium_place_decor(spot, key|null)`, `get_aquarium_decor(username)`,
  `aquarium_feed_all()` (diver; uses `aquarium_feed` for each hungry fish),
  `admin_aquarium_decor()`, `admin_set_decor(key, price, active)` (logged as
  `aquarium_decor_item`).
- Helpful items: `_decor_on(user, key)`, `_aquarium_settings_for(user)`
  (settings with bubbler / filter / feeding ring / thermometer applied; used
  by `my_aquarium` and `aquarium_feed`, both redefined here),
  `aquarium_auto_feed()` (once a Japan day; +4 h to the hungriest live fish),
  `aquarium_feed_species` redefined (snail: every 5th feed counts twice).

**Country flag (migration 0042):** kind and spot `flag` (one item,
`country_flag`, price 0, its own spot). Buying needs a country in
Settings (`decor_no_country`). The tank data gets `country` (the owner's
country code, only while the flag is in the tank) and the shop gets
`my_country`.

### Daily goals (migration 0039)

- `daily_goals (user_id, day)`: one row per student per Japan day with
  `popup_shown_at`, `hidden_at`, `claimed_at`. No direct access (RLS on).
- `my_daily_goals()` (read only, allowed in View As): quiz answers today,
  flashcards today, fishing round today (only when `_fishing_access` allows
  and today is an open fishing day), the hungriest fish under 12 h, `left`,
  `reward` (5), `claimed`, `hidden`, `popup_due`.
- `daily_goals_mark_shown()` (true once a day), `daily_goals_hide()`,
  `daily_goals_claim()` (+5 spendable and lifetime, credit kind
  `daily_goals`, key `daily-goals:<user>:<day>`).

### Selling aquarium fish (migration 0038)

- `platform_settings.aquarium_sell_prices` (jsonb: `N5`…`N1`, `common`…
  `legendary`), `aquarium_sell_golden_x` (1–10), `aquarium_sell_per_day`
  (0–100, 0 = off).
- `aquarium_fish.sold_at`, `sold_price` and `aquarium_species.sold_at`,
  `sold_price`: a sold row stays (history) and is left out of the tank, the
  memorial, profiles and admin counts. A sold fish's `fed_until` is set to
  the sale time. `aquarium_species` allows one unsold row per species
  (partial unique index `aquarium_species_one_in_tank`); a species can be
  added again only from another catch.
- `aquarium_sell_fish(id)`, `aquarium_sell_species(id)` (owner only, 3 a
  Japan day, credit transaction kind `aquarium`, key `aquarium-sell:…`,
  spendable only), `admin_set_aquarium_sell(prices, golden_x, per_day)`
  (logged as `aquarium_sell_settings`). Activity feed event `aquarium_sold`.

### Admin fishing leaderboard & activity (migration 0037)

- No tables. Two read-only functions, admins only (`require_admin`).
- `admin_fishing_leaderboard(mode, period, sort, limit)`: `solo` from
  finished `fishing_games` (+ `fishing_catches` with a `game_id` for golden
  and biggest fish) or `battle` from finished `fishing_battles` (+
  `fishing_battle_catches`); `week` (Japan Monday), `month` (Japan) or `all`.
- `admin_fishing_activity(type, search, days, limit, offset)`: events
  `round`, `record`, `golden`, `battle`, `battle_off`, `species`,
  `aquarium_add`, `aquarium_feed` (credit history), `aquarium_died`,
  `pass_ask`, `pass_given`; groups all / solo / battle / golden / species /
  aquarium / pass; returns `total`, `counts`, `list`.

### Kanji Fishing open days (migration 0036)

- `platform_settings.fishing_days_on` (default on), `fishing_days` (ISO
  days, 1 = Monday … 7 = Sunday; default Saturday + Sunday),
  `fishing_open_from` / `fishing_open_to` (both empty = all day). Japan time.
- `_fishing_window(at)` (open now, next opening, closing time),
  `_fishing_require_open(user)` (raises `fishing_closed` for students;
  teachers and admins pass), `fishing_schedule()` (for the page; `staff`,
  `open_for_me`), admin `admin_set_fishing_schedule(on, days, from, to)`
  (logged as `fishing_schedule`).
- `start_fishing_round`, `battle_invite` and `battle_respond` (accepting)
  check the open days first; otherwise unchanged.

### Event creatures in the aquarium (migration 0035)

- `aquarium_species` (user, species, `feeds` 0–30, `added_at`,
  `last_fed_at`; one per user per species). No direct user access. Never
  die (no time limit).
- `my_aquarium_species()` → `tank` (my creatures, `fed_today`) and
  `can_add` (caught species not in the tank, rarest first);
  `aquarium_add_species(species)` (free; must have caught it);
  `aquarium_feed_species(id)` (free; once per Japan day; up to 30);
  `get_aquarium_species(username)` (profile: species + feeds only).

### Special event species (migration 0034)

- `species` (library: `name_en` unique, `name_ja`, `kind`
  fish/eel/crab/jelly/glide/shell/gadget, `rarity`
  common/rare/epic/legendary, `image` = `/species/NNN.png` or an https link
  from the `species-images` bucket, `hidden`). 100 seeded.
- `species_events` (title, message, `starts_at`, `ends_at`, `mode`
  off/test/live) and `species_event_items` (per species: `one_in`,
  `total_limit`, `per_player`, `who` all/level/class + `min_level` /
  `class_id`, `question_level`, `places` solo/battle/both, `bonus_credits`,
  `notify` — legendary only).
- `species_spawns` (one per user per round; status
  none/waiting/asked/caught/escaped, the bonus question) and
  `species_catches` (one per spawn, credits given). No direct user access.
- Player functions: `species_roll(place, round)`, `species_tap(spawn)`
  (10 s question, answer not sent), `species_answer(spawn, choice)`
  (13 s server limit; limits re-checked; credits kind `species`;
  legendary 🔔 `species_legendary` to all active users),
  `my_species_events()`, `my_species_collection()`.
- Admin functions: `admin_species_list`, `admin_save_species`,
  `admin_species_events`, `admin_save_species_event`,
  `admin_delete_species_event` (refused once there are catches),
  `admin_species_event_catches`.

### More badges (migration 0031)

- `get_badge_extras(username)` → read-only numbers for My Page badges:
  `fish {count, kg, golden, top_weeks}`, `aquarium {added, strongest,
  longest_days, most_alive}`, `friends`, `cards {reviewed, best_streak}`.
  `top_weeks` = Japan weeks (from Monday) in which the student caught the
  most kg among active students shown in Community (plus themself). Any
  logged-in user (like the profile); null for unknown / suspended accounts.
  No new tables; changes no data.

### Welcome Animation settings (migration 0029)

- `platform_settings.welcome_enabled` (default on), `welcome_seconds`
  (2–10, default 4), `welcome_every_hours` (1–168, default 3). Readable by
  logged-in users (the dashboard reads the length).
- `mark_welcome_seen()` now uses them: false when turned off (nothing
  saved), otherwise true at most once every `welcome_every_hours`.
- `admin_set_welcome_settings(enabled, seconds, every_hours)` — admins only;
  `invalid_request` outside the limits; logged as `welcome_settings`.

### Contact messages (migration 0027)

- `contact_messages` (id, user_id = the account when logged in (set null if
  the account is deleted), name ≤ 80, email ≤ 200, topic question / problem /
  school / partnership / other, message 10–3000, lang en / ja / ne, status new /
  done, created_at, done_at, done_by). No table access for users.
- `send_contact_message(name, email, topic, message, lang)` — anyone (visitors
  too); trims and checks (`contact_invalid_name`, `contact_invalid_email`,
  `contact_message_length`, `invalid_request`); limits: 3 an hour per email or
  account, 30 in 10 minutes for the whole site (`contact_too_many`); notifies
  every admin (`contact_message` with id, name, topic).
- Admin: `admin_contact_messages(status)` → {counts {new, done, all}, items
  (newest first, max 200, with username / role / done_by)};
  `admin_set_contact_status(id, 'new'|'done')` and
  `admin_delete_contact_message(id)` — both logged (`contact_message_done`,
  `contact_message_reopened`, `contact_message_deleted` without the text).

### Meeting room members (migration 0021)

`meeting_room_members(room)` → {total, online, members: [{username, role,
online, me}]} for anyone who may read the room (members while open, admins
always). Online = `user_presence.last_seen_at` in the last 5 minutes and
`show_in_community`. Online first, then admin / teacher / other / student, by
username; at most 300 names. No real names or emails.

### Friends (migration 0019)

- `friendships` (requester, addressee, status `pending` / `accepted` /
  `declined`, created_at, responded_at): one row per pair (unique on the
  pair, either direction). Declined rows stay so the sender keeps seeing
  "Request sent" (silent) and can't send again; if the other person later
  adds them, it becomes `accepted`. No table access for users.
- `profiles.allow_friend_requests` (default true).
- Functions: `search_people(q)` (3–30 letters, max 20, only username /
  country / level / relation; hides suspended people and those who turned
  requests off), `friend_status(username)`, `send_friend_request(username)`
  (20 a Japan day, 300 friends), `respond_friend_request(username, accept)`,
  `cancel_friend_request`, `remove_friend`, `my_friends()` (friends with
  level, streak, studied_today, last_active; received; sent),
  `friend_request_count()`, `set_allow_friend_requests(bool)`. Helpers
  `_friend_relation`, `_study_streak`, `_friend_card`, `_active_user_id`
  are internal.

### Badges on the Home card (migration 0018)

`my_badges()` returns the signed-in student's own rows of `badge_awards`
(badge and date won, newest first, never the `_baseline` marker). Students
still cannot read `badge_awards` itself.

### Teachers

`profiles.role` can be `student`, `teacher` or `admin`. The helper
`teaches(student)` is true only for an active teacher who has that student
in one of their classes; Row Level Security uses it to let teachers **read**
those students' profiles, quiz sessions, answered questions and notebook
entries. Teachers never get write access, and never see
`credit_transactions` rows (balance and level come from
`teacher_get_student` / `teacher_class_students`).

### Events & Announcements

"Everyone" means every active account except admins (students and
teachers). Teachers can only send `announcement`s, only to their own
classes or students in them, with no image or prize (`save_event` enforces
this). Prizes are given with `admin_award_event_reward`, which writes a
normal `credit_transactions` row (`admin_add`, source `event:<id>`) with an
idempotency key, so each student gets a prize only once. Images are in the
public Storage bucket `event-images`; only admins can upload, replace or
delete them.

### Country and referrals

`profiles.country_code` (ISO code, references `countries`) is saved from
the sign-up form (`handle_new_user` reads `country_code` from the sign-up
data; unknown codes are ignored) or later with `set_my_country`.
`profiles.referral_code` is 8 random characters (no 0/O/1/I), unique,
created for every account and protected by a trigger so it can't change.
At sign-up, `handle_new_user` also reads `referral_code` / `referral_via`
and inserts the `referrals` row if the code belongs to someone else.
Totals count only accounts with a confirmed email; Referral Impact is the
sum of the referred people's **current** growth levels (calculated each
time from lifetime credits and the level floor, so it follows increases).

### Dashboards: Online now and People (migration 0016)

- `user_presence` (user_id, last_seen_at): the last time a person had a page
  open; written by `touch_presence()` (at most every 30 seconds). "Online
  now" = seen in the last 5 minutes. No table access for users.
- Boxes now: numbers, online, live, people, accuracy, comeback, countries,
  top, attention, bank, credits*, adminlog* (Questions to check, Goal level
  and Day by day removed; old saved ticks for them are ignored).
- `staff_people(p_tab 'all' or a role, p_q, p_offset, p_view_as)`: counts per
  role, the matching people (username, name, role, status, country, joined,
  last seen, finished quizzes), 20 at a time, most recently seen first.
  Same people rule as the dashboard; only for roles with the People box.
- Students with `profiles.show_in_community = false` ("Show me in Live
  Activity…" unticked) are counted but not listed by name in Live activity,
  Top students and Online now.

### Staff dashboards (migration 0015)

- `role_dashboard_widgets` (role_key → roles, widget, enabled, updated_at/by):
  the ticks from Admin → Dashboard settings. Boxes: numbers, live, accuracy,
  questions, comeback, countries, goals, top, attention, charts, bank,
  credits*, adminlog* (* admin only, refused for other roles). With no row
  saved: admin sees all, teacher all except bank/credits/adminlog, roles
  added later nothing. Students never get a dashboard. No table access for
  users.
- `staff_dashboard(p_days, p_view_as)` → JSON with only the allowed boxes.
  Admin: everyone. Any other role: only students in classes where
  `classes.teacher_id` is the caller. `p_view_as` (admins only) shows that
  role's boxes, counted from the admin's own classes. Every list of people
  includes `role` and `role_name`.
- `staff_activity(p_days 1/7/30, p_kind, p_before, p_view_as)`: the
  "See all" page of Live activity — 50 at a time, newest first, same people
  rule; only for roles whose dashboard has the Live box. Both use the
  internal `_staff_live(...)` (not callable by users).
- `admin_dashboard_settings()`, `admin_set_dashboard_widgets(jsonb)`
  (logged as `dashboard_settings`).
- `badge_awards.silent`: badges recorded at an account's first check
  (accounts older than 0014) — not counted as "won".
- New indexes: quiz_answers(answered_at), credit_transactions(created_at),
  badge_awards(earned_at), flashcard_progress(last_reviewed_at),
  profiles(created_at).

### Badges won (migration 0014)

- `badge_awards` (user, badge_id e.g. `quiz-1` / `star-N3`, earned_at): which
  badges a student has been congratulated for, and when they were first won.
  Badges themselves are still calculated by the app (`lib/badges.ts`). A
  `_baseline` row marks an account that existed when 0014 was installed:
  its first check records its badges without a pop-up. No table access for
  users: only `claim_badges(text[])` → the ids not seen before (each once,
  even with two tabs open).

### Flashcards (migration 0013)

- `questions.flashcard text[]` — a **generated** column (filled by the
  database, never written by the app): for kanji and vocabulary questions,
  `{word, reading, meaning, example sentence, its English}` read from the
  explanation's last line "word（reading）— meaning" (example only for
  vocabulary sentence questions); null otherwise. Indexed with category,
  level and word. Made by `_flashcard_parse(text)`.
- View `flashcard_cards` (key `deck:level:word`, e.g. `vocabulary:N5:学校`,
  deck, level, word, reading, meaning, question_ids, example): one card per
  word, level and type, active questions only. No direct access for users.
- `flashcard_progress` (user, card_key, box 0–5, due_at, reviews, lapses,
  last_result, last_reviewed_at) and `flashcard_days` (user, Japan day,
  cards). No table access for users: only functions —
  `my_flashcards(level, deck, mode 'study'|'difficult')` (words missed in a
  quiz since the last review, then due cards, then up to 10 new; 20 cards),
  `flashcard_answer(key, known)` (box +1 → back after 1/3/7/14/30 days, or
  back to the start; adds 1 to today's cards), `my_flashcard_summary()`.
  "Difficult" = wrong 2+ times and box below 3.
- `get_profile_activity` now also counts a day with 10+ flashcards as a study
  day for the streak. Flashcards give no credits.

### Ikouzen (migration 0050)

- `ikouzen_settings` (one row): bcrypt hash of the shared password.
- `ikouzen_members`: people who entered the password (admins don't need to).
- `ikouzen_attempts`: wrong tries; 10 in an hour → wait.
- `ikouzen_profiles`: each person's private home area (town name, lat/lon,
  JMA office + area code for warnings, climate zone, up to 3 favourite
  places as JSON).
- All four tables are closed; only functions read/write them:
  `ikouzen_status`, `ikouzen_unlock`, `ikouzen_save_home`, `admin_ikouzen`,
  `admin_set_ikouzen_password`, `admin_remove_ikouzen_member`.

### Ikouzen part 2 (migration 0051) and part 3 (migration 0052)

- `ikouzen_items` (user, kind event/offer, title, starts, ends?, at_time?,
  place?, link? http(s), note?): max 100 upcoming; past ones hidden/deleted.
- `ikouzen_saved` (user + OpenStreetMap key like `n123`, name, kind, lat/lon): ♡ places, max 200.
- `ikouzen_plan` (user, day, at_time?, title, lat/lon?): day plan, max 60 upcoming.
- `ikouzen_vegs` (user, name, type leafy/fruit/root/bean/herb, pic, sow/plant/harvest
  smallint[] months, depth?, space?, days?, about?, tips?): "Add a vegetable", max 50.
- `ikouzen_beds` (user, veg (built-in id) or my_veg (→ ikouzen_vegs, cascade), how sow/plant,
  started, place?): what is growing, max 60. Reminders are worked out in the app.
- All closed tables, private to each member (admins cannot read others' rows);
  only the `ikouzen_*` functions read/write them, and they need Ikouzen access.

### Ikouzen album (migration 0053)

- `ikouzen_photos` (id uuid made by the app, user, cat onsen/park/food/
  festival/drive/garden/other, place? ≤60, note? ≤300, taken date, w/h,
  bytes ≤2 MB, created_at): max 3,000 per person. Closed table; functions
  `ikouzen_album()` (newest first + total bytes), `ikouzen_add_photo`,
  `ikouzen_edit_photo`, `ikouzen_delete_photo` (returns the file path).
- Storage bucket `ikouzen-photos` (private, JPG, 2 MB): files
  `user-id/photo-id.jpg` and `user-id/photo-id_t.jpg` (thumbnail). Policies
  let each person read/add/delete only their own folder, only with Ikouzen
  access. The app shows photos with signed links that last 1 hour.

### Japanese Zero Course (migration 0055)

- `profiles.start_path`: null (account made before the course; counts as
  JLPT), `zero` (new to Japanese) or `jlpt`. Set from the sign-up choice
  (`handle_new_user` reads `start_path` from the sign-up data; anything else
  → null) and changed with `set_start_path(p_path)` (Settings).
- `zero_settings` (one row): `enabled`, `max_lesson` (21 in 0055, 50 from 0056), credits for a
  lesson / review test / graduation (0–1000).
- `zero_progress` (user_id, lesson 1–50, best_stars 0–3, tries, passed_at,
  last_at). Closed table.
- `zero_complete(p_lesson, p_correct, p_total)`: total 4–40; passed when at
  most half are wrong; stars 3 = no mistakes, 2 = 1–2 mistakes, 1 = passed;
  refuses lessons that are closed or still locked (the lesson before not
  passed). Credits (kind `zero_course`, key `zero:<user>:<lesson>`) only on
  the first pass. Returns passed, stars, best, first, credits, balance.
- `my_zero_progress()` (settings + own lessons), `teacher_class_zero(class)`
  (own class only), `admin_zero_overview()` (started, graduated, sign-up
  counts, passed/stuck per lesson), `admin_zero_students(search, limit)`,
  `admin_zero_save_settings(enabled, lesson, review, grad)`.
- The lessons themselves (cards, words, memory tricks, quizzes) are in the
  app: `src/lib/zero/kana.ts`, `course.ts`, `items.ts`, `text-en/ja/ne.ts`
  (lessons 1–21) and `text2-en/ja/ne.ts` (lessons 22–50).
- Migration 0056 (part 2): `max_lesson` is 50 (all lessons open), and
  `my_zero_progress()` also returns `passed_on` per lesson (the Japan-time
  date it was first passed; the certificate shows lesson 50's). Badges from
  `get_badge_extras` → `zero`: hira (13), kata (21), kanji (42), grad (50).

### Daily life 日常 (migrations 0058–0061)

- `daily_themes` (10 rows, fixed order): `numbers_time`, `greetings`,
  `factory_safety`, `disaster`, `work_manners`, `health`, `living`,
  `transport`, `food` (`has_quiz` false), `money`.
- `daily_parts` (theme, position, title en/ja/ne) and `daily_items` (part,
  theme, position, `ja`, `kana` (what the voice reads), `meaning_en/ne`,
  `example_ja/en/ne`, `note_en/ne`, `status` draft/published, updated_by).
  Students only ever see **published** items (RLS); admins also see drafts.
  Writes only through admin functions.
- `daily_settings` (one row): credits for a read lesson (2) and a passed
  quiz (5), pass mark 70 %.
- `daily_progress` (user, theme, `read_parts` uuid[], `lesson_done_at`,
  `quiz_best`, `quiz_tries`, `quiz_passed_at`). Own rows / admins.
- `daily_read_part(part)`: marks a published part read; when every
  published part is read → `lesson_done_at` + lesson credits once (kind
  `daily_life`, key `daily:<user>:<theme>:lesson`).
- `daily_quiz_complete(theme, correct, total)`: total 4–30, needs the
  lesson read first, pass at `pass_pct`, credits once (`…:<theme>:quiz`).
- Progress % (`my_daily_progress()`): 50 × parts read / published parts,
  + 50 when the quiz is passed; food: 100 × parts read / published parts.
- Admin: `admin_daily_overview()`, `admin_daily_set_status(ids, status)`,
  `admin_daily_save_item(...)`, `admin_daily_save_settings(...)` (logged).
- 0059 = theme 1 content (9 parts, 125 words), all drafts. Made by
  `node scripts/build-daily-seed.mjs` from `content/daily/numbers_time.json`;
  fixed ids, so running it again never overwrites edits made in Admin.
- 0060 = themes 2–4 content, all drafts: greetings (8 parts, 118 words),
  factory_safety (9 parts, 125 words), disaster (7 parts, 80 words). Made
  the same way from `content/daily/{greetings,factory_safety,disaster}.json`.
- 0061 = themes 5–10 content, all drafts: work_manners (7 parts, 83 words),
  health (6, 89), living (6, 73), transport (5, 62), food (6, 80),
  money (5, 60). Made the same way from `content/daily/*.json`.
- The quiz is made in the app from the published words
  (`src/lib/daily/themes.ts`): meaning, reverse, listening, fill-the-gap.
  The JLPT `questions` table is not used.

### Treasure Hunt save (migration 0054)

- `game_saves` (user_id pk, data jsonb ≤64 KB, updated_at): one solo save per
  player, written by the game (map seed, round, open chests, bag, oni left,
  gates/doors, hearts, coins, hero spot). Closed table; functions
  `game_save(p_data)` (replace), `game_load()` (null = none), `game_clear()`
  ("New game"). Races are never saved.

### Roles, popup announcements, daily bonus pop-up (migration 0012)

- `roles` (key, name, description, sort, built_in): student, teacher, admin.
  `profiles.role` is a foreign key to it (was a fixed check), so a new role
  is a new row. Logged-in users can read it. Used by Popup Announcements
  (audience) and Admin → View As (role list). Permissions for a new role
  still need code (the app and database functions check role names).
- `popup_announcements` (title?, message, link_url?, link_label?,
  audience_roles text[] (null = everyone), display_type `until_closed` |
  `scheduled`, frequency `once` | `every_login`, starts_at/ends_at,
  status `draft` | `published` | `off`) and `popup_receipts`
  (announcement, user, session_key = `once` or the login's session id,
  shown_at / closed_at / clicked_at). No table access for users: only
  functions — `my_popups(p_view_as)`, `popup_mark(id, 'shown'|'closed'|'clicked')`,
  `admin_list_popups()` (with state and reached/closed/clicked/audience
  numbers), `admin_save_popup(id, jsonb)`, `admin_set_popup_status`,
  `admin_delete_popup` (logged in Admin Log). "Every login" uses the
  `session_id` in the Supabase login token (new login = new id).
- `daily_activity.bonus_seen_at` + `mark_daily_bonus_seen()` (true only the
  first time per Japan day); `my_summary` adds `daily_bonus_unseen`. The bonus
  and its amount are unchanged.

### More question formats (migration 0011)

`questions.question_type` may also be `writing` (kanji "which kanji?": the
prompt is hiragana, the choices are kanji). Allowed pairs (checked by the
sheet reader): kanji → `reading` / `writing`; vocabulary → `meaning` /
`blank` ("which word fits?", a sentence with one （　） gap); grammar →
`blank`. `start_quiz` and `start_notebook_quiz` now give **every** `blank`
question (grammar or vocabulary) the level's `grammar_seconds` (the
"Sentence seconds" setting) and all other questions `seconds_per_question`.
Nothing else changed; safe to run twice.

### Grammar (migration 0010)

`questions.category` may be `grammar` (with `question_type = 'blank'`: a
sentence with one （　） gap); `quiz_sessions.category` may be `grammar`.
`start_quiz` gives every question its own `quiz_answers.seconds` — the
level's `grammar_seconds` for grammar questions, `seconds_per_question` for
the rest — and `quiz_current` / `quiz_submit` check the time limit per
question (falling back to the quiz's time for quizzes started before 0010).
`admin_update_quiz_settings` accepts an optional `grammar_seconds`.
`get_profile_extras` also returns `grammar: {quizzes, levels}` for the
grammar badges.

### My Page extras (migration 0009)

New `profiles` columns, all optional and only changed through
`set_my_profile_extras`:

| Column | Meaning |
|---|---|
| `goal_level` | the JLPT level the student is aiming for (N1–N5) |
| `goal_date` | the exam date for that goal (from yesterday up to ~3 years ahead, Japan time) |
| `bio` | "About me", up to 160 characters (spaces tidied) |

Clearing the goal level also clears the date.

## Main functions (called by the website)

Students: `start_quiz(scope, category)`, `start_notebook_quiz()`,
`quiz_current(session)`, `quiz_submit(session, position, action, choice)`,
`notebook_save_from_quiz(session, position)`, `claim_daily_bonus()`,
`my_summary()`, `update_my_settings(...)`, `get_public_profile(username)`,
`get_activity_feed(limit)`, `get_leaderboard(filter, ranking, limit)`.

Before login: `resolve_login_email(username, password)` — returns the email
for a username **only if the password is correct**, so emails can't be
discovered.

Teachers: `teacher_create_class`, `teacher_rename_class`,
`teacher_new_class_code`, `teacher_delete_class`, `teacher_remove_student`,
`teacher_classes`, `teacher_class_info`, `teacher_class_students`,
`teacher_get_student`. Students: `join_class(code)`, `leave_class`,
`my_classes`.

Countdown / country / referrals: `admin_save_jlpt_exam`,
`admin_delete_jlpt_exam`, `set_my_country`, `get_user_country`,
`referral_code_owner(code)` (also before login: checks a code on the
registration page), `my_referral_summary()`, `my_referrals()`,
`admin_referral_users(search, from, to, …)`,
`admin_referral_records(search, from, to, flagged, …)`.
`get_activity_feed` and `get_leaderboard` are teacher/admin only.
My Page: `get_profile_activity(username)` — study days (last 12 weeks),
current/best streak, total study days. `set_my_profile_extras(goal
level, goal date, bio)` saves your own goal and bio (errors
`invalid_goal`, `bio_too_long`).
`get_profile_extras(username)` returns those fields plus answered/correct
counts per JLPT level and for kanji vs vocabulary (normal quizzes only,
Study Notebook practice not counted); nothing for suspended or unknown
accounts.

Events: `save_event(id, fields)` (admins and teachers), `set_event_status`,
`delete_event`, `get_event`, `event_confirmation_status`, `event_counts`,
`admin_list_events(category, status, search)`, `teacher_list_events`,
`admin_award_event_reward(id, usernames, reason)`. Students:
`my_events(view, limit)`, `my_pending_confirmations()`, `confirm_event(id)`.

Admins: `admin_set_role`, `admin_list_classes`, `admin_create_class`,
`admin_class_add_student`, `admin_list_students`, `admin_get_student`,
`admin_set_student_status`, `admin_delete_student`, `admin_adjust_credits`,
`admin_edit_credit_transaction`, `admin_delete_credit_transaction`,
`admin_update_quiz_settings`, `admin_update_credit_rules`,
`admin_preview_growth_levels`, `admin_save_growth_levels`,
`admin_apply_question_import`, `admin_reports`.

## Quiz rules enforced by the database

- Questions are picked at random from active questions of the chosen level
  (any level for All Levels) and category; no repeats in a quiz; option
  order is shuffled per question.
- A question's timer starts when it is first shown and is stored, so
  reloading doesn't reset it. Answers that arrive more than 2 seconds after
  time ran out count as time-outs.
- Questions must be answered in order; a second submission for the same
  question returns the first result and never gives credits twice.
- Starting a new quiz ends any unfinished one; a question that was on
  screen is recorded as a time-out (so leaving can't avoid a penalty).
- Wrong, skipped and timed-out questions are added to the Study Notebook.
  Notebook practice quizzes give no credits and don't appear in the
  activity feed or leaderboard.

## Usernames

`first_last` in lowercase, accents removed, only letters and numbers in
each part. If taken: `first_last1`, `first_last2`, … (smallest free
number). A part that is empty (e.g. a name written only in kanji) is left
out; if both are empty the base is `student`. Simultaneous registrations
are handled with a lock plus a unique constraint.

## Changing the database later

Add a **new** numbered file in `supabase/migrations/` (e.g.
`0003_add_grammar.sql`); never edit a file that has already been run on
the live project. Add matching checks to `supabase/tests/schema_test.sql`.
