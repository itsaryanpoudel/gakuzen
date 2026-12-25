# Changelog

Notable changes, newest first. Dates are when the change was made.

## 2026-12-25 — Videos: viral-hooks skill added

- At the owner's OK, the `viral-hooks` skill (rediumvex/viral-hooks-skill, MIT,
  100 hook formulas) is installed in `.claude/skills/viral-hooks`; the video
  brief and tiktok-video skill use it to draft 3 hook options per video.
  `skills-lock.json` records the source and version. No site change.

## 2026-12-25 — Videos: no single vowels spoken; all 13 re-made

- Owner: "Try not to use Japanese single vowel letters coz it is not perfect
  till now". Video 05 (あいうえお) now speaks a word for each letter (あさ,
  いぬ, うみ, えき, おちゃ) and shows "This word means …"; video 03 no longer
  says を on its own. `make.mjs` refuses a lone vowel. All 13 videos re-made.

## 2026-12-25 — Videos: the owner's chosen あ sound

- A lone あ in the videos sounded wrong ("very bad"). The owner listened to
  25 samples and chose a clear, open "Aaa" (like आ), 0.55 s long: "Make this
  default from now on".
- It is saved as `scripts/tiktok/sounds/ja_a.wav`; the video tool uses it
  whenever あ (or ア, あー) is spoken on its own. Other words are unchanged.
  Used in the 20-second Gakuzen video (brag version 2). No site change.

## 2026-12-25 — Videos: Japanese words spoken in Japanese

- Owner: "The english speaker should not pronounce the japanese in english
  way. Make it Japanese to all videos".
- Narrator lines now switch voices mid-sentence: Japanese words (marked
  `{{みず}}` in videos.json) are spoken by the Japanese voice and the rest by
  the English voice. Subtitles show the word in kana, or as "kanji",
  "Gakuzen" etc. This is now a rule (README, brief, skill, CLAUDE.md).
- All 13 videos re-rendered. No site change.

## 2026-12-25 — Marketing videos: 60-second episodes, shorts, English voice rule

- The owner's brief (60-second viral video master prompt + growth system)
  is saved as `docs/marketing/VIDEO_BRIEF.md`, the strategy as
  `VIDEO_STRATEGY.md`, and every video's record in `scripts/tiktok/HISTORY.md`.
- Owner rule: **an English voice on every scene of every video**. The tool now
  stops if a scene has no narration.
- Tool: exactly-60-second episodes (`length`), shorts (`short`), series badges,
  automatic subtitles, real Gakuzen screens filmed from the live site
  (`screens.mjs`, public pages only) in a phone scene, mistake → fix cards,
  story cards with times of day, comment challenges without the answer, and a
  `--plan` timing check.
- 6 new videos: 3 series episodes (JLPT Challenge, Mistakes, From Zero:
  Ep 1 each, 60.0 s) and 3 shorts (16–20 s). No website change.

## 2026-12-25 — TikTok videos: strong hook in the first second

- Owner: "there is no any hook for the viewers.. add hook too".
- Every video now opens with its hook already on screen at frame 1 (before,
  the first moment was an empty background), a punch-in with an impact
  sound, the Japanese it teaches shown big ("日 目", "は が"), a bold line
  with yellow-highlighted punch words, and a red challenge tag.
- New hook lines for all 7 videos (e.g. "Stop saying ありがとう to everyone",
  "You have 3 seconds. Ready?"). No made-up statistics. No site change.

## 2026-12-24 — TikTok video maker (marketing tool, not part of the site)

- Owner: "Get me agent to generate video with audio ready to post" and
  "Make audio in nepalese and english for every video".
- `scripts/tiktok/`: `make.mjs` + `audio.py` turn scripts in `videos.json`
  into ready-to-post 1080×1920 MP4s, each in a Nepali (`_ne`) and an English
  (`_en`) version, with a cover picture and caption text.
- Voices: Japanese (pyopenjtalk, offline), Nepali (Microsoft Azure neural
  voice, free tier; the offline Piper Nepali voice sounded bad), English (Piper,
  LJ Speech, public domain); original music and
  sound effects.
- First batch: 7 videos from the TikTok plan (日/目 quiz, は/が, を, five ways
  to say thank you, あいうえお, 10 work words, konbini phrases).
- Project skill `.claude/skills/tiktok-video` tells a future Claude session
  how to make more. The site and database are unchanged.

## 2026-12-24 — "Have a code?" bar on the dashboard (moved from Settings)

- A thin gold "🎟️ Have a code? Get free credits" bar at the bottom of the
  dashboard, under the page buttons. A soft shine sweeps across it and the
  ticket wiggles every few seconds (still for people who turn off motion).
- Tapping it opens a popup with the keyboard ready: type the 8-character
  code and press Redeem. Close with ✕, the Esc key or a tap outside.
- The "Redeem a code" box is gone from Settings.
- Same rules as before (once per person, 10 wrong tries an hour). Texts in
  English, Japanese and Nepali. No database change.

## 2026-12-24 — Faster dashboard, header and admin dashboard

- Owner: "My admin account dashboard take lot of time to load".
- Dashboard: the aquarium auto-feed and all the other boxes no longer wait in
  line behind the daily login bonus; only the numbers that include today's
  +5 (summary, level/badges) wait for it. Waits before the page can be shown:
  3 → 2.
- Header (every page): the admin-link check and the Friends / Meetings / 🔔
  red numbers are asked for at the same time instead of one after another
  (4 waits → 1).
- Admin and teacher dashboards: the numbers and the People list load at the
  same time, and the /admin and /teacher dashboards now show the loading
  screen at once instead of a frozen screen. People who may not open the
  teacher pages still get a plain "not found" (404).
- Measured locally with a 50 ms database delay (like Tokyo ↔ Supabase): admin
  dashboard page 281 ms → 240 ms (median of 6).
- Live check: the first open after a quiet spell still takes ~2.1 s (server
  "cold start", Vercel setting, not code); later opens ~0.4 s.
- No database change.

## 2026-12-24 — Dictionary search bar on the dashboard + "search the internet"

- A slim white search bar ("Search dictionary · 食べる / taberu / eat") under
  the JLPT countdown on the dashboard. It stays at the top with the countdown
  while scrolling (on computers it sits on the same line as the countdown).
- Tapping it slides up a dictionary popup with the keyboard ready; results
  appear as you type. Close with ✕, the Esc key, a tap outside or a swipe
  down. "Open full dictionary →" opens the Dictionary page with the search.
