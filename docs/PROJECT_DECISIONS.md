# Gakuzen — Project Decisions

This file exists so decisions aren't re-made, or silently guessed at,
every time work resumes — including in a brand-new Claude conversation
that hasn't seen the earlier discussion.

## Confirmed

- **Interface languages:** English (default), Japanese and Nepali, switchable
  in the header (EN / 日本語 / नेपाली) and in Settings. Japanese covers all
  student, teacher and public pages. The admin panel stays in English (owner
  only). Question explanations come from the question bank (English, or
  Nepali where written); there is no Japanese explanation column yet.
- **Teachers (sub-admins):** a "teacher" role that can only **view** the
  students in their own classes: real name, username, email, growth level,
  credit balance, lifetime credits, quiz history with every answer, score
  distribution, JLPT progress and Study Notebook. Teachers can't change any
  student data and can't open the admin panel. They don't see credit
  transaction details.
- **Linking students to teachers:** both — teachers create classes with a
  6-character join code that students enter in Settings → My classes, and
  the admin can add/remove students manually (Admin → Classes). Students
  can leave a class at any time; the join box tells them what the teacher
  will see.
- Only the admin can make someone a teacher (Admin → Students → Role).
- A time-out costs the same credits as a skip (still recorded separately
  as "timed out" in history).
- Credit values per level (correct / wrong / skip) were set by the owner
  in Admin → Credit Settings (Nov 2026). The live values are whatever that
  page shows — they are not written in the code or docs.
- **Grammar (文法) test type** (owner, Nov 2026):
  - **Format:** "fill in the blank" only — one sentence with a gap （　） and four
    choices (like the JLPT 文法形式の判断). No word-order (★) or passage questions yet.
  - **After answering:** the full correct sentence, its English meaning and a
    one-line note on the grammar point (English only, like kanji/vocabulary).
  - **Time:** grammar has its own seconds per level (Admin → Quiz Settings,
    "Grammar seconds", 30 to start). In Mixed quizzes, grammar questions get the
    grammar time and kanji/vocabulary keep theirs (time is stored per question
    and checked on the server).
  - **Credits:** the same per-level rules as kanji and vocabulary.
  - **Badges:** 8 more (30 in total): Grammar Start (first Grammar quiz), Grammar
    Fan (100 grammar answers), Grammar Scholar (500), and a Grammar Star per level
    (50+ grammar answers at that level with 80%+ correct).
  - **Questions:** 300 per level (1,500), all added at once. Written fresh by the
    AI developer (not copied from textbooks or past exams) and checked
    automatically; a Japanese teacher should still review them, especially N2/N1.
  - "Mixed" now means kanji + vocabulary + grammar.
- **More kanji and vocabulary** (owner, Nov 2026): **500 kanji and 500
  vocabulary questions per level** (was 150 each), using two more JLPT-style
  formats (owner chose "Add 2 JLPT-style formats"):
  - Kanji: 250 "reading" (see the kanji, choose the reading) + 250 **"which
    kanji?"** (see the hiragana, choose the kanji — like the JLPT 表記).
  - Vocabulary: 250 "meaning" (choose the English meaning) + 250 **"which
    word fits the sentence?"** (a sentence with a gap — like the JLPT 文脈規定).
  - Sentence questions (grammar and vocabulary) use the longer time; the Admin
    setting is renamed **"Sentence seconds"** (was "Grammar seconds").
  - 3,500 new questions, all added at once, written fresh by the AI developer
    and checked automatically (no wrong choice that is also correct, e.g. no
    other valid spelling or reading of the same word). A Japanese teacher
    should still review them, especially N2/N1.
- **My Page clean-up** (owner, Nov 2026): the Study Calendar is removed (too
  much space; the study history stays in the database). The page is compact
  and shows learning information first: the 4 headline numbers in one row,
  then JLPT progress, then badges. Every badge, collected or not, opens a
  small popup: what it means, how to get it, and progress.
- **Menu button** (owner, Nov 2026): a bright orange button with white
  "MENU" text replaces the three-line icon (translated in Japanese/Nepali:
  メニュー / मेनु). Same menu as before.
- **Logo** (owner, Nov 2026): the owner's logo — open book, cherry blossom,
  rays, 学善, Gakuzen ("crop or do whatever you like"). Developer choices:
  header/footer show the emblem + "Gakuzen" (学善 hidden for logged-in users
  on phones and computers so the buttons fit); the whole logo on the home
  page; tab icon = the cherry blossom; iPhone home-screen icon and the
  link-preview picture use the logo.
- **Start quiz button** (owner, Nov 2026): a red "▶ Start quiz" button left
  of MENU, opening the quiz start screen (JLPT page). Developer choices:
  logged-in users only (visitors have Register / Log in); Japan-flag red so
  it stands apart from the orange MENU; on computers it replaces the "JLPT"
  text link in the top row. Hidden while a quiz is running (owner); back on
  the results page.
- **Popup announcements** (owner, Nov 2026): admins write popups after login
  with optional title and link button (custom button text), for all users
  or chosen roles (dynamic list), shown "once until closed" or time-based
  (start/end, once per user or on every login). Closing is stored per user in
  the database. Kept separate from Events & Announcements (a list with
  confirmations). Developer choices: popups show one at a time, oldest first;
  never during a quiz; after the daily-bonus pop-up; pages on this site open
  in the same tab, other sites in a new tab; "All users" includes staff.
- **Daily bonus pop-up** (owner, Nov 2026): once per Japan calendar day per
  account, remembered in the database (not the browser); the bonus itself
  unchanged.
- **View As** (owner, Nov 2026): admins preview the site as any role in the
  roles table. Developer choices (owner may change): a preview shows the
  admin's own data with the role's screens; everything that writes is
  switched off; admin pages are closed during it; ends with Exit, logout,
  or after 8 hours.