- Rare or new words: when nothing is found, a "Search the internet" box
  offers Jisho.org, Google Translate (into the user's language) and Google,
  in a new tab. A smaller "search online" line is also under normal results.
  Both the popup and the Dictionary page have this.
- The dictionary data is only downloaded when the bar is tapped, so the
  dashboard does not get slower. No database change.

## 2026-12-23 — Dictionary (辞書) with a search bar

- New page: Dictionary (/dictionary), in the MENU for everyone (📖 tile),
  free and open without logging in.
- Search in Japanese (食べる, たべる, タベル), romaji (taberu, konnichiwa) or
  English (eat). The best matches come first.
- 22,685 common words: reading, meanings, word type (noun, ru-verb, い-adjective…),
  other ways of writing it, and a 🔊 button on phones that have a Japanese voice.
- 3,100 kanji: meanings, on/kun readings, stroke count, school grade and
  JLPT level. Tap a kanji inside a word to look it up.
- The search stays in the address (?q=), so a search can be shared as a link.
- Meanings are in English (a note says so in Japanese and Nepali); every
  button and label is in English, Japanese and Nepali.
- Data: JMdict and KANJIDIC2 by the Electronic Dictionary Research and
  Development Group (EDRDG), CC BY-SA 4.0. The credit is on the page.
- No database change. The search runs on the phone itself, so it costs
  nothing per search.

## 2026-12-23 — About page: a note from the founder

- New section near the bottom of the About page, after the questions:
  "A note from the founder — Why I made Gakuzen".
  - A short message: why Gakuzen is free and in your own language, and an
    invitation to share ideas on the Contact page.
  - Signed with the founder's first name only ("Aryan, Founder of Gakuzen").
  - No photo (owner's choice): Gakuzen Sensei bows next to the message.
  - A "Write to me" button opens the Contact page.
  - No email, city or other personal details are shown.
- English, Japanese and Nepali. No database change.

## 2026-12-22 — About page: address fix

- Undo one change from the About update below: the phone-app box says
  "open gakuzen.com" again. gakuzen.com (www.gakuzen.com) is the site's
  real address; gakuzen.vercel.app also works.

## 2026-12-22 — About page brought up to date

- The About page now covers everything Gakuzen offers today:
  - New section: **Japanese Zero Course** (50 lessons from your first あ to
    simple sentences, with a certificate), with a small animated demo.
  - New section: **Japanese for daily life and work** (the 10 Daily life
    themes), with a small animated demo.
  - JLPT practice now also mentions the JLPT guide (how to apply, countdown).
  - Badge count corrected from 60 to 64.
  - Two new questions: "I don't know any Japanese yet" (→ Zero Course) and
    "Does Gakuzen help me apply for the JLPT?" (→ JLPT guide). Search engines
    see these too.
  - Step 2 now says "Start from zero or pick your level".
  - Search description and keywords updated.
- English, Japanese and Nepali. No database change.

## 2026-12-22 — Computers: wider list pages

- On computers (1024 px and up) these pages are now as wide as the
  dashboard, with their lists in two columns side by side:
  - Quiz History (past quizzes)
  - Study Notebook (saved and missed questions)
  - Friends (friend cards, search results; Received and Sent requests sit
    next to each other)
- The Leaderboard & Live Activity page and the footer are as wide as the
  dashboard too.
- Admin pages were already full width (no change).
- The quiz, flashcards and settings pages stay narrow on purpose: one
  question, one card or one form is easier to read in a narrow column.
- Phones and tablets are unchanged.

## 2026-12-22 — Computers: phone-style header, wider dashboard

- Logged-in users now see the phone layout on every screen size, including
  laptops and desktops:
  - The header shows the logo, the red Start quiz button, the bell and the
    orange MENU button. The long row of text links is gone.
  - The bottom tab bar (Home, Quiz, Notebook, Invite/Ranking, Me) is shown
    too.
  - The MENU opens as a panel on the right with all the tiles, plus the
    language switch and Log out.
- New Flashcards tile in MENU, which the computer link row used to have.
- Visitors who are not logged in keep the old link row on wide screens
  (Login / Register stay one click away).
- The dashboard is much wider on computers (1024 px and up), in two columns:
  - Left (stays in view while scrolling): the welcome card, badges and the
    three number boxes.
  - Right: Start quiz, the four tiles in one row, Zero Course and Daily life,
    events, and Recent results next to Friends.
  - The header lines up with the page (same width).
  - Phones and tablets are unchanged.
- The 📋 goals button and the "Back to dashboard" button now sit above the
  bottom tab bar on computers too.

## 2026-12-22 — Daily life: "Done with this part" jumps to the next part

- Pressing the green "Done with this part" button now reliably moves the page
  so the next part's title sits at the top, just under the header, and the
  student starts it from the first word.
  - On iPhone Safari, the old smooth scroll could stop half-way while the part
    above folded shut. The page now checks again and finishes the move.
  - If the student starts scrolling by themselves, the page is not pulled back.

## 2026-12-22 — Home: more compact buttons

- Smaller Home buttons so everything fits on the first phone screen
  (Nepali, 390 px wide: the four tiles now end at 755 px instead of 914 px).
  - Start quiz: 68 px → 55 px tall.
  - Flashcards and the other three tiles: 105 px → 83 px.
  - Zero Course and Daily life: 119 px → 48 px, now a single line with the
    icon on the left.
  - The number boxes are a little smaller, and the gaps are tighter.
- The Daily life card's line is shorter, so it fits in Nepali and Japanese.

## 2026-12-22 — Home: Zero Course half size, Daily life card beside it

- The dashboard's 🌱 Japanese Zero Course card is now half width, and a new
  🏯 Daily life (日常) card sits next to it, the same size. It opens
  `/daily` and shows "{done}/{total} done" (lessons read out of the open
  themes), or a short line when nothing is open yet.
- The pair sits on top for "new to Japanese" learners (both highlighted),
  and under the four tiles for everyone else. If the Zero Course is turned
  off, the Daily life card takes the whole row.
- Texts `dash.dailySub`, `dash.dailySubNew` (en/ja/ne). No database change
  (reads `my_daily_progress` from 0058).

## 2026-12-22 — Game: no more locked chests; magic no longer opens chests

- Chests are never locked now: no 🔒 kanji reading question before a chest
  opens. Stand next to a chest and tap "Tap to open".
- Magic shots fly past chests and only hit oni. Beat a chest's guard oni
  first, then walk to the chest and tap to open it.
- The kanji doors (race option), the ❄️ freeze question and the boss's baby
  oni questions are unchanged.
- How to Play text (en/ja/ne) and its animation updated. No database change.

## 2026-12-22 — Game: gentle background music, no more noisy waterfall

- New soft background music while playing: slow warm chords and a quiet
  koto-like melody on a Japanese-style five-note scale, made by code (no
  sound files), different every time, kept low under the sound effects.
- The loud rushing "waterfall / river" hiss is gone. By the river and the
  harbour you now hear rare, soft water drops. Wind, bird and cave sounds
  are softer too.
- The menu's 🎵 volume is now called "Music & sounds" and sets
  both; 0 % turns the music off. 🔇 mutes everything as before.
- No database change.

## 2026-12-21 — Game: the next round starts at the beginning, with a big "Round N" card

- After the round screen (boss beaten or not), ▶ Next round now fades out,
  takes the hero back to the start of the world, and gives 3.5 seconds of
  safe time. No more starting between two gate guards who hit at once.
- A big painted "Round 2" card (warm orange with a gold rim) says "Back at
  the start. New words are hidden. Go!", then the quest card opens.
  English, Japanese and Nepali.
- No database change.

## 2026-12-21 — Daily life themes 5–10: workplace manners, health, living, transport, food, money

- Theme 5 **Workplace manners**: 7 parts, 83 words (start and end of the
  shift, late / absent / time off, 報連相 reporting, polite words at work,
  workplace rules, talking with coworkers, problems and your rights).
- Theme 6 **Health & hospital**: 6 parts, 89 words (the body, saying how
  you feel, hospital reception and departments, with the doctor, medicine
  and the pharmacy, emergencies (#7119) and staying healthy).
- Theme 7 **Everyday living**: 6 parts, 73 words (home and rent, rubbish
  sorting, neighbours and noise, electricity/gas/water, city hall papers,
  post, parcels and shopping).
- Theme 8 **Transport, directions & road safety**: 5 parts, 62 words
  (trains, buses and taxis, asking the way, bicycle rules, road safety
  and signs).
- Theme 9 **Food** (lesson only): 6 parts, 80 words (everyday dishes,
  ingredients and tastes, cooking, restaurants, allergies / halal /
  vegetarian, table manners). Pictures come later.
- Theme 10 **Money**: 5 parts, 60 words (paying, bank and ATM, the pay
  slip and taxes, bills and saving, scam warnings).
- All words are **drafts** until the owner reviews and publishes them.
  Every theme now has lesson content.
- The Health lesson shows a red note: it helps you talk with doctors, it is
  not medical advice; in an emergency call 119 (en/ja/ne).
- Migration `0061_daily_work_health_living_transport_food_money.sql`;
  content in `content/daily/*.json`.

## 2026-12-21 — Daily life themes 2–4: greetings, factory safety, disasters

- Theme 2 **Greetings & introducing yourself**: 8 parts, 118 words (greetings
  through the day, thank you / sorry / please, work greetings like
  お疲れさまです and お先に失礼します, self-introduction, asking about others,
  family and people at work, small talk, countries and languages).
- Theme 3 **Factory safety & work instructions**: 9 parts, 125 words (danger
  and stop words, safety gear, machines and tools, work instructions,
  questions and reporting, pointing-and-calling and 5S, food-factory
  hygiene, signs and places, accidents and injuries).
- Theme 4 **Disasters**: 7 parts, 80 words (earthquakes, what to do in a
  quake, evacuation, storms/floods/fire, warnings and alert levels,
  emergency bag, calling 119 / 110 / 171).
- All words are **drafts** until the owner reviews and publishes them.
- Factory safety and Disasters lessons show a red safety note: follow your
  workplace's rules / official announcements first (en/ja/ne).
- Migration `0060_daily_greetings_safety_disaster.sql`; content in
  `content/daily/{greetings,factory_safety,disaster}.json`.

## 2026-12-21 — Daily life (日常) section, theme 1

- New MENU tile **Daily life** → `/daily`: 10 themes in a 3-column animated
  grid with a progress % (themes with nothing published say "Coming soon").
- Theme page: lesson parts, word cards with 🔊 (reading + example
  sentence), meaning, tip; **Listen only** hides the Japanese until "Show";
  "Done with this part" → progress. Whole lesson read = 50 % (+2 credits),
  quiz passed (70 %) = 100 % (+5 credits), credits once. Food: lesson only.
- Quiz (10 questions from the published words): meaning, which Japanese,
  listening, fill-the-gap (with the sentence's translation as a hint).
- Admin → Daily life: drafts / published / learners per theme, credits and
  pass mark; per theme review list (edit any word, publish/unpublish one
  word, a part or the whole theme) and a student preview with DRAFT badges.
- Theme 1 **Numbers, time & dates** written: 9 parts, 125 words (en/ne),
  all drafts until the owner publishes them.
- Migrations `0058_daily_life.sql`, `0059_daily_numbers_time.sql`; seed
  generator `scripts/build-daily-seed.mjs`; e2e group `daily`. The home
  page lists Daily life as available.

## 2026-12-21 — JLPT "How to apply" guide

- New "📝 How to apply" button next to the JLPT countdown (dashboard and JLPT
  page) opens `/jlpt/apply`: tabs **In Japan** (7 steps: dates, MyJLPT
  account, apply, pay, exam voucher, exam day, results) and **Outside Japan**
  (4 steps: find the local organiser, ask them, local times, results), an
  application status line, the next exam's numbers, and "this can change —
  check the official site" with links (jlpt.jp, MyJLPT). en/ja/ne.
- Admin → JLPT Exam Dates: each date has a "Japan application guide" box
  (application opens/closes, fee in yen, voucher, results, note). Empty
  values show "Not announced yet — check the official site".
- Migration `0057_jlpt_apply_guide.sql` (new columns on `jlpt_exams`,
  `admin_save_jlpt_guide`). New e2e group `apply`.

## 2026-12-21 — Zero Course: "turn the sound on" tip

- Lesson start screen and "Quiz time!" screen now show a 🔊 tip: turn off
  silent mode and turn up the volume to hear the sounds in the lesson and
  the test (en/ja/ne, key `zero.soundTip`). It shows only when the device
  has a Japanese voice; otherwise the existing "no Japanese voice" note shows.

## 2026-12-21 — Japanese Zero Course (part 2: words, numbers, kanji, sentences, graduation)

- Lessons **22–50** are now ready, so the whole course (50 lessons) can be
  finished:
  - 22–27 **first words**: greetings, introducing yourself, family, food,
    things and places, colours and describing words; 28 = review.
  - 29–34 **numbers & time**: 0–10, up to 99, hundreds and thousands, yen
    and prices ("いくらですか"), days of the week, months and dates, telling
    the time; 35 = review.
  - 36–41 **first kanji** (about 40): 一–十, 百 千 万 円, the week (日 月 火
    水 木 金 土), nature (山 川 田 林 森), people and body (人 口 目 手 子 女
    男), size and place (大 小 上 下 中 本); 42 = review → **Kanji Starter**
    badge.
  - 43–48 **first sentences**: これ・それ・あれ, は and です, questions with
    か, verbs (〜ます), を・に・で・と, past and "not" (ました・ません); 49 =
    review.
  - 50 **graduation test**: 30 questions from the whole course (more than
    half right to pass) → **Graduate** badge and +20 credits.
- New card types: word lists with pictures (tap a word to hear it), kanji
  cards with a memory trick and example words, kanji side by side, example
  sentences (with small spaces between words for beginners).
- New question types: what does it mean, which one means this, which word
  did you hear, how do you read this kanji, choose the missing word, what
  does this sentence mean, match words to meanings. Wrong answers never
  mean the same thing (or sound the same) as the right one.
- **Graduation certificate** (`/zero/certificate`): a washi-paper
  certificate with the learner's name, the date they graduated, their
  stars, Gakuzen Sensei, the Gakuzen logo and a red 学善 stamp, and a
  "💾 Save picture" button (on iPhone/iPad it opens the share menu with
  "Save Image"). Shown in English, Japanese or Nepali.
- After graduating, the map says "Congratulations … you graduated", shows a
  "🎓 See my certificate" button, and the dashboard card says "Graduated 🎓"
  and opens the certificate.
- All texts (meanings, notes, memory tricks, sentences) in English,
  Japanese and Nepali. Badges: 64 in total now.
- Database: migration `0056_zero_course_part2.sql` (opens lessons 22–50 and
  adds the date each lesson was first passed, for the certificate).

## 2026-12-20 — Japanese Zero Course (part 1: hiragana + katakana)

- New 🌱 **Japanese Zero Course** at `/zero` for people who know no Japanese:
  a path map of 50 short lessons (about 5 minutes each) in 6 parts plus
  graduation. Lessons 1–21 are ready (hiragana 1–13, katakana 14–21); the
  rest show "Coming soon".
- **Gakuzen Sensei** (a panda in a graduation gown) explains each lesson in
  speech bubbles. Each lesson: teaching cards (big letter, sound, memory
  trick, example words) then a short quiz (read it, pick the sound, listen,
  match pairs, which word).
- Stars: ⭐⭐⭐ no mistakes, ⭐⭐ 1–2 mistakes, ⭐ passed. More than half wrong
  = try again, and the next lesson stays locked. Replay any time for more
  stars (the best is kept).
- Credits on the first pass only: +2 a lesson, +5 a review test (lessons 13
  and 21), +20 graduation (admin can change these).
- Sound: the device's own Japanese voice. Devices without one get a note and
  no listening questions.
- Badges: **Hiragana Master** (pass lesson 13) and **Katakana Master** (pass
  lesson 21).
- Sign-up now asks "How do you want to start?" (required): *I'm new to
  Japanese* → lesson 1 after the first login; *I'm studying for the JLPT* →
  dashboard. Changeable in Settings → How I study. Existing accounts are not
  asked (treated as JLPT).
- 🌱 tile in MENU, and a Zero Course card on the dashboard (big for
  newcomers).
- Teachers: a 🌱 Zero Course column on their class page (lessons passed and
  stars). Admin → Zero Course: on/off switch, credit amounts, started /
  graduated / sign-up numbers, "where learners stop" bars per lesson, and a
  learners list with search.
- Database: migration `0055_zero_course.sql`.

## 2026-12-20 — Treasure Hunt: save solo games

- A solo game saves by itself while you play (every change, and the hero's
  spot every few seconds while walking; also when the app is closed or
  hidden). Saved on the Gakuzen account, so it continues on another device,
  plus a copy on the device.
- Start menu with a save: "▶ Continue (Round N)" and "✨ New Game" (asks
  "Start a new game?" first; Start over deletes the save).
- Continue puts back the exact same spot: words in the bag, open chests,
  beaten oni (the hurt ones keep their hearts), open gates and doors,
  hearts, coins and where the hero stood, then says "Resumed from your
  previous session". Closed during a boss fight: the boss comes again.
  After a boss the save is the next round.
- Races are not saved.
- Database: migration `0054_game_save.sql`.

## 2026-12-20 — Treasure Hunt: "Tap here to answer" hidden in boss fights

- After answering at an Energy Gate, the "⛩️ Tap here to answer" button
  stayed in the middle of the boss arena. The gate and chest buttons now
  hide when a boss fight starts (and come back after it if you stand there).

## 2026-12-20 — Treasure Hunt: fix crash at the round-2 boss

- The game froze when the second Boss Oni appeared. Popup-card pictures
  are kept 4 at a time to save memory, and the oldest was thrown away even
  while the BOSS bar (made once, reused at every boss) still showed it.
  Cards that are still on screen are now never thrown away.

## 2026-12-17 — Ikouzen photo album

- New "Album" card on the Ikouzen main screen (newest 6 pictures + count)
  and an Album screen: 3-column photo grid, group chips (All, Onsen, Park,
  Food, Festival, Drive, Garden), "+ Add photos" (several at once, a group,
  optional place and note, date from each photo or chosen), full-screen
  viewer (swipe / ‹ ›, Change, Delete).
- Photos are made smaller on the phone before saving (longest side 1600 px,
  plus a 360 px thumbnail), about 0.3 MB each; max 3,000 per person.
- "📷 Add photo" on a place's details, ♡ saved places and every vegetable
  page opens Add photos with the group and name filled in.
- Photos are private to the person (private storage, links last 1 hour).
- Guide: new section "11. Photo album" (Tips is now 12).
- Database: migration `0053_ikouzen_album.sql` (table + private storage bucket `ikouzen-photos`).

## 2026-12-17 — Ikouzen parts 2 and 3: outings + vegetable garden

- Outings: search bar + quick buttons; onsen/sento, drive ideas with
  estimated drive times, parks (famous first), fruit picking, roadside
  stations (道の駅), rainy-day ideas (on top when rain is likely), what's in
  season now/soon. Places from OpenStreetMap, fetched by the phone and kept
  for a week. Route (Google Maps), ♡ save, + Plan.
- Events and offers: "Look on" Google/TikTok links for the town, plus your
  own items (with that day's weather). Day plan with weather per day.
  Alerts for tomorrow's events and rain on plan days.
- Garden: "My garden · month" card; 40 vegetables with original drawings,
  sow/plant/harvest now (months moved for the home area's climate), monthly
  to-do tip, vegetable pages (facts, months bar, picture steps, コツ,
  problems, good neighbours), "Start growing" reminders (thin, feed,
  harvest; also in Alerts), "Add a vegetable" (own picture choice, months,
  tips). Everything added is private.
- Guide: 4 new sections (now 11).
- Database: migrations `0051_ikouzen_outings.sql`, `0052_ikouzen_garden.sql`.

## 2026-12-17 — Ikouzen in MENU

- New ⛅ Ikouzen tile in MENU (everyone sees it; the password still keeps
  others out). Students now have 15 tiles, teachers 17, admins 18.

## 2026-12-17 — Ikouzen (行こう善) part 1: weather for outings

- New hidden section at `/ikouzen` (no MENU tile), with its own home-screen
  icon. One shared password, set in Admin → Ikouzen; admins are always in.
  Admin can see who has joined and remove a person.
- Choose a home town (search in Japanese, kana or English) or use the
  phone's exact location. Up to 3 favourite places with mini weather.
- One compact screen: weather now, next 10 hours with rain chance, a tip
  ("Rain from 13:00. Take an umbrella."), official JMA warnings and
  advisories for the town, frost warning, and a weather calendar with
  2 weeks / Month (past rain + coming days) / Year (10-year averages).
- Detailed How to use guide. English, Japanese, Nepali.
- Free data only: Open-Meteo and the Japan Meteorological Agency.
- Database: migration `0050_ikouzen.sql`.

## 2026-12-17 — Game World: 20 grown-up heroes, own magic, new menu, sharp screens

- 20 heroes to choose from, in a new grown-up style (slim, fierce,
  realistic proportions). The 4 old heroes are redrawn in this style.
- Every hero has its own magic ball (Sun Orb, Shuriken Storm, Laser
  Pulse, Foxfire, Frost Ball … Rock Smash) with its own trail and glow.
  Speed, distance, size and hit circle are the same for everyone.
- New hero picker: 20 portraits and a live preview where the hero throws
  its magic.
- Start menu is much more animated (shining title, light rays, magic
  circle, sparkles, the hero shows off its magic, buttons slide in).
- Fixed the blurry/pixel look: the game is now drawn at the screen's real
  pixel density (sharp on iPhone, iPad and retina laptops).
- Race: other players see your real hero and magic. No database change.
- Fixed: on an upright phone (game turned sideways), pushing the joystick
  reloaded the whole page (Gakuzen's "pull down to reload" thought it was a
  pull). Pull-to-reload is now off only on the Game World screen; every
  other page keeps it.

## 2026-12-16 — Game World: Boss Oni 6–10 (every round 1–10 has its own boss)

- Five new bosses for rounds 6–10, each with its own special attack:
  6 Shadow Ninja Oni (throws spinning shuriken straight at you — jump or
  step aside), 7 Snow Oni (lobs big snowballs onto blue rings — step
  away), 8 Sakura Oni (its fan sends a petal gust along the floor — jump),
  9 Volcano Oni (spits lava that leaves burning puddles — keep off them),
  10 Sea Oni (a tidal wave rolls across — jump it or stand on an island).
- Rounds 1–10 now each have their own boss. From round 11 the bosses come
  back in order, harder (more shots, shorter warnings, a 2nd gust or wave).
- No database change.

## 2026-12-16 — Game World: Boss Oni after every round (bosses 1–5)

- After you put the 3 words in at a gate, the round is not over yet: a
  Boss Oni appears in its own arena. Each round has its own boss:
  1 Kanabo King, 2 Thunder Drummer, 3 Scroll Sage, 4 Shogun Oni,
  5 Golden Sun Oni. Rounds 6–10 bring them back, harder. (Bosses 6–10 come
  in Part 2.)
- The boss has 5 hearts. It roars out baby oni (1 heart each) that hop
  toward you. Hit a baby with magic → a 5-second kanji question with this
  round's words. Right answer = the boss loses a heart. Wrong or too slow =
  the boss uses its special attack (shockwave, lightning, falling kanji
  rocks, flying sword slashes, a sun beam you dodge on a floating island).
- Win → a 👑 crown star on the round screen. Lose all your hearts → the
  boss eats you, then you choose 🔁 Try again or ➡️ Continue (the round
  still counts, just no crown).
- Gate guards: when they take your last heart they now eat you (same
  animation as the other oni) instead of sending you home. Your words stay
  in the bag and your hearts refill. The "last chance" note now says
  "One more hit and the oni eats you!".
- All new text in English, Japanese and Nepali. No database change.

## 2026-12-16 — Game World: the oni eats the hero (and gets a tummy ache)

- Touching a chest oni or a roaming oni no longer sends the hero back home.
  The oni opens its mouth wide and swallows the hero ("GULP!"), pats its
  full belly, then its face turns green, the whole oni turns green and
  wobbles with a tummy ache (sweat drops), and it spits the hero out
  ("BLEH!"). The hero tumbles out a short way from the oni, on the side
  they came from (only onto safe ground), with dizzy stars, and can move
  again after about 2.7 seconds. The oni stays sick a moment longer, so
  there is time to run.
- The penalty is the same as before: every word goes back into its chest
  and the bag is emptied. Gate guards still cost a heart.
- New sounds (gulp, bleh); "GULP!" / "BLEH!" and the message are in
  English, Japanese and Nepali.

## 2026-12-16 — Game World: chests open with a "Tap to open" button

- Walking up to a treasure chest no longer pops up the big "Inside the
  chest" window. A gold ring glows under the chest and a gold
  **🧰 Tap to open** button appears at the bottom of the screen (between the
  joystick and the buttons), with moving gold dots pointing to the chest.
  The game keeps running, so you can just walk past.
- Tapping it (or E / Enter on a computer) opens the chest: sparkles, and a
  small card slides up from the bottom with the word, its reading and
  meaning, "Found in the chest!", and **🎒 Put in bag / ✋ Leave it**. The
  world stays in view above it. A full bag still shows the bigger "throw a
  word away" window. Locked chests ask their reading question after the tap.
  Magic still opens a chest from a distance.
- Fix: if the "name your hero" box was opened twice (Start tapped twice),
  taps could stay switched off after saving the name. Now they always come
  back when the box closes.

## 2026-12-16 — Game World: new Quest card, jump tricks, parachute, red energy balls

- The 📜 Quest popup is now a "three-step mission" card: three big steps
  light up one after another (🧰 Open chests → 🎒 Collect 3 words →
  ⛩️ Bring to a Gate) with moving arrows between them; each sentence sits in
  its own row with a glowing, breathing blank (gold "?" = still to find,
  blue 🎒 = already in your bag, green = filled in); a "Words found 0 / 3"
  bar; and a big orange **Start ▶** button. The "Today's theme" message now
  waits until the popup is closed.
- 🤸 Every full jump does a random trick: front flip, back flip, spin, star
  jump (arms out with sparkles) or ninja tuck-roll (a fast double spin with
  a little dust trail). Never the same one twice in a row; a short hop does
  no trick. Tricks are looks only: the jump height, speed and landing are
  exactly the same.
- 🪂 Falling a long way (about 8 tiles) opens a purple-and-gold parachute:
  the hero floats down gently and can still steer left and right; it folds
  away on landing.
- 🔴⚡ The gate guards' energy balls are now bigger, red with a dark rim and
  white-gold lightning that flickers around them, for every gate — easy to
  see on light and dark backgrounds. The hit area is about the same as
  before.

## 2026-12-15 — Game World: 4 Energy Gates with guard oni

- The single 🏠 Home Door is gone. Four glowing **Energy Gates** stand
  along the land (near the start, then spread out): ⛩️ 炎 Fire (red),
  水 Water (blue), 森 Forest (green) and 雷 Thunder (purple). Fill in the
  sentences at any of them.
- Each gate is a stone arch with a floating energy crystal and its kanji,
  glowing runes down both pillars and coloured mist inside. While guarded it
  is dim with a crackling energy barrier; when opened it powers up, flashes
  white and the mist glows.
- Solo: every gate has 2 guard oni in its colour, 4 hearts each. When you
  come near they throw glowing energy balls (you can dodge them or knock
  them out of the air with magic). Beat both guards with magic and the gate
  opens. A new round guards every gate again.
- The hero has ❤❤ 2 hearts. One hit shows a see-through "💔 Last chance!"
  note that fades by itself (it never stops the game). At 0 hearts the hero
  goes back to the start, keeps every word in the bag, and the hearts refill.
- Treasure Race: no oni, every gate is open, no hearts.
- "Stuck? Back to the start" replaces "Back to the Home Door". The maps show
  the 4 gates as coloured gems (faded while guarded).

## 2026-12-15 — Game World: shiny popups

- Every game popup is now a rounded card with a soft shadow, a purple
  gradient, a gold rim and faint sparkles (Art Bible §8), instead of a flat
  dark box with a square yellow border.
- The reading question (🔒 locked chest, 🚪 kanji door, ❄️ ice) pops in with
  sparkles; the kanji is bigger-looking with a coloured outline; the three
  answers are glossy rounded buttons that sink when tapped.
- Gameplay unchanged.

## 2026-12-15 — Game World: 5-second wait after "Leave it"

- After pressing ✋ Leave it, that chest can't be opened for 5 seconds
  (touching it or hitting it with magic does nothing), so an accidental
  jump-tap can't reopen it. A small ⏳ countdown on the chest shows the
  seconds left.

## 2026-12-15 — Game World: 3D-style characters

- The four heroes and the oni are shaded to look rounded and 3D: limbs
  shaded like lit cylinders, heads and hands like spheres, shiny eyes,
  shaded boots and hats (light from the upper left, per the Art Bible).
- A soft shadow under the hero's feet (fades while jumping).
- Gameplay is unchanged (same sizes and hitboxes).

## 2026-12-15 — Game World: painted ground + Gakuzen Art Bible

- New `docs/GAKUZEN_ART_BIBLE.md`: the permanent art rules for every
  Gakuzen game (premium 2.5D storybook style, no pixel art, quality
  checklist). CLAUDE.md now says to read it before changing game art.
- The Treasure Hunt ground is repainted at twice the resolution: rounded
  edges, grass that spills over the top, thick snow, moss on rocks, smooth
  wooden bridges, puffy clouds and tiled roofs, plus grass tufts, flowers,
  roots and icicles along the edges. No more square blocks.
- Gameplay is unchanged (the collision map is the same, only the picture
  on top is new).

## 2026-12-15 — Game World: chest popup, bag-full steps, 50 backgrounds

- Chests are 30% bigger. Touching one (or hitting it with magic) opens an
  "Inside the chest" popup with the word, its reading and meaning, and two
  buttons: 🎒 Put in bag or ✋ Leave it. Alone, the game waits while it is
  open; in a race it does not.
- When the bag is full the popup shows two steps: tap 🗑 on a word you do
  not need (it goes back to its chest), then the new word goes in.
- 50 background themes (sunset, starry night, cherry blossom, rain and
  thunder, snow, fireworks, northern lights, underwater, volcano, galaxy …),
  each with its own colours and weather. A new one every game; racers share
  it. "Today: <theme>" shows at the start.

## 2026-12-14 — Game World: a new random map every game

- The Treasure Hunt map is different every game. The village always comes
  first; the other areas (farm, forest, river, mountains, caves, harbor,
  castle) come in a random order, and some are mirrored. The sky islands
  and the treasure valley move too, with cloud stairs and tunnels to reach
  them.
- Only checked maps are used: `scripts/check-world.ts --pick 150` tried 713
  random maps and kept the 150 where every chest can be reached and you can
  never get stuck (`src/game/world/seeds.ts`).
- In a Treasure Race every racer gets the same map (picked from the room's
  number).

## 2026-12-14 — Game World: sideways from the start on phones

- On a phone held upright the game no longer shows "Turn your phone
  sideways to play". It is drawn sideways straight away and fills the
  screen, like other phone games: just turn the phone and play. Touches,
  buttons and the joystick work the same. A phone already held sideways
  (or a computer/iPad) shows the game as before.

## 2026-12-14 — Game World: jutsu fix, slower magic, 🎯 charge shot

- During the 🥷 jutsu animation the hero now really disappears (before, the
  hero was already visible at the landing spot while the effect played).
- ✨ magic flies at half speed (450 px/s, twice as long, same ~1,170 px
  reach), so it can be dodged.
- In a race every racer now sees everyone's magic ball (before, only the
  shooter saw it).
- 🎯 Charge shot: hold ✨ (or F) for 1 second until "MAX!", then let go:
  a big, slower orb that takes 2 oni hearts and is easier to hit with in
  a race (same freeze). After a big shot magic rests 1.5 seconds. A quick
  tap still shoots a normal orb.

## 2026-12-14 — Game World: ← Menu goes back to the start menu

- While playing, the top-left button now says "← Menu". It asks "Back to
  the menu?" (Keep playing / Menu) and goes back to the game's start menu
  instead of leaving the game. On the start menu the button is "← Home" as
  before and asks "Quit the game?" before going back to Gakuzen.

## 2026-12-14 — Game World: random oni + 🥷 jutsu

- Oni are in new places every game (before, round 1 always looked the
  same). Guards stand by random chests (always one with a right word), and
  2–3 more oni now roam random spots anywhere in the world — paths, caves,
  islands — away from home and the chests.
- New 🥷 jutsu button (touch: above ✨; computer: bottom right or the C
  key). The hero vanishes and reappears up to 8 tiles ahead, even through a
  thin wall or past an oni. Then it needs 8 seconds (the button shows the
  seconds). It never lands inside rock, in lava, outside the world, or past
  a shut Kanji door. Works in races too.
- The jutsu has 5 looks. 💨 Speed dash is the default; ⚙️ Settings → 🥷
  Jutsu lets each player pick ☁️ Smoke puff, 🪵 Log swap, 🍃 Leaf whirlwind
  or 🌑 Shadow sink instead (remembered on that device).

## 2026-12-14 — Game World: Home Door opens with a button

- Standing at the 🏠 Home Door now shows a yellow "🏠 Tap here to open the
  door" button (on a computer also the E or Enter key). The fill-in box opens
  only when you press it, not by itself, so jumping around the door never
  traps you in the box. The button hides while a box is open and when you
  walk away.

## 2026-12-14 — Game World: magic flies twice as far

- Magic now flies about 1,170 px (about 23 tiles) instead of 585, so far
  chests and oni are easier to hit.
- Freeze attacks in a race keep the old reach (about one screen): a magic
  ball only freezes another racer in its first 0.65 s. So nobody can be
  frozen by a player they cannot see, and races stay fair.

## 2026-12-14 — Game World: animated How to Play

- ❓ How to Play on the start menu now has 4 cards, each with a small moving
  demo made from the game's own pictures:
  1. run to a chest, it opens, the word flies into the 🎒 bag;
  2. run to the 🏠 Home Door, the blank fills in, ⭐⭐⭐;
  3. run into an 👹 oni: flash, back home, the bag is empty again;
  4. shoot ✨ magic 3 times: the oni's hearts go, it falls, the chest opens.
- It opens by itself the first time someone opens the game on a device;
  after that only from the ❓ button. (Remembered in the browser.)
- The demos stop as soon as the box closes. The in-game menu is unchanged.

## 2026-12-14 — Game World: 🌏 whole-world view

- When you start a game (not a race), the whole world shows on one screen
  for a moment, then it zooms into your hero and the game begins. Tap during
  the picture to skip it. The round's quest opens after the zoom.
- New 🌏 button (next to 🗺️, key O) shows the whole world any time: your
  hero ("You are here"), unopened chests, oni and the 🏠 Home Door.
  Tap anywhere to go back.
- It is light: the world is drawn once as a small picture (1 pixel per tile,
  700 × 160) and only scaled up, so the game never has to draw every tile.
- The 🗺️ map (the area close to you) is unchanged.

## 2026-12-14 — Game World: 👹 oni guards (solo play only)

- Each round, a few red oni (2 to 6, more on later rounds) stand next to
  chests holding a katana in a guard pose. At least one guards a chest with
  a right word. They never appear in a Treasure Race.
- A guarded chest will not open. Hit the oni with magic 3 times (hearts
  ❤❤❤ above it show how many hits are left). A defeated oni never comes
  back, and its chest then opens as normal.
- Touching an oni before it is defeated sends you home, every word in your
  backpack goes back into its chest, and you start collecting again.
  After that you are safe from oni for 3 seconds.
- Oni are alive on guard: each one paces a short stretch beside its chest
  with heavy, stomping steps, stops to look around (and turns to watch you
  when you come close), and breathes hard, with puffs of breath.

## 2026-12-14 — Game World: taller, shorter map (700 × 160)

- The world is now 700 tiles wide and 160 tall (35,000 × 8,000 px; was
  1,000 × 80). Left to right the areas stay in the same order; empty
  stretches of the forest, mountains, harbor and castle grounds were cut.
- **Sky Islands** now float high in the sky above the caves and harbor.
  Cloud steps lead up from the crystal island and from the first castle tower.
- **Treasure Valley** is now a big cavern deep underground under the river
  and mountains. Two sloping tunnels lead down: one from the forest's
  underground pool, one from the start of the long cave passage.
- Decorations are kept only near the screen in both directions
  (20 × 20-tile chunks); tiles were already drawn only where the camera looks.
- Chests: one place per 20 columns on the main level, plus one in the sky or
  deep valley above/below it.
- Fixes found by the world check: two cave planks were too wide to drop past,
  the crystal-mesa ruin had no way in, the deep caverns' high planks had no
  steps, and the mountain peak got a step out of its lake.
- Magic now hits another racer even if a slow device skips frames.

## 2026-12-14 — Game World: "Quit the game?" check

- The **← Home** button in Game World now asks **Quit the game?** first
  (Keep playing / Quit), so a stray tap no longer ends a round or a race.

## 2026-12-14 — Game World: ❄️ freeze attacks + 🚪 Kanji doors

- **Freeze attacks** (Treasure Race only): the host turns ❄️ Freeze attacks
  On or Off in the lobby (Off by default). Magic that hits another hero
  freezes them in ice for 5 seconds; answering a word question right breaks
  the ice early. After a hit you wait 8 s before the next one, and a hero who
  just thawed is safe for 3 s. Results show ❄️ froze / 🧊 frozen counts.
  All checks are on the server (migration 0049).
- **Kanji doors**: two tunnel shortcuts (forest mesa A, crystal mesa) have a
  wooden 漢 gate. Answer a word question to open it (wrong = wait 5 s). From
  the far side the gate opens by itself, so it never traps anyone.
- Fixed: after typing a hero name, taps on the race lobby could also press
  the game menu button behind it (e.g. "Back to Gakuzen").

## 2026-12-14 — Game World: no more getting stuck

- Fixed places where a hero could fall in and not get out: the Sakura Cliff
  cave and the forest cavern (missing steps), the tunnel shafts (a tile lid),
  the end of the world next to the temple.
- Fixed one-way drops: you can now walk back west past forest mesa B and the
  mountain tunnel exit, and the castle gate is open (towers lead up to the
  walls and tower tops). The temple, the high sky island and the treasure
  valley island can now be reached.
- New `scripts/check-world.ts` scans the map for traps and unreachable chests.
- Jumping at the top of the water now gets you out onto a bank 2 tiles high.
- New map button **🏠 Stuck? Back to the Home Door** (1 s wait, 5 s in a race).

## 2026-12-14 — Game World: Treasure Race (multiplayer)

- **👥 Multiplayer** on the game menu opens the **Treasure Race** lobby
  (a hero name is asked first). Make a room and share its 4-letter code, or
  type a friend's code to join. 2–4 players; the host presses Start.
- Everyone gets the same 3 sentences and the same chests. Each right word
  is hidden once per player; open a chest first and its word is yours (the
  others see it open and empty). You may hold one copy of each right word;
  putting a word back closes its chest again for everyone. 🔒 locks work as
  alone (a wrong reading locks it for you only).
- 3-2-1-GO, then you see the other heroes running live with their names,
  and a list of who holds how many words. Quick emoji (👋 😂 👍 ❗ 🆘,
  keys 1–5); no typed chat.
- The first to fill all 3 sentences at the 🏠 Home Door wins; the others
  get 60 seconds more. Results 🥇🥈🥉 on every screen, then OK → play on
  alone. No prizes for now (owner's choice).
- Who took which chest, who finished and the places are checked by the
  database (migration `0048_game_race.sql`). Moving heroes and emoji go over
  Supabase Realtime Broadcast (nothing stored). Until 0048 is run,
  Multiplayer stays "coming soon".

## 2026-12-13 — Game World: bigger areas, map, harder chests, heroes and hero names

- **Layered areas everywhere**: the river (cliff cave, stepping stones,
  waterfall cave, island), mountains (long tunnel, crystal caverns, an
  underground pool, a lake), crystal mesas with tunnels, harbor rooftops,
  windmill island, lighthouse and pier, castle **lava moat** and lava gaps
  in the secret tunnel, sky islands with a lake and waterfall, and a ruined
  temple in Treasure Valley. Touching lava sends you back to safe ground.
- **🗺️ Map** button (or M): mini map around you with a red "You are here"
  dot, chests, the Home Door and a strip of all areas. Sound key is now N.
- **Phones**: turning the phone refits the game to the screen; pinch and
  double-tap zoom are blocked, like a real game.
- **Test password** screen before the game (checked on the server only,
  remembered 30 days on that device). Ask the owner for the password.
- **Harder chests**: 15 per round. Wrong words are look-alikes of the right
  ones (e.g. 学校 vs 学生) plus other words. About 1 in 3 chests (always at
  least one right word) is 🔒 locked: answer how a kanji is read (3
  choices); a wrong answer keeps it shut for 5 seconds.
- **Choose your hero**: Explorer, Ninja Girl, Little Robot, Samurai Fox,
  each with all moves. Picked on the first Start, changed any time with the
  🧑 Character button; remembered on the device.
- **Hero names** (migration `0047_game_hero_names.sql`): 2–12 letters or
  numbers (English, 日本語, नेपाली), no spaces; every name is different
  ("Aryan" and "aryan" count as the same); rude and staff-looking names are
  refused; can be changed up to 5 times a day (✏️ on the hero screen). The
  name shows above the hero.

## 2026-12-13 — Game World: Treasure Hunt puzzle, explorer, start menu, sounds

- **Puzzle rounds** replace the free word chests. Each round shows 3 N5
  sentences, each with a missing word (＿＿). 9 chests hold the 3 right
  words and 6 wrong ones. Collect words in the bag (5 max; drop a word back
  from the 🎒 list), bring them to the 🏠 **Home Door** in the village and
  fill the blanks. Stars: ⭐⭐⭐ = no mistakes and under 4 minutes,
  ⭐⭐ = up to 2 mistakes, ⭐ otherwise. Then the next round, with words
  hidden farther away. A compass arrow helps after 2 minutes (30 s on Easy).
  60 sentences (10 kinds × 6) in `src/game/puzzles.ts`; all are used
  before any repeats.
- **Treasure explorer** replaces the stick figure: 30 animation frames.
  Breathing, blinking, panting after running or a big fall, looking around,
  fixing the hat, checking the compass, 8-step run, jump/fall/land, swim.
  The scarf is the player's colour. The magic is now golden **lantern
  light**, with an amber phone button.
- **Start menu** over the moving world: ▶ Start Game, 👥 Multiplayer
  (coming soon), ⚙️ Settings (sound, background volume, Easy/Normal
  controls; remembered on the device), ❓ How to Play (3 picture cards),
  ← Back to Gakuzen.
- **Sounds** made by code (no files): footsteps, jump, land, lantern
  whoosh, chest creak, collect chime, splash, right/wrong, round fanfare;
  background birds, river, wind and cave drips by area. Nothing plays
  before the first tap. 🔊/🔇 button (or M) is remembered.
- No database change.

## 2026-12-13 — Game World: treasure chests + magic shot

- 50 treasure chests across the world (one per 1,000 px: ground, roofs,
  ledges, caves, castle, clouds). Each holds an N5 word.
- **Magic**: F (or X) on a keyboard, purple ✨ button on phones. Shoots a
  glowing orb the way you face; it opens a chest from a distance. Walking
  into a chest opens it too.
- The word pops out and flies into your **backpack** (🎒 top right; tap it
  or press B for the list: word, reading, meaning in English/Nepali).
- Words are a fixed N5 list in the game (`src/game/words.ts`); collected
  words last for this visit only. No database change.

## 2026-12-13 — Game World, first playable part (Phaser 3)

- New page **Game World** (MENU → 🗺️, `/game`, login required): a giant
  side-view world, 50,000 × 4,000 pixels, with 10 areas (village, farm,
  forest, river + waterfall, snow mountains, caves + underground passage,
  harbor, castle + secret tunnel, sky islands, treasure valley).
- Run, jump, land on platforms, swim; the camera follows you and the world
  scrolls left/right and up/down. Keyboard (A/D or arrows, Space) or, on
  phones/tablets, a joystick and Jump button. Turn phones sideways.
- No database change yet. Treasure chests, Japanese questions and
  multiplayer come in the next stages (see docs/GAME_WORLD.md).

## 2026-12-10 — Roles, permissions and blocking

Database: migration `0046_roles_permissions.sql` (run in Supabase before merging).

- Five roles: Admin, Sub-admin, Teacher, Senior, Student (set on a student's admin page).
- Admin → Roles & Permissions: tick what each role can use and which admin pages it can manage.
- Student admin page → Block features: lock N5–N1, aquarium, fishing and more for one person, with a reason; untick to unblock.
- Blocked people see a 🔒 screen with the reason; blocked JLPT levels show 🔒 on the level card.
- Sub-admins and others only see the admin pages ticked for them and can never change the Admin, other staff or themselves. All checked in the database and logged.

## 2026-12-10 — Coupon codes

Database: migration `0045_coupons.sql` (run in Supabase before merging).

- Admin → Coupons: make 8-character codes for free credits (credits, how many people, on/off, who used it).
- Students: Settings → 🎟️ Redeem a code.

## 2026-12-10 — Phone notifications

Database: migration `0044_push_notifications.sql` (run in Supabase before merging).
Vercel: 4 new settings made on Admin → Phone Notifications (see PR).

- Students: Settings → Phone notifications → Turn on (iPhone: Add to Home Screen first).
- Pushes: admin messages, friend requests/accepted, hungry fish (once a day, 18:00 JST).
- Admin → Phone Notifications: one-time key setup and a send form.
- What's-new draft with a "Show me how" tour.

## 2026-12-10 — Calm fish, small pearls, unlimited selling

Database: migration `0043_aquarium_sell_unlimited.sql` (run in Supabase before merging).

- Fish swim slowly and calmly and use the whole tank (also full screen).
- Event creatures move slower and spread over more of the tank; pearls and
  shells are half size.
- Selling fish/creatures: unlimited (admin can set a daily limit again).

## 2026-12-10 — Country flag, rainbow Decorate button, full-screen aquarium

Database: migration `0042_aquarium_flag.sql` (run in Supabase before merging).

- Free "My country's flag" for the aquarium (own spot, waves; friends see it).
- 🎨 Decorate button: animated rainbow with shine and sparkle.
- Tap any aquarium (own or a friend's) to watch it full screen; turned
  sideways on an upright phone; ← Back closes.
- Draft announcement + "Show me how" tour.

## 2026-12-10 — "What's new" announcements with guided tours

Database: migration `0041_announce_whats_new.sql` (run in Supabase before merging; inserts drafts only).

- 5 ready-made announcement drafts (en/ja/ne, each with a picture) for the
  last 3 days' features: aquarium decorations, selling fish, daily goals, the
  new Home, special event creatures; plus one "What's new" popup draft.
  Admin → Events & Announcements / Popup Announcements → Publish.
- Students see "▶ Show me how" on these announcements: it opens a guided
  tour with glowing arrows (Next / Got it / Skip) on the right page.
- Event pictures can ship with the site (`site/…` → `public/announce/`).

## 2026-12-10 — Aquarium decorations + diver

Database: migration `0040_aquarium_decor.sql` (run in Supabase before merging).

- **New realistic tank for everyone (free):** deep teal water, light rays
  and a rippling surface, pale sand with moving light patterns, a big
  driftwood log, mossy boulders, corals and plants, and dark edges.
- **6 helpful items** (work only while placed): air bubbler (each feed lasts
  10% longer), auto-feeder (once a Japan day the hungriest fish gets +4 h
  free, when the student opens the dashboard or My Aquarium), water filter
  (feed 12 h further ahead), thermometer (hours left above each fish) — one
  equipment at a time; feeding ring in the back corner (feeding −1 credit);
  snail on a side floor (creatures: every 5th feed counts twice).
- Every decoration is a real 3D object in the water (lantern glows, chest
  lid opens, cherry petals fall, bamboo and seaweed sway, volcano bubbles);
  the diver is a 3D scuba diver who swims around and can be tapped.
- My Aquarium has a **🎨 Decorate** button. Students choose a spot (background,
  sand, left, center, right, back corner, diver) and buy an item for it with
  credits. Each item is bought once and kept forever, even when taken out.
- 18 decorations, all original designs: red torii gate, stone lantern,
  bonsai, treasure chest, red bridge, bamboo water spout, sakura branch, kanji
  stone (shows your heaviest fish's kanji), daruma, small castle, seaweed,
  bubble volcano; Mount Fuji / summer festival / deep ocean backgrounds;
  white / black / pink sand.
- **🤿 Diver** (700): swims around the tank; tap it to feed every hungry fish
  (under 12 h left) at the normal price.
- Friends and profile visitors see the decorations.
- Admin → Aquarium → 🎨 Decorations: price and on/off per item, how many were
  bought and placed, and credits spent.

## 2026-12-10 — Daily goals reminder

Database: migration `0039_daily_goals.sql` (run in Supabase before merging).

- Students get a small **📋 button** (bottom right) with a red number: how
  many of today's goals are left. Tapping it opens a closable popup.
- Today's goals (Japan day): answer 10 quiz questions, study 10 flashcards,
  and play 1 round of Kanji Fishing (only for people who can fish today).
  A "🐠 空 is hungry — about 5 h left" line shows when an aquarium fish has
  under 12 hours left.
- When every goal is done: **Collect +5 credits** (once a day).
- The popup opens by itself once a day while goals are left, after the
  welcome animation, daily bonus and other popups. "Hide until tomorrow"
  hides the button for the rest of the day.
- The button is hidden during a quiz, a flashcard session and fishing.
  Teachers and admins don't get it. English, Japanese and Nepali.
- Fixed an old database test that failed on some weekdays.

## 2026-12-09 — Sell aquarium fish

Database: migration `0038_aquarium_sell.sql` (run in Supabase before merging).

- Every living fish and event creature in My Aquarium has a **💰 Sell**
  button. After "Sell 山?" → Sell, the player gets credits and the fish
  leaves the tank.
- Prices: kanji fish by JLPT level (N5 100, N4 120, N3 150, N2 175, N1 200;
  ✨ golden × 2); creatures by rarity (common 200, rare 250, epic 350,
  legendary 500). At most 3 sales a day (Japan time).
- Admin → Aquarium → "💰 Selling fish": change every price, the golden
  multiplier and the sales a day (0 = selling off). New boxes: Sold and
  Credits paid out. The activity feed shows "student1 sold 鯨 (+400 credits)".
- Nothing is deleted: a sold fish keeps its row (marked sold). The same catch
  can't be added or sold twice. Credits from selling are spendable only (no
  growth level).

## 2026-12-09 — Admin: Kanji Fishing pages in Japanese and Nepali

No database change. The six Kanji Fishing admin pages (Kanji Fishing, Match
results, Leaderboard & activity, Aquarium, Species Library, Special Events),
their forms, their success/error messages and the "🎣 Kanji Fishing" menu
group now follow the language picker (English / 日本語 / नेपाली). English text
is unchanged. In the activity feed, feeds of the same fish by the same person
in a row are merged into one line, e.g. "student1 fed 苦痛 ×7 (−35 credits)".

## 2026-12-09 — Admin: fishing leaderboard & activity

Database: migration `0037_admin_fishing_leaderboard.sql` (read-only, admins only).

- Admin → Kanji Fishing → 🏆 Leaderboard & activity.
- Leaderboard: Solo or Battles; this week / this month / all time (Japan
  time); rank by total kg, fish, rounds, golden fish or biggest fish
  (solo) or wins, played, kg, win % (battles). Everyone is listed, also
  players hidden from the public ranking; names open the student page.
- Activity: newest-first feed of rounds, records, golden fish, battles
  and invites, special species, aquarium (added, fed, died) and passes;
  filter by type, today / 7 / 30 days, search by username; refreshes
  every 30 seconds.

## 2026-12-08 — Aquarium guide (guided arrows)

No database change.

- First-time players get a 4-step guide after their first catch: a glowing
  frame and speech bubble point at "My aquarium" on the fishing results,
  then "Add a fish", then the fish to add (with its price), then Feed
  ("Got it!"). Taps go straight to the glowing button.
- Shown only while the player has caught fish but never added one; it stops
  by itself after the first fish. "Skip" turns it off on that phone.
  English, Japanese and Nepali; no animation with "reduce motion".

## 2026-12-08 — Home: removed Today's goal and "Almost!" badge

No database change.

- Removed the "Today's goal" bar and the closest-badge box ("Almost! 73%")
  from Home (owner's request). The gold badges card keeps the won badges.

## 2026-12-08 — New Home dashboard (design A)

No database change.

- Compact white welcome card: level ring, waving "Welcome back", flag,
  username, role, 🔥 study streak, progress to the next level.
- New "Today's goal" bar (a quiz + flashcards today).
- Badges card in gold: won badges pop in with a shine, plus the badge you
  are closest to ("Almost! 2/5"). Tapping opens My Page → badges.
- Quizzes / Credits / Lifetime count up; Start quiz bar shines.
- 4 tiles: Flashcards as a purple book (単語帳, cards due and to review),
  Kanji Fishing (swimming fish; live "Opens in…" countdown on closed days),
  My Aquarium (bubbles), Study Notebook.
- Recent results with a score bar; Friends list with online friends first,
  their level in brackets (e.g. mai_tanaka(5)) and a "Challenge" button
  that opens a fishing battle invite.
- Removed from Home: the "Learning sections" boxes (JLPT is the Start quiz
  button; Driving / Daily life were "coming soon"). Other links are small
  buttons at the bottom. Animations stop when the phone's "reduce motion" is on.

## 2026-12-08 — Admin menu in groups

No database change.

- The admin menu is now a sidebar with 6 groups: Overview, People,
  Communication, Learning, Kanji Fishing, Site Settings. The page you are on
  is highlighted.
- On iPad and phone: one "☰ Admin menu" button (showing the page you are
  on) that opens the same list.

## 2026-12-08 — Kanji Fishing open days

Database change: **`0036_fishing_open_days.sql`** (run it in the Supabase SQL Editor).

- Students can play Kanji Fishing (rounds and battles) only on open days,
  Japan time: **Saturday and Sunday** to start with. Teachers and admins can
  always play.
- On a closed day students see "Kanji Fishing is closed today", the open
  days, and a countdown to the next opening (in their own time). Storage,
  aquarium and collection book stay open. A round or battle that already
  started may finish.
- **Admin → Kanji Fishing → Open days**: on/off, which days, all day or
  opening hours, and whether students can play right now.

## 2026-12-08 — Event creatures in the aquarium (special event species, Part 2)

Database change: **`0035_aquarium_species.sql`** (run it in the Supabase SQL Editor after 0034).

- **My Aquarium → Event creatures**: put each species you caught into your
  aquarium — free, one of each species. They never die.
- They move the way their kind moves: fish swim and turn, eels snake up and
  down, crabs walk sideways on the sand and stop, jellyfish rise and sink,
  turtles and rays glide, shells sit on the sand and shine, gadgets bob.
- **Feed** is free, once a day (Japan time) per creature, and only makes it
  grow: a little bigger each time, full size (2×) after 30 feeds.
- **Friends list**: a 🐠 Aquarium button next to each friend's name opens
  their aquarium on their profile, creatures included.

## 2026-12-08 — Special event species (Part 1)

Database change: **`0034_event_species.sql`** (run it in the Supabase SQL Editor).

- **Admin → Species Library**: the 100 species (fish, crabs, lobsters, eels,
  jellyfish, shells, gadgets…) with pictures, name (English + Japanese),
  kind and rarity. Search, filter, edit, add new ones with your own picture
  (PNG/WebP, see-through background, 1 MB max), or hide one.
- **Admin → Special Events**: choose dates, a title and message, and the
  species. For each species: chance (1 in N per round), total limit,
  per-player limit, who (everyone / level X+ / a class), where (solo /
  battle / both), bonus-question JLPT level, bonus credits, and a 🔔 to
  everyone (legendary only). Modes: 🧪 test (only admins see it), live, off.
  See who caught what. An event with catches can't be deleted (switch it off).
- **In Kanji Fishing**: during a live event a creature may swim across the
  pond. Tap it → a 10-second bonus kanji question (the round clock stops).
  Right → a big see-through "Congratulations!" and it goes into your
  collection; wrong → it gets away (no heart lost). In battles it appears
  only for you and the battle clock keeps running.
- **Collection book** (`/fishing/collection`): every species, caught ones in
  colour, the rest as "???" shadows. Banner with the event on the fishing
  start screen.
- Credits are never spent to get a chance. Part 2 (aquarium, "View aquarium"
  in friends) comes later.

## 2026-12-08 — New About page (3D, animations, Google-friendly)

No database change.

- **/about** is now a full page that invites people to sign up:
  - a 3D scene at the top: Mt Fuji at dawn, a torii gate in a lake, falling
    sakura petals and kana / kanji drifting upwards;
  - 学善 written stroke by stroke in the real stroke order, with what the
    name means;
  - Gakuzen in numbers (6,500+ questions, 5 levels, 60 badges, 3 languages,
    free) counting up;
  - "Did you know?": 安 melting into あ, 阿 into ア …;
  - six features, each with a small live demo (quiz, flashcards, Kanji
    Fishing, battles, levels and badges, learning together);
  - three steps to start, questions and answers, and a final "Create free
    account";
  - a "Create free account" bar at the bottom while scrolling (visitors
    only); logged-in people see "Go to my dashboard".
- For Google: a proper title and description in each language, structured
  data (organisation, website, about page, questions), a canonical address,
  plus a new **sitemap.xml** and **robots.txt** for the whole site.
- The 3D part loads after the text, pauses when off screen, and shows one
  still picture for people who turned on "reduce motion".

## 2026-12-08 — Kanji Fishing: game over after 2 wrong fish + Match results

Database change: **`0033_fishing_game_over_results.sql`** (run it in Supabase).

- Normal Kanji Fishing rounds (not battles) have **2 hearts ❤️❤️**. A wrong
  fish breaks a heart and still takes 3 seconds off the clock. The 2nd wrong
  fish is **Game over!** The fish caught before it still count. A kanji
  that swims away does not cost a heart.
- After the 1st wrong fish a big **"❤️ Last chance!"** pops up over the pond
  and fades out after about 1.5 seconds. Taps go straight through it, so the
  game keeps going underneath.
- **Admin → Kanji Fishing → 📋 Match results**: every finished round and
  battle, newest first (Japan time): player(s), fish, kg, wrong fish,
  credits paid, and the result (time's up / game over / winner / draw /
  someone left). Filter Rounds / Battles and search by username.

## 2026-12-07 — Fix: admin panel crashed ("Application error")

No database change.

- The admin (and teacher) dashboard crashed as soon as anyone had spent
  credits in the **Aquarium**: the "Credits" box had no name for that kind
  of credit, and a missing text made the whole page fail.
- Added the name (Aquarium / 水族館 / एक्वेरियम), and a missing text can no
  longer crash a page: it now shows the plain name instead.

## 2026-12-07 — Kanji Fishing battle ⚔️

Database change: **`0032_fishing_battle.sql`** (run it in Supabase).

- **Battle a friend** (Kanji Fishing page, ⚔️ on the Friends list and on a
  friend's My Page): pick a level (all levels or N5–N1) and invite a friend
  who is online.
- Your friend gets a pop-up on whatever page they have open: **Accept** or
  **No thanks**, with 60 seconds to answer.
- You both fish in **one shared pond**, live. Both see the same kanji; the
  first to catch the right fish gets it and the next kanji comes. A wrong
  fish = 3 seconds without fishing. A kanji nobody catches swims away after
  8 seconds.
- Both pay the normal price (10 credits). Caught fish go to the fish storage.
  After 60 seconds the most kg wins; the same kg is a draw. Leaving (or
  disappearing for 15 seconds) loses.
- **Battle history** on the Kanji Fishing page (wins, losses, draws).
- 3 new badges: First Battle, First Victory, Battle Champion (10 wins). My
  Page now has **60 badges**.
- **Admin → Kanji Fishing**: a "possible farming" list. It shows pairs who
  battle a lot where one side almost always wins, the loser catches almost
  nothing, or battles often end with someone leaving.

## 2026-12-07 — Twice as many badges 🏅

Database change: **`0031_more_badges.sql`** (run it in Supabase).

- My Page badges go from **30 to 57** (3 more come with the friend battle).
- Bigger goals: 250 and 500 quizzes, 2,500 and 5,000 answers, 50 and 100
  perfect scores, 14- and 100-day streaks, growth level 30, 1,000 grammar
  answers.
- Kanji Fishing: first catch, 50 fish, 500 fish, golden fish, 100 kg caught,
  Top Fisherman of a week.
- Aquarium: first fish, 5 fish alive at once, a fish with strength 10 and
  30, a fish kept alive for 30 days.
- Friends: 1, 5 and 20 friends. Flashcards: first card, a 7-day flashcard
  streak, 1,000 cards.
- Each badge has its own "what it means" and "how to get it" in English,
  Japanese and Nepali, and the "You won a badge!" pop-up shows them. Badges
  already earned (for example by catching fish before today) are congratulated
  once.

## 2026-12-07 — Aquarium 🐠

Database change: **`0030_aquarium.sql`** (run it in Supabase).

- New page **My Aquarium** (MENU → Aquarium): put fish you caught in Kanji
  Fishing into your aquarium for **200 credits** each.
- **Feed** a fish for **3 credits** (a red "−3" floats up): it gets **+24
  hours** (up to 7 days ahead) and **+1 strength**. Fed fish grow bigger.
  When a fish's time runs out it dies and goes to the 🪦 Memorial.
- A realistic **3D tank**: real-looking fish with scales, gill plates, big
  eyes, see-through fins and swishing tails, in six designs by JLPT level
  (N5 mackerel, N4 rainbow trout, N3 sunset bream, N2 red snapper, N1 koi;
  golden catches are Golden). Sunlight ripples on the sand, seaweed, rocks
  and bubbles. Phones without 3D get a simple 2D tank instead.
- The food is tiny hiragana that sink into the water; the fish swim to it
  and eat it. Genki fish (lots of time, many feeds) swim fast; hungry fish
  swim slowly. Each fish shows its time left; under 12 hours it says
  "Hungry!".
- **My Page** shows the aquarium; friends (and other students) can see the
  living fish and how many are in the memorial.
- New admin page **Admin → Aquarium**: change the prices (fish, feed) and
  times (per feed, most ahead), and see every aquarium, the strongest fish
  and dead fish. Changes are in the Admin Log.

## 2026-12-07 — Welcome animation: 4 seconds + Admin → Welcome Animation

Database change: **`0029_welcome_settings.sql`** (run it in Supabase).

- The welcome animation now lasts **4 seconds**: the opening plays a little
  slower, then the logo gently floats, cherry petals fall down the screen
  and the shine passes over the name again before it fades. Tap or Skip
  still ends it at once; "reduce motion" still gets a short fade.
- New admin page **Admin → Welcome Animation**: on/off for everyone, how
  long it lasts (2–10 s) and how often it can play per account (every
  1–168 hours, default 3). A Preview plays it in English / 日本語 / नेपाली
  with the typed length (nothing saved). Changes are in the Admin Log.

## 2026-12-07 — "Welcome to Gakuzen" every 3 hours

Database change: **`0028_welcome_every_3_hours.sql`** (run it in Supabase).

- The welcome animation now plays at most **once every 3 hours** per
  account (any phone or computer) instead of once a day, on the first
  dashboard visit after the 3 hours. Reloading, other pages and other
  devices within the 3 hours don't play it again.
- It no longer depends on the daily login bonus: it also plays when the
  bonus was already shown today (or is set to 0). When both are due, the
  welcome comes first, then the bonus pop-up.
- The daily bonus is unchanged (once a day). Not shown in admin "View as"
  preview.

## 2026-12-07 — Quiz picker hint + daily "Welcome to Gakuzen"

No database change.

- **Quiz picker (`/jlpt`):** the orange "Now choose the test type" bar under
  the level cards is gone. Instead, once a level is picked, the four test-type
  cards (Kanji / Vocabulary / Grammar / Mixed) hop and glow one after
  another, in their own colours, until one is chosen. The hint is still read
  out to screen readers. With "reduce motion" on, the cards stay still.
- **Daily "Welcome to Gakuzen":** a full-screen animation (logo spins in,
  rings, flying cherry petals, the letters drop in, a shine passes over the
  word, 学善 and "Let's study today! 🌸"), then it fades away. Under 2 seconds
  (about 1.95 s); a tap anywhere or **Skip** ends it at once. English /
  日本語 / नेपाली (the spaced-out capitals are only used in English, so
  Nepali letters stay joined). With "reduce motion" on, only a short fade.
- It plays **once a day per account** (Japan day, any device), on the first
  dashboard visit, together with the daily login bonus: welcome first, then
  the bonus pop-up. It uses the same "seen today" record as the bonus, so
  reloading or opening another device the same day does not show it again.
  Not shown in admin "View as" preview.

## 2026-12-07 — Real Privacy Policy and Terms pages

No database change.

- **Privacy Policy** (`/privacy`) and **Terms and Conditions** (`/terms`)
  replace the "placeholder" pages, in English, 日本語 and नेपाली. Public (no
  login needed).
- Every sentence describes what Gakuzen really does, checked against the
  database: what is collected, how it is used, **who can see what** (members,
  friends, the person who invited you, meeting rooms, teachers — including
  that class teachers see name, email, credits, answers and Study Notebook —
  and admins), Settings choices, cookies (login, language, invitation, admin
  preview — no advertising or analytics), the two services used (Supabase,
  Vercel), how long things are kept and what stays after an account is
  deleted, security, children and schools, and how to ask for a copy,
  a correction or deletion (Contact page). The Terms cover accounts, fair
  use, what you write, credits (no money value), the JLPT disclaimer (not
  connected with the Japan Foundation / JEES), content, teachers, suspension
  and responsibility. Nothing invented: no company name, country law or
  minimum age is stated (see PROJECT_DECISIONS.md).
- New layout: coloured header with a Privacy / Terms switch and the "Last
  updated" date, four "at a glance" cards, a list of contents (fold-out on
  phones, beside the text on computers), numbered sections, a Contact box.
  Browser tab titles per language.
- The long texts live in `src/lib/i18n/legal/` (only the two pages load them,
  so other pages don't get bigger).

## 2026-12-07 — Contact Us page + Admin → Messages

Database (`supabase/migrations/0027_contact_messages.sql`, new — run in the
Supabase SQL Editor after 0026 and before merging; safe to run twice; changes
no existing data).

- **Contact Us page** (`/contact`, for everyone, logged in or not): a colourful
  header, a form (topic chips: Question, Problem, School / teacher,
  Partnership, Other; name; email; message with a counter), quick answers
  (password, levels, Kanji Fishing, wrong question, schools) and a "For
  schools & teachers" card. Phones: one column; computers: form and quick
  answers side by side. English, 日本語, नेपाली. Logged in: name and email are
  filled in. After sending: a thank-you card.
- Messages are **saved in Gakuzen** (owner's choice — no email is sent and no
  email address is shown on the page). Every admin gets a **🔔** for each one.
- **Admin → Messages**: New / Done / All, who sent it (account if logged in),
  language, the message, **Reply by email** (opens your email app with their
  address), **Mark done** / **Mark as new**, **Delete** (for spam). All logged.
- Spam limits: 3 messages an hour from the same email or account; at most 30
  messages in 10 minutes for the whole site; a hidden field catches bots.
- View As: sending is switched off.

## 2026-12-07 — 🔔 Notifications open as a popup

No database change.

- Tapping the **🔔 bell** (or the *Notifications* tile in MENU) now opens a
  **popup over the page** instead of a new page: the newest 20 notifications,
  "New" on the ones not seen yet, a **×** close button (also closes with a tap
  outside or Escape) and **See all →** for the full Notifications page.
- Opening the popup clears the red number (not during View As). Tapping a
  notification closes the popup and opens what it is about.

## 2026-12-06 — Notifications (🔔 bell) for everyone

Database (`supabase/migrations/0026_notifications.sql`, new — run in the
Supabase SQL Editor after 0025 and before merging; safe to run twice; changes
no existing data).

- **🔔 bell** at the top of every page (phones: between Start quiz and MENU;
  computers: in the link row), with a red number for new notifications. Also a
  **Notifications** tile in MENU. Phones narrower than 420 px now show the
  logo picture without the word "Gakuzen" so everything fits; under 360 px the
  bell is only in MENU (red dot on MENU).
- **Notifications page** (`/notifications`): newest first, the last 60 days;
  new ones are marked "New"; opening the page clears the red number. Tap one to
  open the page it is about. English, 日本語, नेपाली.
- What sends one: Kanji Fishing (someone asks to play or asks for a pass → every
  admin; the answer → the person; a reminder one day before a pass ends);
  friend request / request accepted; a new level (at level 5 with a Kanji
  Fishing hint); a new badge; a new event or announcement for you; being in a
  new meeting room.
- A notification can never stop the real action: if saving one fails, the
  quiz answer, badge, friend request… still works.

## 2026-12-06 — Kanji Fishing passes (play below level 5 for a while)

Database (`supabase/migrations/0025_fishing_passes.sql`, new — run in the
Supabase SQL Editor after 0024 and before merging; safe to run twice; changes
no existing data).

- **Admin → Kanji Fishing → Give a pass**: search a person by username or
  name, choose **1 day**, **7 days**, **30 days** or **Pick a date** (the pass
  then lasts until the end of that day, Japan time), press **Give pass**.
- During the pass they can play **without asking**, even below level 5 (a
  round still costs 10 credits). Their Kanji Fishing page shows
  "🎟️ Special pass until 13 Dec, 23:59 GMT+9".
- When the pass ends, the normal rule is back (below level 5 = locked; at
  level 5+ they ask, unless Auto-approve is on). Fish, storage and ranking
  stay.
- The **Passes** list shows every running pass with its end date and who gave
  it: **+7 days** extends it, **End now** ends it. A pass lasts at most a
  year. Every pass given or ended is written to the Admin Log.
- **Ask for a pass**: below level 5 the Kanji Fishing page has an **Ask for a
  pass** button (one tap). Admins get a 🔔 notification and see the request in
  **Admin → Kanji Fishing → Asking for a pass** with **1 day / 7 days / 30
  days** and **Decline**. After a decline the person can ask again after a day.

## 2026-12-06 — Fix: Admin → Kanji Fishing → Auto-approve button

Database (`supabase/migrations/0024_fishing_auto_approve_fix.sql`, new — run
in the Supabase SQL Editor; safe to run twice; changes no data).

- "Turn Auto-approve on / off" failed on Supabase with "UPDATE requires a
  WHERE clause": Supabase refuses a change without "which row" when it comes
  from the website, and the 0023 function didn't say which settings row. It
  now changes only the one settings row.
- New database test: every database function is checked for an UPDATE or
  DELETE without WHERE (the local test database doesn't have Supabase's rule,
  so this is how such a mistake is caught before it reaches the site).

## 2026-12-06 — Kanji Fishing: new rules (credits, weight, storage, Top Fisherman, access)

Database (`supabase/migrations/0023_fishing_rules.sql`, new — run in the
Supabase SQL Editor before merging; safe to run twice; deletes no data: old
rounds and the credits they gave stay).

- **A round costs 10 credits** (spendable credits only — the level never goes
  down), taken when you press Start. Stop = no refund. Start is off with less
  than 10 credits. Fishing gives no credits back.
- **Kanji from all levels, N5–N1**, mixed. Each fish has a **weight** by level:
  N5 0.5–2 kg, N4 1–4, N3 2–7, N2 4–12, N1 8–25 kg; golden fish weigh twice as
  much (about 1 in 8). Heavier fish are drawn bigger (other fish come in all
  sizes, so the size never gives the answer away). "+12.4 kg" on each catch.
- **A wrong fish takes 3 seconds off the clock** ("−3 s", the clock flashes)
  and resets the combo. A fish that swims away = the word is lost.
- **Fish storage** (`/fishing/storage`): every fish caught, with kanji,
  reading, level and weight; totals, by level, the heaviest fish.
- **Top Fisherman**: most kg this week (Japan week from Monday), top 10 plus
  your own rank; "show me" off = not shown to others.
- **Who can play**: level 5 and up, after an admin says yes — or everyone at
  level 5+ when **Admin → Kanji Fishing → Auto-approve** is on. Admins can
  always play. Below level 5 the page says which level opens it; at level 5+
  there is an **Ask to play** button (then "waiting"; if declined, ask again).
- **Admin → Kanji Fishing** (new): Auto-approve switch, requests with
  Approve / Decline, everyone decided (with level, fish and kg; take access
  away or give it back), this week's rounds and kg. Every change is in the
  Admin Log.
- Fixed: nearly every fish was golden (the database reused the shuffle's
  random number). Now about 1 in 8.
- The first version's functions are switched off (`start_fishing`,
  `finish_fishing`, `fishing_overview`); their tables and credits are kept.

## 2026-12-06 — Kanji Fishing: pond no longer goes blank after a wrong fish

No database change. Tapping a wrong fish shook the pond by rebuilding that
part of the screen, which threw away the 3D pond (it went blank while the
word and timer went on). The shake is now an animation on the same pond.
The browser test checks the pond is still drawn, with fish, after a wrong tap.

## 2026-12-06 — Kanji Fishing (3D game with sound)

Database (`supabase/migrations/0022_kanji_fishing.sql`, new — run in the
Supabase SQL Editor before merging; safe to run twice; changes no existing
data, adds the credit kind `game`).

- **MENU → Kanji Fishing** (🎣) and a card on Home. Levels N5 and N4.
- A 60-second round in a 3D pond (three.js): a kanji word at the top, many
  fish swimming at different depths with readings (the word's near-miss
  readings too). Tap the right one → it leaps out with a splash. A wrong fish
  darts away and the combo resets. If the right fish swims away, the word is
  lost ("Got away! 空 = そら"). ✨ Golden fish ×3. Combo bonus.
- Sounds made in the browser (catch, splash, wrong, got away, ticking in the
  last 5 s, fanfare, soft water) with a 🔊 / 🔇 button that is remembered.
- The database works out the score from what happened to each word, and only
  50+ seconds after the start. 1 credit per fish, at most 10 a Japan day
  (they count toward levels). Weekly top 10 per level (Japan week from
  Monday); "show me" off = not shown to others. Usernames only.
- Pull-to-refresh is off inside the round (swiping is part of the game).
  English, Japanese and Nepali.

## 2026-12-06 — Loading screen

No database change. When a page is slow, a loading screen shows (owner's
choice of three): the Gakuzen logo gently bouncing, sakura petals drifting
down, "Loading ● ● ●" and a card "Learn while you wait" with a random easy
N5 word (reading, word, meaning — in Nepali on Nepali screens).

- Link to link: after half a second the screen covers the page area under
  the header and tab bar (`components/navigation-progress.tsx`).
- Opening the site / a reload of an everyday page (Home, JLPT, Notebook,
  Flashcards, Friends, Meetings, Invite, Rules, Settings): shown straight away
  while the page loads (`loading.tsx` in those folders); the header and tab
  bar now load on their own (a plain header with the logo shows for that
  moment). Admin, teacher and detail pages don't get it there: it would make
  their "not found" answers (e.g. the admin area for non-admins) come back as
  "200 OK" instead of "404".
- Quick pages don't flash it; still pictures for "reduce motion".

## 2026-12-06 — Pull down to reload

No database change. On phones and tablets, pulling down hard at the top of
any page now reloads it (owner: simple, everywhere — the installed app,
browser tabs, during a quiz, while typing). A round arrow follows the finger,
turns blue when the pull is far enough (about 160 px of finger travel), and
letting go reloads. If the page is a little way down, the same swipe first
scrolls to the top. A box that is itself scrolled (e.g. the members list)
just scrolls. Component: `components/pull-to-refresh.tsx` (in the root
layout).

## 2026-12-06 — Members list in meeting rooms

Database (`supabase/migrations/0021_meeting_members.sql`, new — needs 0020;
run in the Supabase SQL Editor before merging; safe to run twice; changes no
data): `meeting_room_members(room)`.

- Inside a meeting room, everyone in the room sees who else is in it
  (owner's choices): username, an Admin / Teacher label, "(You)", and a green
  dot for people online now (last 5 minutes, like the dashboards; people who
  turned off "show me" in Settings never get the dot). Online first, then
  admins, teachers, students; up to 300 names and "+N more".
- iPad landscape and computers: a "Members" column to the right of the chat.
  Phones and narrow screens: tap "👥 N people" in the room header to open it.
  Refreshed every 30 seconds.

## 2026-12-01 — Meeting rooms

Database (`supabase/migrations/0020_meeting_rooms.sql`, new — run in the
Supabase SQL Editor before merging; safe to run twice).

- **Admin → Meeting Rooms**: only admins open, edit and close rooms. Who can
  join: whole roles (all students / teachers / admins / roles added later —
  "live", so people who get the role later are in too) and/or people found
  with a search bar (username or name). Admins can open every room.
- **MENU → Meetings** (💬 in the top bar on computers), only for people who
  are in an open room; red number = rooms with new messages. The chat
  updates every 3 seconds while it is on screen; text and emoji only (1,000
  characters, 20 messages a minute, 5,000 per room). Enter sends on
  computers (never while a Japanese / Nepali keyboard is still converting);
  the bottom tab bar is hidden inside a chat. Admins can delete a message.
- **Closing** (owner's choice: lock → download → erase): Close locks the room
  (nobody can write, members no longer see it) → **Download PDF** (made on the
  admin's device: every message with name, role, date and time in Japan
  time; Japanese, Nepali and emoji fonts included) → only then **Erase from
  server** deletes the room and all its messages. One line stays in the Admin
  Log (name, dates, counts — never the messages). A closed room can be
  reopened until it is erased.
- View As can read a room but not send. English, Japanese and Nepali for
  members; the admin pages are in English.
- New package `pdfkit` (0.17.2) and free fonts in `public/fonts/pdf/` (SIL
  Open Font License), loaded only when an admin makes a PDF.

## 2026-12-01 — Logged in? The website opens Home

No database change. Someone already logged in who opens the website
(gakuzen.com), Login or Sign up now goes straight to Home (`/dashboard`)
instead of the front page or the login / sign-up forms. Done in
`src/middleware.ts` (`GUEST_ONLY`, page opens only, so the forms themselves
keep working). About, Privacy, Terms, Contact and the App page still open
normally. `/friends` was added to the pages that need a login.

## 2026-12-01 — A more professional welcome card

No database change. The Home welcome card is now navy (owner's choice of
three designs): "WELCOME BACK" in small capitals (no 👋), flag + username +
role, the won-badge icons under the name, a level ring on the right (like My
Page) and a thin progress bar with the level name and the credits to the
next level. Component: `components/home-hero.tsx`.

## 2026-12-01 — Friends

Database (`supabase/migrations/0019_friends.sql`, new — run in the Supabase
SQL Editor before merging; safe to run twice).

- **MENU → Friends** (and "Friends" in the top bar on computers) with three
  tabs: **Friends** (flag, username, level, 🔥 streak, "Studied today ✓",
  last active; Remove), **Requests** (Accept / Decline requests to you;
  Cancel the ones you sent) and **Add friend** (search 3+ letters of a
  username).
- **"Add friend"** on everyone's My Page (Request sent / Accept / Friends ✓);
  "My friends" on your own.
- Red number on the Friends tile (and a red dot on MENU) for new requests.
- Privacy: search shows only username, flag and level; declining is silent;
  Settings → "Allow friend requests"; 20 requests a day, 300 friends.
- English, Japanese and Nepali.

## 2026-12-01 — Home card: role and badge icons

Database (`supabase/migrations/0018_my_badges.sql`, new — run in the Supabase
SQL Editor; safe to run twice): `my_badges()` lists the student's own won
badges with the date, newest first.

- The purple card on Home shows the role (Student / Teacher / Admin …) next
  to the username.
- The "🎁 +5" daily-bonus chip is gone (the daily bonus pop-up stays). In its
  place: the badges the student has won as small round icons — newest first,
  up to 6, then "+N". Tapping them opens the badges on My Page.
- Without 0018 the badges still show, in their usual order.

## 2026-12-01 — "Please read carefully before answering"

No database change. During a quiz, if a student answers 3 questions in a
row, each in under 3 seconds, and at least 2 of them are wrong (random
tapping), a pop-up says "Please read carefully before answering" (English,
Japanese, Nepali). It appears on the answer screen before "Next Question",
so it never uses quiz time; OK or Escape closes it. Quick students who get
the answers right never see it. A skip, a time-out or one slower answer
starts the count again. Only a warning: credits work as usual.

## 2026-12-01 — Levels twice as hard (nobody goes down)

Database (`supabase/migrations/0017_levels_twice_as_hard.sql`, new — must
be run in the Supabase SQL Editor before merging; safe to run twice, the
levels are doubled only once):

- Every growth level needs **double** the lifetime credits (with the
  starting numbers: Level 2 50 → 100, Level 10 1,170 → 2,340, Master
  9,570 → 19,140). The Rules page table and estimates follow automatically.
- **Nobody goes down:** just before the change, each student's level is
  saved (`growth_level_floors`); they keep it and move up again once their
  credits reach the next level. Their progress bar starts from where they
  are. No credits are changed.
- The same protection now applies to every save in Admin → Growth levels,
  and the preview counts students that way. The change is logged in
  Admin → Log ("SQL Editor").
- Rules page: a student who kept their level sees a short note explaining
  it (English, Japanese, Nepali).

## 2026-12-01 — Leaderboard first

No database change. The teachers' and admins' page is now "Leaderboard &
Activity": the leaderboard comes first (on top on phones, on the left on
computers), then the live activity.

## 2026-12-01 — Quiz: back to the question after "Next Question"

No database change. On a computer, after reading the explanation further
down, "Next Question" now scrolls the page back up to the new question
(smoothly; instantly when "reduce motion" is on).

## 2026-12-01 — Bright orange Back button on flashcards

No database change. The small grey "←" at the top of a flashcard session is
now a bright orange "← Back" button (same orange as MENU). The "Get the app"
steps say "Open Gakuzen" (no web address, now that the site also has
gakuzen.com).

## 2026-12-01 — Install Gakuzen as an app (Android, also iPhone)

No database change. Gakuzen can now be installed on a phone like an app:
its own icon (the logo), opens full-screen without the browser bar, long-
press shortcuts (Start quiz, Flashcards, Study Notebook) on Android, and a
friendly "You're offline" page without internet.

- **Android**: an "Install Gakuzen on your phone" card on Home (Install or
  "Not now"), "📲 Install the app" in the MENU, and a new page **/app**
  ("Get the app", also linked in the footer) with a big Install button and
  Chrome steps.
- **iPhone / iPad**: the same page explains Safari → Share → Add to Home
  Screen; the Home card shows "How?".
- Inside the installed app the install prompts don't show.
- Pages and data are never stored on the phone (always fresh); only the
  offline page and logo are kept.

## 2026-12-01 — Furigana for N5 vocabulary

No database change. Students said N5 was hard, so every kanji in the N5
vocabulary questions now has its reading above it (furigana, in bright blue): the question,
the Japanese answer choices, the filled-in answer, "Correct answer", and the
example sentence in the explanation — in quizzes, Study Notebook practice,
the results page and the Study Notebook. Readings were made with a Japanese
dictionary and checked by hand (dates like 二十日 はつか, counters like 三本
さんぼん, 一人 ひとり …). Not added to N5 Kanji questions (they ask for the
reading), other levels or flashcards.

## 2026-12-01 — Dashboards: Online now and People

Database (`supabase/migrations/0016_dashboard_online_people.sql`, new — must
be run in Supabase; safe to run twice; no existing data changed). Tests added.

- Removed from the dashboards: Questions to check, Goal level, Day by day.
- **Online now** (admins and teachers): everyone who has a page open (seen
  in the last 5 minutes), with their role and country, and "studying" when
  they are answering questions or flashcards. The header shows "N online ·
  N studying". Teachers see only their own students.
- **People**: students, teachers, admins and any other role in tabs with
  counts, a search bar (username or name), "online" or when last seen,
  joined date and quizzes; 20 at a time with "Show more"; tap someone to
  open their page. Teachers see only their own students.
- Fixed: students who untick "Show me in Live Activity and the Leaderboard"
  are no longer listed by name in Live activity, Top students or Online now
  (they still count in the numbers).

## 2026-12-01 — Dashboards for admins and teachers

Database (`supabase/migrations/0015_staff_dashboards.sql`, new — must be run
in Supabase; safe to run twice; no existing data changed). Tests added
(teachers see only their own classes, admin-only boxes locked, settings,
View As, new roles).

- **Admin dashboard** (Admin → Dashboard, replaces Overview & Reports): a
  greeting with your username and role, "N studying right now", Today / 7 /
  30 / 90 days; 8 number tiles with trend lines and ▲▼ changes; live
  activity; accuracy by level (coloured grid); questions to check (lowest %
  correct); do students come back + streaks; countries and languages; goal
  levels; top students; needs attention; day-by-day charts; question bank;
  credits & badges; admin log. The role is shown next to every username.
  Updates itself every minute.
- **Live activity → "See all"**: a full page (admins: Admin → Dashboard;
  teachers: their dashboard) with everything from today / 7 / 30 days,
  newest first and grouped by day, 50 at a time ("Older"), filters (quizzes,
  badges, new students, flashcards, OKs), and a floating **← Back to
  dashboard** button.
- **Teacher dashboard** (top of the teacher page): the same look, counted
  only from the students in the teacher's own classes.
- **Admin → Dashboard settings**: tick which boxes each role sees (teacher,
  admin, and any role added later). Credits and the admin log stay
  admin-only. Check the result with View As.
- English, Japanese and Nepali.

## 2026-12-01 — "You won a badge!" pop-up

Database (`supabase/migrations/0014_badge_awards.sql`, new — must be run in
Supabase; safe to run twice; no existing data changed): remembers which
badges each student has already been congratulated for. Tests added.

- When a student wins a badge, a pop-up says **"Congratulations! 🎉 You won
  a new badge"** with the badge, its name and meaning (several at once are
  shown together), confetti, and **"See all my badges"**, which opens My
  Page at the badge section. It appears after a quiz (results screen), on
  Home, or on the Flashcards page (e.g. a 🔥 streak badge).
- Once per badge for the account: not again on another phone, after
  logging in again, or if the badge is lost and won again.
- Students who already had badges are not shown pop-ups for them; only
  badges won from now on.
- English, Japanese and Nepali. Not shown during View As.

## 2026-11-30 — Start quiz button hidden during a quiz

No database change. The red "▶ Start quiz" button no longer shows while a
quiz is running (phones and computers); it comes back on the results page.

## 2026-11-30 — Logo, red Start quiz button

No database change.

- **Logo**: the new Gakuzen logo (open book, cherry blossom, 学善). The
  emblem and the name in the header and footer; the full logo on the home
  page; a cherry-blossom tab icon; an icon for "Add to Home Screen" on
  iPhone; and a picture when a Gakuzen link is shared (LINE, WhatsApp,
  Facebook…).
- **Start quiz button**: a red "▶ Start quiz" button next to MENU on every
  page (logged in), opening the quiz start screen. On computers it sits in
  the top row instead of the "JLPT" link. The header fits phones from 320 px
  wide and computers in English, Japanese and Nepali.
- Fixed: the "Available" label on the home page was invisible.

## 2026-11-30 — Flashcards (vocabulary and kanji)

Database (`supabase/migrations/0013_flashcards.sql`, new — must be run in
Supabase; safe to run twice; no existing data changed): cards made from the
existing questions, each student's progress per card, and cards reviewed per
day. Tests added (card making, order, spacing, quiz mistakes, difficult
words, streak, other users' cards, bad input).

- **Flashcards** (Home → Flashcards, the JLPT page, or the top menu on a
  computer): pick a level, then the Vocabulary or Kanji deck. About 3,900
  cards from the question bank (word, reading, meaning, and an example
  sentence for many vocabulary words). Tap the card to flip it, then "I know
  it" or "Review again". Known cards come back after 1, 3, 7, 14, then 30
  days; "Review again" cards come back at the end of the session. Words
  answered wrongly in a quiz come back first; a "Difficult words" pile
  collects cards missed twice or more. 20 cards per session (up to 10 new).
- **Streak**: reviewing 10 or more cards in a day counts as a study day for
  the 🔥 streak. Flashcards give no credits.
- English, Japanese and Nepali. Admin → View As can try it, nothing saved.

## 2026-11-30 — Popup announcements, daily bonus once a day, View As

Database (`supabase/migrations/0012_popups_roles_bonus.sql`, new — must be
run in Supabase; safe to run twice): a `roles` table (student, teacher, admin;
`profiles.role` now refers to it), popup announcements with per-user records,
and the daily-bonus "shown" date. Tests added (targeting by role, dates,
"once" vs "every login", new logins and second devices, admin numbers, on/off,
edit, delete, bonus once a day across devices and the next day).

- **Popup Announcements** (Admin → Popup Announcements): popups after login,
  with an optional title and link button (own button text), for all users or
  chosen roles. "Show once until closed", or time-based (start and end;
  once per user or on every login). Preview before publishing; Draft /
  Scheduled / Active / Turned off / Expired; edit, turn on/off, delete;
  "Seen by X of Y · closed by X · link pressed by X". Users see them one at a
  time with ✕ / Close / tap outside; closed popups don't come back after
  logging out or on another device; never during a quiz.
- **Daily bonus pop-up**: now once per day for the account (it used to come
  back on another browser or device, or when the browser forgot). The bonus
  and its amount are unchanged; it was already credited only once a day.
- **View As** (Admin → 👁 View As): preview the site as a student, a teacher
  or any role added later — their menus, dashboard, pages and popups — with
  a purple "Previewing as …" bar and an Exit button. Your admin role never
  changes and nothing can be saved during a preview.

## 2026-11-30 — Cleaner My Page, badge explanations, orange MENU button

No database change.

- **Badges**: every badge — collected or still grey — can be tapped. A small
  popup explains what it means, exactly how to get it (e.g. "Complete 50
  quizzes. Study Notebook practice doesn't count."), and how far along you
  are ("12 of 50 · 38 to go"). Close it with ✕, the Close button, Escape, or
  a tap outside. English, Japanese and Nepali.
- **Study Calendar removed** from My Page. No study history was deleted; the
  🔥 streak, best streak and study-day numbers still work.
- **My Page is more compact** (about a third shorter on a phone): quizzes
  completed, questions answered, average and highest score in one slim row;
  a tighter header card; JLPT progress straight after the numbers; smaller
  badge tiles (5 per row on phones, 10 on computers, still with progress);
  the charts in cards side by side on larger screens; "coming soon" sections
  in one line.
- **MENU button**: the three-line icon (phones and tablets) is now a bright
  orange button saying MENU (メニュー / मेनु). It opens the same menu.
- **Logo**: the brand name is drawn by one component used in the header and
  footer, ready for a future logo.
- **Report**: `docs/LEARNING_SYSTEM_PLAN.md` describes the data that exists,
  what couldn't be checked (the live database), and a plan for weakness
  practice, a study plan, flashcards and a workbook.

## 2026-11-30 — 500 kanji + 500 vocabulary per level, two new question formats

Database (`supabase/migrations/0011_more_question_formats.sql`, new — must be
run in Supabase; safe to run twice): questions accept the type `writing`;
every sentence question (`blank`, grammar **or** vocabulary) gets the
sentence time. Tests added (writing type accepted, an unknown type refused,
vocabulary sentences 45 s / meaning 12 s, writing 12 s, grammar 45 s).

- **Kanji "which kanji?"**: the hiragana is shown in 「」 and you choose the
  right kanji ("Choose the correct kanji." / 正しい漢字を選んでください。).
- **Vocabulary "which word fits?"**: a sentence with a gap, drawn like
  grammar; the gap fills in green after answering, with the sentence, its
  English meaning and a note.
- **Time**: Admin → Quiz Settings → "Grammar seconds" is now **"Sentence
  seconds"**: the longer time for all sentence questions (grammar and
  vocabulary), also inside Vocabulary and Mixed quizzes. The Vocabulary card
  shows a range, e.g. "⏱ 15–30s each". Quiz Rules page updated.
- **Questions**: 3,500 new (per level +100 kanji reading, 250 "which kanji?",
  +100 vocabulary meaning, 250 vocabulary sentences). Each level now has 500
  kanji, 500 vocabulary and 300 grammar questions; `content/questions.csv`
  has 6,500. The new rows alone (no header) are in
  `content/questions_kanji_vocab_3500_no_header.csv` for appending to the
  Google Sheet. Written fresh by the AI developer and checked automatically
  (4 different choices, no repeats, readings in hiragana, one gap per
  sentence, and no wrong kanji choice that is another valid way to write the
  word); the site's sheet reader finds 0 errors, and a test update gives
  "3500 new, 0 edited, 0 removed". A Japanese teacher should still review
  them, especially N2 and N1.
- **Admin → Questions**: the update preview now reads the whole bank (it used
  to stop at 1,000 rows, so with 3,000+ questions the preview numbers could
  be wrong; applying was not affected).
- The sheet reader accepts kanji `writing` and vocabulary `blank` rows.

## 2026-11-29 — Grammar (文法): new test type with 1,500 questions

Database (`supabase/migrations/0010_grammar.sql`, new — must be run in
Supabase; safe to run twice): questions and quizzes accept the category
`grammar` (question type `blank`); `quiz_settings.grammar_seconds` (30 to
start); every quiz question stores its own time (`quiz_answers.seconds`) and
the server checks it per question; `get_profile_extras` returns grammar
numbers. Tests added (grammar quiz at 30 s, mixed quiz with 10 s / 30 s,
late answers time out, old quizzes still work, admin setting, My Page numbers).

- **Quiz**: after choosing a level there are four test types — Kanji,
  Vocabulary, **Grammar** (文法) and **Mixed** (now kanji + vocabulary +
  grammar). Each card shows its time ("⏱ 30s each").
- **Grammar questions**: a sentence with a gap; four choices. After answering,
  the gap fills with the right answer in green, and the explanation shows the
  full sentence, its English meaning and a short grammar note. Same in the
  results review and the Study Notebook.
- **Time**: grammar has its own time per level (Admin → Quiz Settings →
  "Grammar seconds", 30 to start), also inside Mixed quizzes. Shown on the
  Quiz Rules page.
- **Credits**: same as kanji and vocabulary.
- **My Page**: a Grammar bar under "Accuracy by type" and 8 new badges (30 in
  total): Grammar Start, Grammar Fan (100 answers), Grammar Scholar (500), and
  N5–N1 Grammar Star (50+ answers at that level, 80%+ correct).
- **Questions**: 1,500 new grammar questions (300 per level, `N5-G-001` …
  `N1-G-300`) in `content/questions.csv` (now 3,000), plus
  `content/questions_grammar_1500_no_header.csv` for appending to the Google
  Sheet. Written fresh by the AI developer and checked automatically (one gap,
  four different choices, no repeated sentences, the site's sheet reader finds
  0 errors; a test import gives "1500 new, 1500 unchanged, 0 removed"). A
  Japanese teacher should still review them, especially N2 and N1.
- The sheet reader now accepts `grammar` / `blank` and checks that a grammar
  row has exactly one （　） gap.
- Admin → Questions counts all questions correctly (it used to stop at 1,000
  rows because Supabase returns at most 1,000 at a time).
- Quiz screen: the slide-in animation can no longer make the page wobble
  sideways on phones.

## 2026-11-29 — Badges, JLPT progress rings, goal & about me, livelier quiz

Database (`supabase/migrations/0009_profile_extras.sql`, new — must be run
in Supabase): optional `profiles.goal_level`, `goal_date`, `bio`;
`set_my_profile_extras(...)` (checks every value) and
`get_profile_extras(username)` (the extras + answered / correct per JLPT
level and for kanji vs vocabulary). Tests added. An emoji avatar was tried
in a draft and removed at the owner's request; the migration also tidies
away the draft's avatar parts if that draft was ever run.

- **My Page**: 🎯 goal chip ("Goal: N3 · Sun, 6 Dec 2026 · 6 days to
  go"), "about me" line, and an ✏️ Edit my page button (own page only).
  On day one only "Joined today" is shown (no repeated join date).
- **Settings → My Page**: a JLPT goal level + one of the next exam dates,
  and "about me" (160 characters, with a counter).
- **Badges**: 22 collectible badges replace the 6 old achievements.
  Collected ones are colourful; locked ones are grey with a progress bar
  ("13/50"). "7 of 22 collected" at the top.
- **JLPT progress**: a ring per level (N5–N1) showing % correct and how
  many answered, plus kanji vs vocabulary accuracy bars. Numbers count up;
  the progress-over-time chart is a smooth curve.
- **Quiz screen**: one dot per question (green = right, red = wrong,
  grey = still to do; kept after a reload), a round countdown timer,
  questions slide in, and "+2 🪙" floats up after a correct answer.
- **Results**: 1–3 stars (50% / 70% / 90%), the score counts up, a
  cheer ("Nice work!", "Great job!"…), tappable ✓/✗ circles that jump to
  each answer, and confetti from 80%.
- All new text in English, Japanese and Nepali. Animations are switched
  off for people who ask their phone for reduced motion.

## 2026-11-29 — 1,000 more questions (1,500 in total)

- `content/questions.csv` now has 1,500 questions: for every level N5–N1,
  150 kanji (choose the reading) + 150 vocabulary (choose the meaning).
  New IDs `N5-K-051` … `N1-V-150`; the first 500 are unchanged.
- `content/questions_new_1000_no_header.csv`: only the 1,000 new rows,
  without the header, for appending to the Google Sheet.
- Checked automatically: 100 per level and type, hiragana-only readings,
  4 different options each, no word repeated from the existing bank, the
  site's own sheet reader finds 0 errors, and a test import gives
  "1000 new, 500 unchanged, 0 removed". Drafted by the AI developer — a
  teacher should still review them.
- New **Admin → Questions → "Update from built-in list"** button: reads
  `content/questions.csv` (bundled into the site as
  `src/lib/questions/builtin.ts`, regenerated automatically before every
  build by `scripts/build-builtin-questions.mjs`) and uses the same
  preview → confirm → apply process and safety rules as the Google Sheet
  import. The Google Sheet / CSV link option is still there. A large
  "This would switch off N questions" warning appears when 20 or more
  questions would be removed (e.g. an out-of-date sheet).
- Not through a migration: `0002_question_bank.sql` still holds the
  original 500 and must not be regenerated.

## 2026-11-29 — Pop-up menu (☰) and footer back to normal

- The ☰ button (phones/tablets) has three colourful bars and opens a
  pop-up grid of colourful tiles, 3 per row: 9 for students (3 × 3:
  Dashboard, JLPT, Notebook, Quiz History, Events, Referrals, My Profile,
  Settings, Rules), 11 for teachers and 12 for admins (+ Activity &
  Leaderboard, Teacher, Admin; 3 × 4), 6 for visitors. The current page is
  outlined. "← Back", a tap outside or Escape closes it; language switch
  and Log out at the bottom. Tiles pop in one after another.
  (`components/header-nav.tsx`, items built in `site-header.tsx`; the
  pop-up is rendered on `document.body` so it covers the whole screen.)
- The footer is back to its earlier plain style (the owner meant the
  bottom tab bar, not the About/Contact footer).

## 2026-11-29 — Colourful bottom tab bar (phones/tablets)

- Each tab has its own colour: Home blue, Quiz orange, Notebook green,
  Ranking/Invite purple, Me pink (`components/mobile-tab-bar.tsx`).
- The active tab's icon bounces into a coloured bubble with a bold
  coloured label and a small dot; a tapped tab lights up immediately,
  before the next page has loaded. Soft shadow above the bar.

## 2026-11-29 — Bright footer and colourful level picker

- (Footer change undone later the same day.) Footer: brand gradient (indigo → purple → coral) with white text and the
  About / Contact / Privacy / Terms links as highlighted buttons with icons.
- JLPT page: bright gradient card per level (N5 green, N4 blue, N3 orange,
  N2 red, N1 purple, All Levels mixed) with a short description (Basic …
  Advanced), the student's best score ("🏆 Best 80%") or "New ✨", cards
  rise in one after another, bounce when picked and get a ✓; the other
  levels dim. Category cards are coloured (漢 coral, 語 blue, 漢語 purple),
  bounce and wiggle when picked.
- After a level is picked, a yellow "👇 Now choose the test type" prompt
  appears above the test-type cards (until one is picked). "Category" is
  now called "test type".
- The countdown bar shows a shorter date on larger screens so the full
  label fits (also in Japanese).

## 2026-11-29 — My Page: hero card and study streak

Database (`supabase/migrations/0008_profile_activity.sql`, new — must be
run in Supabase): `get_profile_activity(username)` returns the Japan days
with finished quizzes (last 12 weeks), current streak, best streak and
total study days (dates and counts only).

- My Page (the "Me" tab, `/u/<username>`) starts with a colourful hero
  card: flag, username, country, "Studying for N days", join date, a round
  level ring that fills up (% to the next level), and 🔥 day streak / 🏆
  best streak / 📅 study days.
- On your own page: "Studied today — streak safe ✓", or a button "Do a
  quiz today to keep your N-day streak!" / "…to start a streak!" (opens
  the JLPT page). Visitors see the numbers but not the button.
- Study calendar: last 12 weeks, one square per day, greener = more
  quizzes (tooltips with the count). Next to the score numbers on larger
  screens.
- A streak counts Japan calendar days with at least one finished quiz
  (normal or notebook practice); it stays alive until the end of the day
  after the last quiz.

## 2026-11-29 — Countdown label and sticky bar

- The bar now says "Countdown to next JLPT exam" (次のJLPT試験までの
  カウントダウン). The date is shown on larger screens and in the tooltip.
- It stays just below the top header while scrolling (dashboard and JLPT
  page). The header publishes its height as the CSS variable `--header-h`
  (`components/header-nav.tsx`) for this.

## 2026-11-29 — Thin JLPT countdown on the dashboard

- The JLPT countdown is now a thin one-line bar (days, hours, minutes,
  seconds; short units on phones, full words on larger screens; start
  times in the tooltip). It is at the top of the dashboard (tap → JLPT
  page) and on the JLPT page (shows the chosen level's start time).

## 2026-11-29 — JLPT countdown, country & flag, referrals, staff-only Live Activity

Database (`supabase/migrations/0007_countdown_country_referrals.sql`, new —
must be run in Supabase): `jlpt_exams`, `countries` (250, ISO codes),
`profiles.country_code`, `profiles.referral_code` (every account, unique,
can't be changed), `referrals` (one referrer per account, written only
when an account is created), referral and admin functions, and
`get_activity_feed` / `get_leaderboard` now refuse students.

- **JLPT countdown** on the JLPT page: days, hours, minutes, seconds,
  updated every second, to the next official exam (6 Dec 2026: N1/N2 9:10,
  N3–N5 15:10 Japan time). With a level chosen it counts to that level's
  start. It moves to the next date by itself once an exam has started; if
  no future date is saved it shows the usual first Sunday of July/December
  marked "estimated". **Admin → JLPT Exam Dates** to add/edit/delete dates.
- **Country** at registration: required, searchable list of 250 countries
  with flag pictures and full names (in the visitor's language). Saved as
  the ISO code. Existing accounts can add it in **Settings → Country**.
- **Flag on the dashboard**: only the user's own country flag, next to the
  username in the profile card; also on the public profile and in Admin →
  student.
- **Live Activity & Leaderboard**: teachers and admins only. Students get
  no link (header, tab bar, dashboard), a 404 on `/community`, and the
  database refuses the activity/leaderboard functions for them.
- **Referrals** (all accounts): own code and link (`/r/CODE`), copy and
  share buttons, **Total Referrals** (confirmed accounts) and **Referral
  Impact** (sum of their current growth levels), and a list with only Full
  Name, Username, Join Date and Current Level. No points or rewards.
  Students' tab bar now has **Invite** instead of Ranking.
- **Admin → Referrals**: all users with code, referrer, totals and impact;
  "who referred whom" with search, join-date filter and warnings
  (email not confirmed, same email, same name, many at once, suspended,
  no quiz yet).

## 2026-11-29 — Events & Announcements and teacher messages

Database (`supabase/migrations/0006_events.sql`, new — must be run in
Supabase): `events`, `event_targets` (classes or students),
`event_confirmations` ("OK, got it"), checked functions for admins,
teachers and students, Row Level Security, and a public Storage bucket
`event-images` (2 MB, JPG/PNG/WebP, only admins can upload).

- **Admin → Events & Announcements** (megaphone): list with category and
  status filters and title search (table on desktop, cards on phones);
  create/edit with category (Announcement / Event / Challenge), title,
  description, optional image, optional prize in credits, start/end and
  publication dates (Japan time), audience (everyone / classes /
  students), "confirmation required" with an optional deadline, status
  (Draft / Published / Completed); publish, unpublish, delete (asks
  first); who has pressed OK and who hasn't; **Give prize** to winners by
  username (normal credit system, once per student, logged).
- **Teachers → Messages** (also "Send a message to this class" on each
  class): announcements to their own classes or chosen students in them,
  Send now or save as draft, and a **確認済み / まだ** list with a progress
  bar. Teachers can't send to everyone, add images/prizes or see other
  teachers' messages.
- **Students:** the dashboard shows up to 3 current entries (ones waiting
  for OK first, with a number badge) and **View all**; `/events` has
  Current and Past tabs; the detail page shows image, dates, prize and
  the big orange **OK, got it** button. Entries move to Past after their
  end date or when marked Completed.
- A draft that is published later counts as new (shown at the top).
- Texts in English, Japanese and Nepali (the admin panel stays English).

## 2026-11-29 — Guided JLPT picker and compact quiz for phones

- JLPT page is now step by step (`components/quiz/jlpt-picker.tsx`): no
  preselection; choosing a level scrolls to the category; choosing a
  category shows "Start quiz · N5 · Kanji" and scrolls to it. Smaller tiles
  ("10 Q · 15s").
- Quiz screen is compact on phones: 2-column answers, smaller question box
  and spacing, compact feedback — question, answers, result and Next fit
  on an iPhone 17 screen without scrolling (checked at 402×740).
- The bottom tab bar is hidden during a quiz.

## 2026-11-29 — Mobile design refresh ("A + B mix")

- New brighter palette (`tailwind.config.ts`) and white rounded cards,
  rounded buttons with a press effect, site-wide.
- Phones/tablets: bottom tab bar (Home · Quiz · Notebook · Ranking · Me)
  (`components/mobile-tab-bar.tsx`, `site-tab-bar.tsx`).
- Dashboard: gradient welcome card with level badge and progress, emoji
  stat tiles, big "Start a quiz" button, colourful section tiles.
- Quiz: coloured answer letters, correct answer pops green, wrong answer
  shakes red, "🎉 Correct!", "🔥 N in a row!" streak (display only),
  timer bar green → yellow → red. JLPT picker restyled.
- Celebrations (`components/celebrations.tsx`): daily-bonus pop-up (once
  per day), "Level up!" pop-up with confetti (compares with the last level
  seen on the device), confetti + "Perfect score!" card on 10/10.
- Animations use `motion-safe:` so they switch off with "reduce motion".

## 2026-11-29 — Faster pages and instant loading feedback

- A thin progress bar appears the moment any link is clicked, and a
  "Loading…" message if the page takes more than half a second
  (`src/components/navigation-progress.tsx`).
- Every form button shows a spinner and is disabled while it's working
  (`src/components/ui/submit-button.tsx`); quiz answer, Skip and Next
  Question show spinners too.
- Fewer Supabase round trips per page (measured 4–15 → 2–3): the login
  check is shared between header and page, uses `getClaims()` (verified
  locally with Supabase signing keys), and link prefetches skip it in the
  middleware. In a test with 150 ms per Supabase request, page changes went
  from ~660 ms to ~355 ms.

## 2026-11-29 — Japanese language and teachers

- **Japanese interface** (EN / 日本語 / नेपाली switcher): all student,
  teacher and public pages, login/registration and error messages.
  Dictionaries split into `src/lib/i18n/{en,ja,ne}.ts`.
  Migration `0004_japanese_language.sql` allows `ja` as a saved language.
- **Teacher role** (migration `0005_teachers.sql`): classes with join
  codes, read-only view of their students' progress, name, email, level and
  credits (`/teacher`). Students join/leave in Settings → My classes. Admin
  can set roles and manage classes (`/admin/classes`).
- Header no longer wraps long labels; levels show as "レベル 1" in Japanese.

## 2026-11-29 — Quiz Rules & Levels page

- New `/rules` page for students (linked from the dashboard and the JLPT
  page): how quizzes work, questions/seconds per level, credit values per
  level, the daily bonus, and the full growth-level table with the
  approximate number of correct answers needed at each JLPT level. The
  student's current level is highlighted. Everything is read live from
  the admin settings.
- Decisions recorded: name stays Gakuzen; credit values set by the owner
  in the admin panel; a time-out costs the same as a skip.

## 2026-11-29 — Table permissions fix

- `supabase/migrations/0003_explicit_grants.sql`: newer Supabase projects
  don't let the website read new tables automatically, which showed
  "Almost ready" after login. Grants the read permissions explicitly (Row
  Level Security still limits which rows) and creates any missing profiles.
- Database tests now simulate a new Supabase project.

## 2026-11-28 — Phases 2–6 (JLPT, student system, gamification, community, admin)

Database (`supabase/migrations/0001_initial_schema.sql`, new — must be run
in Supabase):
- Profiles with automatic unique usernames; question bank; quiz settings;
  credit rules; growth levels; quiz sessions and answers; Study Notebook;
  credit transactions; daily activity; admin log.
- Row Level Security on every table; all writes through checked functions.
- Server-side quiz engine (random questions, shuffled options, timer,
  skip/time-out, duplicate-submission protection, abandon handling).
- Admin functions for students, credits, settings, growth levels, question
  import and reports.
- Automated tests in `supabase/tests/`.

Content:
- 500 starter JLPT questions (`content/questions.csv`,
  `supabase/migrations/0002_question_bank.sql`). Need teacher review.

Website:
- JLPT level/category picker, quiz screen, results and history.
- New dashboard (growth level, credits, recent results, daily bonus).
- Study Notebook with practice quiz; public profiles; Live Activity &
  Leaderboard; account settings (language, leaderboard opt-out, password).
- Login with username; forgot / reset password; suspended-account page.
- English / Nepali interface toggle.
- Admin panel at `/admin`.
- Header navigation for logged-in students; all learning pages require
  login.
- Docs: DATABASE_STRUCTURE, ADMIN_GUIDE, DEPLOYMENT_GUIDE, CHANGELOG;
  updated README, PROJECT_OVERVIEW, PROJECT_DECISIONS.

## 2026-11-28 — Build and auth fixes

- Fixed the Vercel build (typed Supabase cookie handlers).
- Added `/auth/callback` so the confirmation email logs the user in.
- Added `.gitignore`.

## Phase 1 — Foundation

- Branding, shared layout, landing page, About/Contact/Privacy/Terms,
  registration and login screens, dashboard shell.