- **Flashcards** (owner, Nov 2026): vocabulary and kanji first (grammar
  cards later); reviewing 10+ cards in a day counts for the 🔥 streak; no
  credits for flashcards. Cards come from the existing questions (word,
  reading, meaning, example sentence when there is one). Developer choices
  (owner may change): "I know it" / "Review again" (two buttons); known cards
  come back after 1, 3, 7, 14, then 30 days; 20 cards per session with up to
  10 new; words missed in a quiz come first; "Difficult words" = missed 2+
  times and not yet learned well; the deck's "known" count = cards whose
  last answer was "I know it"; links on Home, the JLPT page and the desktop header
  (not added as a bottom-tab or MENU tile yet).
- **Badge won pop-up** (owner, Dec 2026): "Congratulations, you won the
  badge" with a "See all my badges" link to the badge section. Developer
  choices: once per badge per account (stored in the database); several
  badges won together share one pop-up; shown on the quiz results screen,
  Home and the Flashcards page, after the daily bonus / level-up; badges
  students already had are not announced; nothing during View As.
- **Admin fishing leaderboard & activity** (owner, Dec 2026): admins only,
  both a leaderboard and an activity feed, each for solo rounds and battles.
  Developer choices: everyone listed (also hidden players), week / month /
  all time, the sorts and feed types listed in CHANGELOG, 30 s refresh.
- **Aquarium guide** (owner, Dec 2026): "the game is a little confusing";
  guided arrows (chosen over a one-pop-up card) from the first catch to
  the first feed. Developer choices: shown while the player never added a
  fish (no migration); Skip is remembered on the phone (localStorage).
- **Home dashboard design A** (owner, Dec 2026): chosen from 4 layouts
  (A compact hero + tiles, B today + swipe cards, C bento, D journey map),
  "a little more animated"; streak, live fishing countdown, highlighted
  badges, friends list with online first and level in brackets, Challenge
  button, Flashcards tile as a book. Leaderboard and the drop-down
  flashcard book were tried and removed by the owner. Developer choices:
  Challenge = fishing battle invite (owner didn't pick; recommended);
  events stay as a list (Notebook took the 4th tile); "Learning sections"
  removed from Home. Later removed by the owner: Today's goal bar and the
  closest-badge ("Almost!") box.
- **Dashboards** (owner, Dec 2026): a "cool", information-dense dashboard
  for admins and teachers; boxes per role chosen with checkboxes in Admin →
  Dashboard settings (recommended option chosen); the role is shown next to
  every username. Developer choices: admins see everyone, every other role
  only the students in classes they teach (enforced in the database);
  credits and admin log are admin-only; defaults admin = all, teacher = all
  but question bank/credits/admin log, new roles = none; periods Today/7/30/
  90 days; refresh every minute; replaces Overview & Reports; the checkboxes
  control what a role can see, not what it can do (permissions come with
  the roles discussion).
- **Dashboards v2** (owner, Dec 2026): removed Questions to check, Goal
  level and Day by day; added Online now (teachers too) and a People list
  with tabs per role and a search bar. Developer choices: "online" = a page
  open in the last 5 minutes (a small signal about once a minute); teachers
  see only their own students in both; the People list links to Admin →
  Students (admins) or the teacher's student page; students who opted out
  of "Show me in Live Activity" are not listed by name in Live activity,
  Top students and Online now (privacy fix), but stay in People (a
  management list like Admin → Students).
- **Furigana** (owner, Dec 2026): N5 students found N5 hard → readings
  above every kanji in all N5 vocabulary questions. Developer choices: also
  on the Japanese answer choices, the filled-in answer and the example
  sentence; shown in quizzes, results, notebook; not on N5 Kanji questions
  (they test the reading), other levels or flashcards (the reading is the
  answer on the back); readings checked by hand, a number next to the gap
  whose reading depends on the answer is left without one.
- **Phone app** (owner, Dec 2026): "make an install app for Android" →
  installable web app (PWA), no app store: install button on Android,
  Safari steps on iPhone, logo icon, full-screen, offline page. Developer
  choices: install card on Home (Not now = 30 days), MENU link, /app page,
  footer link; nothing stored offline except the offline page (no stale
  data). Google Play listing can come later on top of this (Trusted Web
  Activity; $25 developer account).
- **Cash prizes**: discussion started (Dec 2026) — options: contest prizes
  (recommended), effort prize draw, both; converting credits to money not
  recommended. Waiting for the owner's choice; nothing built.
- **More roles** (moderator, sub-admin, support, quality control): the owner
  wants to discuss these later — not decided.
- **Learning system**: investigated in Nov 2026 (`docs/LEARNING_SYSTEM_PLAN.md`).
  Build only from existing data; no invented reading or listening content.
  Order still to be chosen by the owner.
- Name and branding: **Gakuzen (学善)**. The "Manabimori" name from the
  original master prompt is dropped (confirmed by the owner, Nov 2026).
- Stack: Next.js + TypeScript + Tailwind, Supabase (Postgres/Auth/RLS),
  Vercel, GitHub.
- JLPT levels: N1–N5 plus "All Levels"; All Levels draws across levels, a
  specific level never mixes other levels.
- Initial JLPT categories: Vocabulary and Kanji only (grammar added Nov 2026).
- Kanji question format: show the word, choose the correct reading from
  multiple-choice options ("which kanji?" added Nov 2026, see above).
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
- **Levels twice as hard (owner, Dec 2026):** every level needs double the
  lifetime credits (migration 0017). **Nobody goes down** (owner's choice
  over recalculating everyone): each student keeps the level they had and
  climbs again with the doubled numbers. The same protection applies to
  every later change in Admin → Growth levels.
- Admin Question Management only needs to support bulk-updating from one
  external source (format TBD — see Open Decisions), with a diff/preview/
  confirm workflow using stable question IDs. No individual question
  editor, search tool, or per-question deletion UI unless requested.
- Language: English default, Nepali is a toggle for interface text only.
  Japanese question content is never auto-translated; a missing
  translation shows the original rather than a fabrication.

- Events & Announcements (owner, Nov 2026): inside the admin panel
  (megaphone menu item), categories Challenge / Event / Announcement,
  audience everyone / selected classes / selected students, optional
  image and prize, confirmation with the orange "OK, got it" button.
  **All teachers** can send messages (announcements only, no image or
  prize) to their own classes or students in them — never to everyone —
  and see who has pressed OK (確認済み) and who hasn't (まだ). Students see
  up to 3 entries on the dashboard plus "View all".
- Events defaults (proposed, not objected to): prizes are given by the
  admin afterwards with "Give prize" (credits, once per student);
  "Unpublish" = back to Draft; entries move to Past after the end date or
  when marked Completed; dates in Japan time; admin panel stays English,
  student/teacher pages EN/JA/NE.

- Live Activity & Leaderboard (owner, Nov 2026): teachers and admins
  only ("Live Sessions" in the request = this page). Students: no links,
  404 on the page, database refuses the functions. The "show me" opt-out
  in Settings stays (it now hides students from staff).
- Country (owner, Nov 2026): required at registration, searchable list
  with flags and full names; only the user's own flag next to the username
  on the dashboard (never an automatic Japan flag).
- Logged-in visitors (owner, Dec 2026): opening the website, Login or Sign
  up while logged in goes straight to Home (`/dashboard`).
- Friends (owner, Dec 2026): MENU → Friends with tabs Friends / Requests /
  Add friend; username search; "Add friend" on My Page; the list shows flag,
  username, level, 🔥 streak, "studied today" and last active (owner chose
  this over adding a friends ranking, or showing only the level). Defaults
  chosen: search needs 3+ letters and shows username / flag / level only;
  declining is silent; 20 requests a day, 300 friends; Settings → "Allow
  friend requests" (on by default); red number on MENU for new requests.
- Meeting rooms (owner, Dec 2026): admin-only group chats. Only admins create
  and close; members chosen by role and/or people search; chat kept until the
  admin closes it, then a downloadable PDF and the messages are erased from
  the server. Owner's choices: **lock → download PDF → erase** (Erase only
  after the PDF; reopen possible until erased), roles are **live**, **text +
  emoji only**. Defaults chosen: the PDF is made on the admin's device (Japan
  time) and is admin-only; members no longer see a closed room; admins can
  delete single messages and edit people while open; 1,000 characters per
  message, 20 a minute, 5,000 per room, 30 open rooms; one Admin Log line
  stays after erasing (no message text); updates every 3 seconds (no live
  connection service needed); "Meetings" appears in MENU only for people in
  an open room.
- Meeting room members list (owner, Dec 2026): shown to everyone in the
  room, with username, role and an online dot (owner's choices); usernames
  only, never real names; the "show me" opt-out hides the dot. Right-hand
  column on wide screens, "👥 N people" button on phones (default chosen).
- Pull down to reload (owner, Dec 2026): a hard pull at the top of any page
  reloads it — simple, everywhere (owner chose this over app-only with
  exceptions, and over a ↻ button): installed app and browser tabs, also
  during a quiz and while typing. About 160 px of finger travel.
- Loading screen (owner, Dec 2026): logo + sakura petals + "Loading" + a word
  to learn while waiting (owner chose this over a kanji-drawing or a plain
  spinner). Defaults chosen: 30 easy N5 words; after 0.5 s on link changes,
  0.25 s fade-in on first load.
- Kanji Fishing (owner, Dec 2026): a simple game that brings students back.
  Owner's choices: many fish with different readings; a fish that swims away
  = the word is lost; levels N5 and N4 only; 3D, attractive, with sound;
  1 credit per fish up to 10 a day; weekly top 10; fish carry readings.
  Defaults chosen: 60-second rounds, golden fish ×3 (~1 in 7 words), combo
  +2 per fish (up to +10), the round's own Stop button doesn't save; scores
  worked out in the database.
- Kanji Fishing new rules (owner, Dec 2026, replace the first version's
  credits and levels): a round costs 10 spendable credits, taken at Start (no
  refund on Stop; Start off under 10); no credits back — fish go to a fish
  storage and the ranking only; random kanji from all levels N5–N1; weight by
  level (N5 0.5–2 kg, N4 1–4, N3 2–7, N2 4–12, N1 8–25; golden ×2); Top
  Fisherman = most kg this week (Japan week, top 10 + own rank, "show me" off
  hidden); access from level 5 with an admin's approval, or Auto-approve in
  Admin → Kanji Fishing; a wrong fish = −3 seconds + combo reset; a fish that
  escapes = word lost; old rounds and credits kept. Defaults chosen: admins
  always play; golden ~1 in 8; heavier fish drawn bigger; a declined person
  can ask again; min level and cost are settings (no screen yet).
- Kanji Fishing passes (owner, Dec 2026): an admin can let someone play below
  level 5 for a while; the owner chose quick buttons (1 / 7 / 30 days) plus a
  calendar date. Defaults chosen: a pass works like an approval (no asking,
  still 10 credits a round); admin-only; anyone can get one (any role or
  level); a date = until the end of that day, Japan time; at most a year;
  +7 days / End now in the Passes list; a new pass replaces the old end;
  when it ends the normal rule is back and fish/ranking stay; logged.
- Pass requests + notifications (owner, Dec 2026): people below level 5 can
  ask for a pass and the admin gets notified; a notifications tab for
  everyone. Owner's choices: a bell inside the site (no phone lock-screen
  alerts for now); notifications for Kanji Fishing, Friends, Events &
  announcements, Level up & badges, Meeting rooms (added to a room, not every
  message); "Ask for a pass" is just a button (the admin picks the length).
  Defaults chosen: every active admin is notified; ask again a day after a
  decline; 1 / 7 / 30 days buttons on each request (a date via Give a pass);
  opening the page marks all as seen; 60 days shown; reminder one day before a
  pass ends; friend declines stay silent; the bell number is checked again
  when moving between pages (at most every 15 s); phones under 420 px show the
  logo without the word "Gakuzen", under 360 px the bell is only in MENU.
- Contact Us (owner, Dec 2026): a complete, lively, responsive Contact page;
  owner's choice: a form whose messages are **saved in Admin only** (no email
  sending, no extra service; the owner replies from their own Gmail).
  Defaults chosen: no email address shown on the page; topics Question /
  Problem / School / teacher / Partnership / Other; visitors and logged-in
  users can send (name + email filled in when logged in); 10–3000 characters;
  3 an hour per email or account, 30 in 10 minutes site-wide, hidden bot
  field; every admin gets a 🔔; Admin → Messages with New / Done / All, Reply
  by email (mailto), Mark done / new, Delete (logged); quick answers + a
  schools card on the page.
- Notifications popup (owner, Dec 2026): the bell opens a popup over the page
  with a × close button (owner's choice: "Bell opens a popup", not automatic
  pop-ups). Defaults chosen: the MENU tile opens the same popup; newest 20 in
  the popup with "See all →" to the full page; opening the popup marks all as
  seen; closes with ×, a tap outside, Escape or after choosing one.
- Referrals (owner, Nov 2026): for every account; code + link; Total
  Referrals and Referral Impact (sum of current levels); list shows only
  Full Name, Username, Join Date, Current Level (the referrer **does** see
  the full names of the people they invited — mention this in the Privacy
  Policy). No points, rewards or leaderboards. Admin-only global view.
- Defaults chosen for referrals (not specified): only accounts with a
  confirmed email count; a referrer can only be set at registration (not
  added later); an unknown code blocks registration with a message.
- "Please read carefully before answering" (owner, Dec 2026): pop-up when
  a student answers 3 questions in a row, each in under 3 seconds, with at
  least 2 of them wrong (owner chose this over "fast only" and "one very
  fast answer"). Shown after the answer, before the next question; only a
  warning (no credit change); can show again after 3 more rushed answers.
- JLPT countdown: dates and Japan start times are edited in Admin; one
  countdown, which uses the chosen level's start time; estimated dates
  (first Sunday of July/December) only when no future date is saved.

- Privacy Policy + Terms (owner, Dec 2026: "update terms and policy page… do
  not make mistakes"). Written from what the code really does (checked in
  the migrations), in plain language, English / 日本語 / नेपाली. Developer
  choices: no email address on the pages (requests go through the Contact
  page); "Last updated" 7 December 2026; no new rules invented beyond what
  the site already does, except the usual fair-use rules (no cheating, spam,
  bullying, impersonation, hacking, copying the questions) and the usual
  "as is" / changes clauses. **Deliberately left out because only the owner
  can decide them (add later if wanted):** the legal name and country of
  whoever runs Gakuzen, which country's law applies, a fixed minimum age
  (the pages say minors need a parent's or guardian's permission), and
  a set response time for data requests. The texts say Gakuzen is free "at
  the moment" (school billing is still undecided).

- Quiz picker hint + daily welcome (owner, Dec 2026: "make the red one
  disappear and green one animated so that the user will know what to press
  next… also add animated [Welcome to Gakuzen] cool animation for the daily
  login 1 times a day.. 2 sec max"). The orange "choose the test type" bar
  was removed; the four test-type cards hop and glow in turn after a level
  is picked and stop once a type is chosen. Developer choices: the welcome is
  tied to the daily login bonus (same once-per-Japan-day, any-device record,
  no new table), so it shows on the first dashboard visit of the day, just
  before the bonus pop-up. **If an admin sets the daily bonus to 0, the
  welcome does not show either** (say if it should show anyway). Length
  about 1.95 s; tap or Skip ends it; "reduce motion" gets a plain fade.
  Texts: "Welcome to / Let's study today! 🌸", "ようこそ / 今日もいっしょに
  がんばろう！🌸", "स्वागत छ / आज पनि सँगै पढौं! 🌸".
  **Changed (owner, Dec 2026: "make it show 1 time in three hours"):** the
  welcome now plays at most once every 3 hours per account (not per device),
  on the dashboard only, and no longer depends on the daily bonus (so it
  also shows when the bonus is 0). The daily bonus stays once a day; the
  welcome comes first when both are due. The 3 hours are fixed in the
  database function (not an admin setting).
  **Changed again (owner, Dec 2026: "make it for 4 sec.. and make it
  changeable in settings tab"; owner chose "Admin only"):** default length
  4 seconds; Admin → Welcome Animation sets on/off, the length (2–10 s) and
  how often (every 1–168 hours, default 3) for everyone; students cannot
  change it. Developer choices: the longer time is filled with a slower
  opening (up to 1.5×) plus floating logo, falling petals and a repeated
  shine; a Preview button in three languages; "reduce motion" stays a short
  fade (about 1.5 s) whatever the length.

- **Aquarium** (owner, Dec 2026, migration 0030): on My Page, friends can
  see it. Fish come from Kanji Fishing catches (owner chose "C": pick from
  your caught fish), 200 credits each. Feeding is per fish (option C):
  −3 credits, +24 h, strength = number of feeds. Fish die when their time
  runs out, with a countdown shown ("C is ok with time remaining"). Admin
  dashboard for all aquariums, dead fish and the strongest fish; prices
  customizable in the admin panel. Food is tiny hiragana that the fish
  chase; genki fish are fast (owner). Fish are realistic 3D (owner: "make fish more realistic and 3d", chose real 3D, slimmer fish, "make like this … with different designs" from a photo): six designs, one per JLPT level + Golden for golden catches (level mapping is a developer choice). Developer choices: max 7 days of food
  ahead (admin can change, 1–720 h), "Hungry!" under 12 h, a dead fish stays
  in the memorial (it is not deleted), one aquarium fish per caught fish,
  everyone logged in can see the living fish on a profile (like the rest of
  the profile). Next steps agreed: real-time friend battle, then share links.

- **Twice as many badges** (owner, Dec 2026, migration 0031: "add more
  badges in badge section.. double them"; owner approved the list "Yes, this
  list"): 30 new badges — 10 bigger goals for the old series, 6 Kanji
  Fishing, 5 Aquarium, 3 Friends, 3 Flashcards, 3 battle badges (first
  battle, first win, 10 wins) that come with the friend battle. Battle prize
  = badge only (owner chose "A"). Developer choices: the names and emojis;
  Top Fisherman counts any Japan week (Monday–Sunday) in which the student is
  #1 by kg, including the week in progress (a badge, once congratulated,
  stays recorded); hidden students (Community off) are left out of that
  ranking like the Top Fisherman list; "friends" counts accepted friends
  right now; "5 alive at once" looks at the whole history of the aquarium.

- **About page** (owner, Dec 2026): attractive, hooks visitors into
  creating an account or logging in, animations about learning Japanese and
  3D, and good for Google. The owner chose design **A** (a 3D scroll story:
  Fuji + torii + sakura, 学善 stroke by stroke, feature demos, sticky sign-up
  bar) over a mini-quiz. Stroke data from KanjiVG (CC BY-SA 3.0, credited on
  the page). Only true facts on the page (free, 6,500 questions, 60 badges,
  3 languages). Added sitemap.xml and robots.txt; the owner still needs to
  add the site in Google Search Console.
  Studio name (owner, 2026-12-31): the founder note says "Made by
  Threecut Studio" under the founder's name (en/ja/ne; the name itself is
  not translated).
  Also in the footer of every page, next to the copyright line (2026-12-31).
- **Kanji Fishing open days** (owner, Dec 2026, migration 0036): students
  only on Saturday and Sunday, Japan time (the owner chose Japan time over
  each student's own time); teachers and admins always; all controllable in
  Admin → Kanji Fishing (on/off, days, optional hours). Developer choices:
  battles closed too (no new invites/accepts); storage, aquarium and
  collection stay open; a round or battle already started may finish.
- **Event creatures in the aquarium** (owner, Dec 2026, migration 0035):
  feeding is free, once a day per creature (the owner chose this), and
  only makes it grow (full size 2× after 30 feeds); one per species (the
  owner chose this over every catch). Adding is free; they never die.
  Developer choices: "a day" = Japan day (midnight JST); anyone logged in
  can see them on a profile (same as the fish).
- **Special event species** (owner, Dec 2026, migration 0034): events only
  (no tournaments). Caught in Kanji Fishing: the creature swims across, tap →
  10-second bonus kanji question; right = caught + big see-through
  congratulations, wrong = it escapes (no heart lost). Solo clock pauses;
  battles: only that player sees it, clock keeps running. Collection book
  with "???" shadows. Per-species conditions all set in admin (chance,
  total, per player, who, where, bonus credits, 🔔). Advice the owner
  accepted: 10–15 species per event; defaults common 1/5, rare 1/15, epic
  1/40 (total 30), legendary 1/100 (total 5); never pay credits for chances;
  test mode; 🔔 for legendary only; collection rewards later; built in 2
  parts; pictures bundled in the app, new uploads in Supabase storage.
  Part 2 (later): event species in the aquarium free, never die, feeding
  optional (only makes them grow), real movement per kind; 🐠 "View
  aquarium" next to each friend. Developer choices: the "JLPT level"
  condition sets the bonus question's level (solo rounds mix levels); bonus
  credits are spendable only; an event with catches can't be deleted.
- **Kanji Fishing: 2 wrong fish = game over** (owner, Dec 2026, migration
  0033): only in normal rounds, not in battles. The owner chose to keep the
  3-second penalty too: the 1st wrong fish costs a ❤️ and 3 s, the 2nd ends
  the round. Developer choices: fish caught before it still count (kg,
  storage, ranking); a kanji that swims away does not cost a heart.
  The owner asked for a "Last chance" message after the 1st wrong fish that
  fades out without disturbing the game (it does not block taps).
- **Admin → Kanji Fishing → Match results** (owner, Dec 2026, migration
  0033): the owner chose "both" — one list of every finished round and
  battle, newest first, with a Rounds / Battles filter and username search.
- **Kanji Fishing battle** (owner, Dec 2026, migration 0032): a battle in
  Kanji Fishing, not the quiz ("Battle for fishing not quiz").
  - Owner's choices: one shared pond, live; the same price as a normal round,
    with fish going to storage; an invite with a live pop-up (60 s); the
    inviter picks the level; same timer as a normal round; both need Kanji
    Fishing access; a tie is a draw; leaving = losing; badges first battle /
    first win / 10 wins; battle history.
  - Against farming the owner chose only the **suspicious list** in Admin →
    Kanji Fishing (no automatic limits, no cancelling, no blocking).
  - Developer choices: "online" = a page open in the last 2 minutes; a kanji
    swims away after 8 s; a wrong fish stops you for 3 s (the shared clock
    can't lose time for one player); 15 s without contact = left. The
    browser asks for the live state about once a second, and every open page
    checks for invites every 5 s while on screen (no extra service needed).
    The list shows pairs with 3+ battles in 30 days and at least one sign:
    80%+ wins, loser averages under 3 kg, half end by leaving, or 10+
    battles.
- **Selling aquarium fish** (owner, Dec 2026, migration 0038): both kanji
  fish and event creatures can be sold, only from the aquarium (not from
  storage), at most 3 sales a Japan day. Prices the owner approved: N5 100,
  N4 120, N3 150, N2 175, N1 200 (golden × 2); common 200, rare 250, epic
  350, legendary 500. Developer choices: confirm before selling; a sold fish
  is kept as "sold" (not deleted, not in the memorial); each catch can be
  sold once (a creature can come back only from another catch); selling
  credits are spendable only (lifetime/growth unchanged); admins can change
  prices and the limit (0 = off). Kanji fish sell for less than the 200 it
  costs to add one, so buying and selling never makes credits (golden N1 is
  the one exception, +200 once per golden catch).
- **Aquarium decorations** (owner, Dec 2026, migration 0040): fixed spots
  (A): background, sand, left / center / right floor, back corner, plus the
  diver. Decorations only in the first version (plus the diver); the helpful
  items (bubbler, auto-feeder, filter, thermometer, feeding ring, snail) are
  for later. Bought once with credits (spendable only), kept forever; an
  item is in one spot at a time; admins set price and on/off. The diver
  feeds every fish with under 12 h left at the normal price.
  Look (owner chose B, real 3D, then said "decide yourself" with a
  reference photo): the standard tank for everyone became a realistic
  planted tank (deep teal water, light from above, pale sand, driftwood,
  mossy boulders, corals). All decorations are real 3D objects; the torii is
  small; rock-like items (kanji stone, bonsai) stand at the back. The old
  2D pictures are only the fallback for phones without 3D.
  Later the owner said "add all the items": the 6 helpful items were added
  to the same migration with the effects proposed earlier (one equipment
  spot; feeding ring = back corner; snail = side floor; effects only while
  placed).
- **Daily goals reminder** (owner, Dec 2026, migration 0039): a 📋 floating
  button with a red number (style B) and a closable popup. Goals: 10 quiz
  questions answered (correct or wrong; skips and timeouts don't count), 10
  flashcards (same as the streak), 1 Kanji Fishing round or battle (only for
  people who can fish that day). A hungry-fish line under 12 h (not a goal).
  +5 credits once a Japan day when all are done (counts for growth like the
  daily bonus). The popup opens by itself once a day (option B) after the
  other popups; ✕ closes it; "Hide until tomorrow"; hidden during quiz,
  flashcard study and fishing; students only.
- Tank decorations: owner wants them next (plan: shop of ~12 original
  decorations bought with credits; placement question A fixed spots / B free
  drag still open).
- **Admin pages are translated too** (owner, Dec 2026): the Kanji Fishing
  admin pages follow the language picker in en/ja/ne like the rest of the
  site; new admin pages should do the same. Repeated feeds of the same fish
  in a row show as one activity line with ×N.

- **"What's new" announcements with tours** (owner, Dec 2026, migration
  0041): every new feature ships with ready-made DRAFTS (owner chose "A:
  draft, I publish"): an Event/Announcement in English, Japanese and Nepali
  with a picture, plus a popup when useful. Nothing reaches students until an
  admin presses Publish. The first batch covers the last 3 days: aquarium
  decorations, selling fish, daily goals, the new Home and special event
  creatures, plus one "What's new" popup linking to /events. Pictures ship
  with the site in `public/announce/` and are stored as `site/<file>` in
  `events.image_path` (no storage upload). Each of these announcements shows
  students a big "▶ Show me how" button that opens a guided-arrow tour of the
  feature (the same glowing frame + speech bubble as the aquarium guide, with
  Next / Got it / Skip; a tip shows in the middle if the button is not on the
  page, e.g. no fish to sell yet). Tours live in `src/lib/tours.ts`
  (`TOURS`, `EVENT_TOURS` = event id → tour).

- **Country flag, Decorate button, full-screen tank** (owner, Dec 2026,
  migration 0042): a free "My country's flag" decoration in its own spot
  ("🏳️ My flag" tab, first in the shop). It shows the country chosen in
  Settings (no country = link to Settings) and waves in the tank; friends
  see it on the profile tank. The 🎨 Decorate button is a flowing rainbow
  pill with a shine, wiggling brush and sparkle (calm while the shop is
  open; still with "reduce motion"). Tapping any tank (own or a friend's)
  opens it full screen; on an upright phone it is turned sideways to fill
  the screen; "← Back" or Esc closes it; a ⛶ button in the corner does the
  same. Comes with a draft announcement + "flag" tour.

- **Calm fish + unlimited selling** (owner, Dec 2026, migration 0043): fish
  swim slowly and calmly (about a third of the old speed, longer hovering,
  slower turns and tail beats) and use the whole visible tank edge to edge
  (the swim area grows with the screen, also in full screen); event
  creatures move slower and use more of the height; shells and pearls are
  half size. "Sales a day" may be -1 = unlimited (0 = off, 1-100 = limit);
  set to unlimited now. Admin → Aquarium can change it.

- **Phone notifications** (owner chose "C without daily goals", Dec 2026,
  migration 0044): web push to iPhone (after "Add to Home Screen", iOS
  16.4+) and Android. Students turn it on in Settings → Phone
  notifications. Pushes: admin messages (Admin → Phone Notifications;
  everyone / students / only me), friend request + accepted (right away),
  "your fish is hungry" (fish with under 12 hours left; once a Japan day,
  Vercel daily job at 09:00 UTC = 18:00 JST). Keys are made in the admin's
  browser and pasted into Vercel; the database keeps only the public key
  and a fingerprint of the website secret; no Supabase secret key used.

- **Coupon codes** (owner, Dec 2026, migration 0045): Admin → Coupons makes
  8-character codes (Generate or type), with credits and how many people
  can use it; on/off switch. Students: a thin animated "🎟️ Have a code?"
  bar at the bottom of the dashboard opens a popup to type the code (owner,
  2026-12-24: moved out of Settings); once per person; 10 wrong tries an
  hour. Credits are spendable only.
- **Roles/permissions/feature blocks**: designed (5 roles + tick table +
  per-person blocks) but put on hold by the owner (Dec 2026).
- **Testing before merge** (owner, 2026-12-15): every change, however
  small (game-only included), gets the FULL end-to-end suite (all 64
  groups) before it is merged. No "game tests only" shortcut. A failure
  that looks unrelated or random is rerun until it passes (or fixed) —
  never merged around.
- **Game World heroes** (owner, 2026-12-17): 20 heroes in a grown-up
  style (slim, fierce, realistic — no more chibi); the 4 old heroes are
  redrawn. Each hero has its own magic ball, but every ball has the same
  speed, distance and strength (only the effects differ). The picker shows
  all 20 with a live magic preview. The menu is animated, and the game is
  drawn sharp on retina screens.
- **Treasure Hunt save (solo)** (owner, 2026-12-20): saves by itself while
  you play (no save button), on the Gakuzen account (works across iPhone and
  iPad) plus a copy on the device. Start menu: "▶ Continue (Round N)" and
  "✨ New Game" (asks "Start a new game?" first). Comes back to the **exact
  same spot** (bag, open chests, beaten oni, open gates/doors, hearts,
  coins, hero position) and says **"Resumed from your previous session"**.
  Closed mid-boss → the boss fight starts again. Races are never saved.
  One save per player. Migration 0054.
- **Japanese Zero Course** (owner, 2026-12-20): 50 lessons of about
  5 minutes on a path map, taught by **Gakuzen Sensei** (panda in a
  graduation gown, style #11). Parts: hiragana 1–13 (13 = review → Hiragana
  Master), katakana 14–21 (21 = review → Katakana Master), first words
  22–28, numbers & time 29–35, first kanji 36–42 (本, 木 … → Kanji Starter),
  sentences 43–49, 50 graduation (washi certificate + Graduate badge).
  Teaching cards + a quiz; ⭐⭐⭐ 0 mistakes, ⭐⭐ 1–2, ⭐ passed; more than
  half wrong = try again and the next lesson stays locked; replay for stars.
  Voice: the device's Japanese voice (recorded files can be added later).
  Credits first pass only: +2 lesson, +5 review, +20 graduation (admin can
  change). Sign-up asks newbie or JLPT (required; newbie → lesson 1, JLPT →
  dashboard; changeable in Settings; existing users not asked, null = JLPT).
  🌱 MENU tile + dashboard card. Teachers see their own class (read-only);
  admin sees everyone, an overview, an on/off switch and credit amounts.
  Built in 2 PRs: PR 1 = system + lessons 1–21 + 2 badges (migration 0055);
  PR 2 = lessons 22–50, certificate, Kanji Starter + Graduate badges.
  Decided while building: the score is counted in the browser and checked by
  the database (low stakes: credits only once); lessons beyond 21 show
  "Coming soon"; a lesson's quiz is made fresh each try.
  Part 2 (2026-12-21), decided while building: about 40 first kanji
  (numbers, money, the week, nature, people/body, size/place); sentences are
  shown with small spaces between words (a note says real Japanese has
  none); particles are written 〜は・〜を… in word lists so they are not mixed
  up with numbers (に = 2); wrong answers never share a meaning or sound with
  the right one; the graduation test is 30 questions (6 kana, 8 words and
  numbers, 8 kanji, 8 sentences); the certificate is drawn in the browser
  (1200×1600 picture: name = first + last name, else the username; date =
  the day lesson 50 was first passed) and saved with the phone's share
  menu or as a download.
- **How Claude works with the owner** (owner, 2026-12-21): Claude decides
  design and product details itself and only asks the owner at critical
  moments (money, deleting or changing real data, running SQL in Supabase,
  merging/deploying to the live site, legal or safety risk). Merging still
  waits for the owner's "merge".
- **JLPT application guide** (owner spec, 2026-12-21): a "📝 How to apply"
  button next to the JLPT countdown (dashboard + JLPT page) opens
  `/jlpt/apply` with two tabs: **In Japan** (7 steps for MyJLPT) and
  **Outside Japan** (4 steps: find the local organiser on jlpt.jp, ask them
  the dates/fee). The steps are fixed text; the numbers that change every
  exam (application period, fee in yen, voucher arrival, results date, a
  note) are saved per exam in Admin → JLPT Exam Dates (migration 0057) and
  show "Not announced yet — check the official site" when empty. Always ends
  with "this can change, check the official site" + links (jlpt.jp,
  MyJLPT). No country-specific (e.g. Nepal) numbers are written, because
  they could not be checked. Decided by Claude: application status line
  (opens on / open now / closed); numbers are for Japan only.
- **Daily life section (日常)** (owner spec + answers, 2026-12-21): for
  JLPT learners and for foreign workers (特定技能・育成就労, especially
  factories). Theme cards in a 3-column animated grid with a progress %.
  Each theme = a lesson (explanations + example sentences with voice, a
  "hide the text, just listen" mode) then a quiz on the existing quiz
  engine. **Progress: finishing the lesson = 50 %, passing the quiz = 100 %**
  (food has no quiz: finishing its lesson = 100 %). Database: section
  `daily_life`; one category per theme; new question type `listening`.
  **Theme order and codes:** 1 `numbers_time` 数字・時間・日付, 2 `greetings`
  あいさつ・自己紹介, 3 `factory_safety` 工場の安全・作業指示, 4 `disaster`
  災害, 5 `work_manners` 職場のマナー, 6 `health` 体調・病院, 7 `living`
  暮らしの基本, 8 `transport` 乗り物・道案内・交通安全, 9 `food` 食べ物 (lesson
  only, original drawn pictures), 10 `money` お金. About 400 words/expressions
  per theme over time. Content is written by Claude (no AI API key, no cost)
  and saved as **drafts** that students cannot see until the owner reviews
  and publishes them (safety themes especially). Not in scope: driving
  test, teacher Excel upload, lottery/gacha prizes.
  **How it was built (Claude, 2026-12-21):** the lesson words live in their
  own tables (`daily_parts`/`daily_items`, migration 0058) and the quiz is
  made in the app from the *published* words (meaning, which Japanese,
  listening, fill-the-gap), so the owner reviews one list per theme and
  the JLPT question bank and quiz engine stay untouched. Credits once per
  theme: lesson 2, quiz 5 (pass mark 70 %), changeable in Admin → Daily
  life. Readings (kana) are what the voice reads. PR order: theme 1 first,
  then themes 2–4, then 5–10.

- **Marketing videos (2026-12-25):** the owner's brief is
  `docs/marketing/VIDEO_BRIEF.md`. English only, with an English voice on
  every scene of every video (owner: "Make that rule!!"). Japanese words
  inside English narration are spoken by the Japanese voice, never with an
  English accent (`{{みず}}` in videos.json). A lone あ always uses the
  owner's chosen recording `scripts/tiktok/sounds/ja_a.wav` (open "Aaa",
  like आ; owner, 2026-12-25: "Make this default from now on"), but single
  vowels (あいうえお, を) are not spoken on their own at all: a word with the
  sound is spoken instead (owner: "Try not to use Japanese single vowel
  letters"). There are two
  formats: exactly-60-second series episodes and 10–25 s shorts
  (`VIDEO_STRATEGY.md`). Only real screens from the live site. Every video
  gets a record in `scripts/tiktok/HISTORY.md`.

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
  link or "Publish to web" CSV link. **Update (owner, Dec 2026):** editing
  the sheet was hard, so question changes are now asked from Claude: Claude
  edits the built-in list (`content/questions.csv`) in a PR (and refreshes
  the N5 furigana when N5 vocabulary changes); after "merge" the owner taps
  Admin → Questions → "Update from built-in list — check for changes",
  checks the preview and confirms. Other data fixes: a SQL file the owner
  runs in the Supabase SQL Editor. Claude never gets database passwords or
  secret keys.
- **Growth levels (placeholders):** "Level 1" … "Level 29", "Master" at 30.
  Thresholds: 10·(n−1)² + 40·(n−1) lifetime credits (Level 2 = 50,
  Level 10 = 1,170, Master = 9,570), doubled in Dec 2026 by 0017
  (Level 2 = 100, Level 10 = 2,340, Master = 19,140).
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
- **Badges (replace the old placeholder achievements):** 22 badges, calculated
  from results (not stored), defined in `src/lib/badges.ts`: quizzes
  1/10/50/100, answers 100/500/1,000, perfect scores 1/5/20, best streak
  3/7/30 days, growth level 5/10/20, Explorer (all five levels), and a
  "Star" per level (50+ answers at that level with 80%+ correct). Locked
  badges are grey with a progress bar. Numbers can be changed later.
- **No avatar** (owner's decision): My Page shows the flag and username
  only. Goal = a JLPT level + one of the next exam dates. "About me" up
  to 160 characters, shown on the public My Page.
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
## Open — do not guess, ask before building

- Confirm or replace every provisional item above.
- Backup schedule and retention period for Supabase data (recommendation
  in DEPLOYMENT_GUIDE.md).
- Driving Test: detailed question formats (Daily life: decided 2026-12-21, see above).
- Final About Us content.

## Not yet built (by design)

- Driving Test and Daily-Life sections (shown as "Coming soon").
- Spending credits (nothing to spend them on yet).
- Grammar questions.
- **Roles, permissions and blocking** (owner, Dec 2026, migration 0046):
  five roles — Admin, Sub-admin, Teacher, Senior, Student. Admin → Roles &
  Permissions is one tick table: "Can use" (N5–N1, flashcards, notebook,
  fishing, battles, aquarium, friends, meetings, leaderboard) and "Can
  manage" (admin areas). Only the Admin changes ticks and roles; nobody but
  the Admin can act on the Admin, other staff or themselves. Per-person
  "Block features" = block/unblock only (no end date), with a reason the
  person sees on a 🔒 screen. Enforced in the database; nothing is deleted;
  every change is in the Admin Log. Blocking any level also locks "All
  levels".


## Ikouzen (行こう善): outings + garden section (Dec 2026, in progress)
Confirmed with the owner (mockup: https://claude.ai/artifact/NmnMPA4WJCEvbRBDeKJAmf):
- A section inside Gakuzen at `/ikouzen`, own home-screen icon. At first it had no MENU tile; on 2026-12-17 the owner asked for a ⛅ Ikouzen tile in MENU for everyone ("it is very hard" to find otherwise). The password still keeps others out.
- One **shared password**, set/changed in Admin → Ikouzen; each person's saves are private to their login. Admins are always in.
- **Completely free** (no paid APIs): weather/warnings from JMA + Open-Meteo, places from OpenStreetMap, routes by opening the Google Maps app, drive times estimated.
- One compact screen, small fonts: search + quick buttons, weather + 10-hour rain strip, **2-week / month / year rain and temperature calendar**, rainy-day ideas, special offers, onsen, events, seasons, drives, parks, fruit picking, roadside stations, day plan, alerts incl. safety warnings.
- Events and offers: **smart "Look on" links** to trusted sites for the area **plus "+ Add"** (added items labelled "added by you").
- **Garden:** what to sow/plant/harvest this month for the home area's climate, frost warnings, her beds with reminders; **How to grow** with ~40 vegetables, each with pictures (own drawings), facts, year bar, picture steps, **コツ tips**, problems.
- **Add a vegetable:** photo or drawing, name, type, months, facts, steps, tips; **private to the person who adds it**.
- Detailed **How to use** guide. Languages en/ja/ne.
- Build in 3 parts (part 1: password, members, home area, weather + calendar + warnings, settings, guide, admin; part 2: places, events/offers, plans, alerts; part 3: garden).
- Status: **part 1 built and tested** (password gate, home area, weather, 2-week/month/year calendar, JMA warnings, frost line, settings, How to use guide, Admin → Ikouzen; migration 0050 + DB tests + e2e `e2e_ikouzen`). Parts 2 and 3 built, tested and merged 2026-12-17 (PR #106, migrations 0051 + 0052). Decided while building: "Add a vegetable" uses one of the app's drawings (no photo upload yet); reminders are shown in the app (no push notifications); places come from OpenStreetMap fetched by the phone (cached a week).
- **Photo album** (owner picked idea 4 "Album grid", 2026-12-17): Album card on the main screen; grid with group chips (All/Onsen/Park/Food/Festival/Drive/Garden); "+ Add photos" (several at once, group, optional place + note, date automatic); full-screen viewer with swipe, change, delete; "📷 Add photo" from places and vegetable pages. Private to the person. Photos shrunk on the phone (~0.3 MB) so the free 1 GB storage holds about 3,000. Migration 0053.
- **Home + bottom bar (owner, 2026-12-31):** the "🎟️ Have a code?" bar moved from the bottom of Home to right under the Quizzes/Credits/Lifetime tiles, clear brand red and thin (half height). The Quizzes / Credits / Lifetime tiles above it are thin one-line pills of the same height (number + label side by side). The phone bottom bar's **Quiz** tab became **Friends** (people + magnifier icon, opens /friends to search, add and see friends; red number = friend requests waiting). Quizzes stay one tap away: red "Start quiz" in the header and "Start a quiz" on Home.
- **Send credits (owner, 2026-12-31, migration 0062):** Admin → "🎁 Send credits & codes" (was Coupons). An admin sends credits straight to up to 50 usernames, or makes a code; both have an optional message and a "Show my name" choice (direct sends: on by default; codes: off). The learner sees a 🎁 "Congratulations! You got N credits from @admin" pop-up once, the next time they open Home ("from the Gakuzen team" when the name is hidden), plus a 🔔 notification. Gift credits are spendable only (they don't raise lifetime credits or the level), every send is in the Admin Log, and the admin sees who has seen each gift. Codes keep the 0045 rules.
