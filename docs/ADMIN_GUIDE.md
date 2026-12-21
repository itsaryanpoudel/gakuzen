# Admin Guide

Everything an administrator can do, in plain English. The admin area is at
**/admin** (an **Admin** link appears in the header for administrators).
Students who open /admin just see "page not found".

Every admin change is recorded in **Admin Log** (who, when, what, why) and
can't be edited or deleted from the site.

## Finding your way

The admin menu is grouped: **Overview** (Dashboard, View As, Messages,
Admin Log), **People** (Students, Classes, Referrals), **Communication**
(Events & Announcements, Popup Announcements, Meeting Rooms), **Learning**
(Questions, Quiz Settings, JLPT Exam Dates), **Kanji Fishing** (Kanji
Fishing, Aquarium, Species Library, Special Events) and **Site Settings**
(Credit Settings, Growth Levels, Welcome Animation, Dashboard Settings).
On a computer it is on the left; on iPad or phone tap **☰ Admin menu**.

## Dashboard

The first page of the admin area. It updates itself every minute; switch
between **Today / 7 days / 30 days / 90 days** at the top (Japan time).

- **Header:** your username with your role, and how many people are
  studying right now (answered a question or a flashcard in the last 15
  minutes).
- **Number tiles:** students (+ new), active, quizzes, answers, accuracy,
  flashcards, badges won, students on a 3+ day streak — each with a small
  trend line and ▲▼ compared with the period before.
- **Live activity:** the latest 10 quizzes, badges, new students,
  flashcards and "OK" presses (last 3 days), with each person's role next
  to their username. **See all** opens the full list (today / 7 / 30 days,
  filters, 50 at a time) with a floating **Back to dashboard** button.
- **Accuracy by level:** % correct for N5–N1 × kanji / vocabulary /
  grammar; green is strong, red needs work.
- **Online now:** who has a page open (seen in the last 5 minutes), with
  role and country; "studying" when they are answering questions.
- **People:** everyone in tabs (All, Students, Teachers, Admins, other
  roles) with a search bar, when each was last seen, joined date and
  quizzes; tap a person to open their page in Students.
- **Do students come back?** New students who returned the next day,
  within 7 days and after 30 days, and how many are on a streak.
- **Where students are** (countries, interface languages), **Top
  students** (credits earned in the period).
- **Needs attention:** students active last week but not this week,
  suspended accounts, days to the JLPT, popup and event numbers. Tap a line
  to open the matching page.
- **Question bank**, **Credits & badges**, **Admin log**.

Students who untick "Show me in Live Activity and the Leaderboard" in their
Settings still count in the numbers but are not listed by name in Live
activity, Top students or Online now.

## Dashboard Settings

Choose which boxes each role sees on its dashboard: tick, untick, **Save**.
There is a column per role (teacher, admin, and any role added later;
students have their own Home page). **Credits & badges** and **Admin log**
are admin-only (🔒). Admins see everyone; every other role sees only the
students in the classes they teach — the database enforces this. Teachers
see their dashboard at the top of their teacher page. Use **View As** to
check what a role sees.

## The phone app

Students can install Gakuzen like an app: on Android with the "Install"
card on Home, "📲 Install the app" in the MENU, or the page
**gakuzen.vercel.app/app** (share this link); on iPhone that page explains
Safari → Share → Add to Home Screen. It is the same website, so updates
reach the app straight away and accounts are the same.

## Furigana (N5 vocabulary)

N5 vocabulary questions show small readings above every kanji. The readings
are a checked list made from the built-in question list. When Claude changes
or adds N5 vocabulary questions, it makes the readings again in the same
update. (Questions changed only in a Google Sheet show without readings.)

## Changing questions without the Google Sheet

Ask Claude for the change (fix a wrong answer, add or remove questions …).
Claude edits Gakuzen's built-in question list and opens a pull request.
After you say "merge" and the site has updated, go to **Admin → Questions →
Update from built-in list — check for changes**, look at the preview (new /
edited / removed) and confirm.

## Students

Search by username, email or real name. Click a username to see:

- **Registration information:** name, email, join date, last login,
  language, whether they appear on the leaderboard, growth level.
- **Account status:** **Suspend** (needs a reason) blocks login and all
  learning features immediately; nothing is deleted. **Reactivate**
  restores access.
- **Credits:** spendable balance and lifetime growth credits.
  - **Add** or **Deduct** credits with a reason. Added credits can also
    count toward growth (tick box). Deductions never lower growth.
  - **Manage** on any entry: correct its amounts or delete it (reason
    required). Balances are always recalculated from the entries, so they
    can't drift.
- **JLPT progress**, **score distribution**, **quiz history** (click a quiz
  to see every answer: correct, wrong, skipped or timed out), and the
  student's **Study Notebook**.
- **Permanently delete account:** type the username and a reason. This
  removes the login, profile, quiz history, notebook and credit records.
  It cannot be undone. The admin log keeps a record that it happened.
  Administrator accounts can't be deleted here, and you can't delete or
  suspend yourself.

## Teachers and classes

Teachers are school staff who can **see** (never change) the progress of
the students in their own classes: real name, username, email, growth
level, credits, quiz history with every answer, score distribution, JLPT
progress and Study Notebook.

- **Make someone a teacher:** Students → open the account → **Role** →
  Teacher → Save. (Change back to Student to remove access.)
- **Teacher's page:** teachers see a **教師用 / Teacher** link in the header.
  There they create classes; each class gets a 6-character code (e.g.
  `7KX4PQ`). They can rename a class, make a new code, remove students, or
  delete the class (students' own data is kept).
- **Students join** in Settings → My classes by typing the code. They can
  leave a class at any time.
- **Admin → Classes:** every class with its teacher, code and size. Create
  a class for a teacher, add a student by username, remove students, or
  delete a class.

Teachers can't open the admin panel, can't see students outside their
classes, and can't see credit transaction details.

## Events & Announcements

Admin → **Events & Announcements** (megaphone icon).

- **New entry:** choose Announcement, Event or Challenge; title and
  description; optional image (JPG/PNG/WebP up to 2 MB) and prize in
  credits; optional start and end dates; publication date (empty = now —
  set a future date to schedule it). All dates are **Japan time**.
- **Target audience:** Everyone (all students and teachers), Selected
  classes (students who join the class later see it too), or Selected
  students (search by name, username or class).
- **Confirmation required:** students must press the orange **OK, got
  it** button; you can add a deadline. The entry page shows **Who pressed
  OK** and who hasn't yet (まだ).
- **Status:** Draft (only admins see it), Published, Completed (moves to
  the students' "Past" list). After its end date an entry moves to "Past"
  by itself. **Unpublish** turns it back into a draft.
- **Give prize:** on an entry with a prize, type the winners' usernames
  and press **Give prize**. It's added to their credits like a manual
  credit, once per student, and recorded in the Admin Log.
- **Delete** asks for confirmation and also removes the image.
- Teachers' messages appear in the list with the teacher's name; you can
  edit or delete them too.

Students see the 3 most relevant entries on their dashboard (ones waiting
for OK first) and everything under **View all**.

Teachers: **Teacher → Messages** (or "Send a message to this class" on a
class). They can send announcements only to their own classes or
students in them, and see who has read them.

## Popup Announcements

**Admin → Popup Announcements** (speech-bubble icon): short messages that pop
up for users after they log in. Different from *Events & Announcements*
(which is a list page with "OK, got it" confirmations).

Press **＋ New popup** and fill in:

- **Title** (optional) and **Message** (up to 2,000 characters; line breaks
  are kept).
- **Link button** (optional): a link starting with `https://`, or a page on
  this site starting with `/` (e.g. `/jlpt`). Pages on this site open in the
  same tab; other websites open in a new tab. **Button text** is up to 40
  characters ("Read more" if left empty). No link = no button.
- **Who sees it**: *All users*, or *Only these roles* (tick Students,
  Teachers, Admins …). Roles added to the database later appear here
  automatically.
- **When it shows**:
  - *Show once until closed*: from publishing, each user sees it after
    logging in until they close it — then never again (also after logging
    out, and on any other phone or computer).
  - *Time-based*: only between a **start** and an **end** time (Japan time),
    either **once per user** or **again on every login** until it ends.

Press **👁 Preview** to see exactly what users will see, then **Save as
draft** (nobody sees it) or **Publish**.

The list shows each popup's state — **Active**, **Scheduled** (start time in
the future), **Draft**, **Turned off**, **Expired** — with filters, and:
*Seen by X of Y users · closed by X · link pressed by X* (and, for "every
login" popups, how many times it was shown in all). **Edit**, **Turn
off / Turn on** and **Delete** are on each popup. Editing keeps who has
already closed it.

How users see them: one at a time (oldest first, "1 of 3" when there are
several), with ✕, a Close button, and closing by tapping outside or pressing
Escape. Closing never leaves the page. They wait until the daily-bonus
pop-up is closed and never appear during a quiz (they show on the next
page instead). Popups for "All users" also show to admins and teachers.

## View As

**Admin → 👁 View As** (first item in the admin menu): see the website as
a student, a teacher or any other role in the database.

- Press **View as Student** (or Teacher …). The site switches to that role's
  menus, dashboard, pages and buttons, including that role's popups.
- A **purple bar** at the top says "Previewing as Student" with an **Exit
  View As** button. Logging out also ends the preview; it ends by itself
  after 8 hours.
- It is a **preview only**: you stay logged in as yourself, your admin role
  is never changed, and **everything that saves or changes data is switched
  off** (starting a quiz, saving settings, sending messages, changing your
  password…). Trying shows a message instead. Admin pages are closed during
  the preview, just as for the previewed role.
- Pages show **your own account's data** — e.g. as a teacher you have no
  classes, as a student you see your own quiz history.
- Students and teachers cannot use View As.

## JLPT Exam Dates

Admin → **JLPT Exam Dates**. The JLPT page shows a live countdown (days,
hours, minutes, seconds) to the next exam in this list. Each date has two
start times in Japan time: N1・N2 (morning, 9:10 in Dec 2026) and N3・N4・N5
(afternoon, 15:10). When a student picks a level, the countdown uses that
level's start time. After an exam starts, the countdown moves to the next
date by itself.

**Add each new official date when JEES announces it** (jlpt.jp). If no
future date is saved, students see the usual first Sunday of July or
December marked "estimated".

## Daily life (日常)

Admin → **📚 Learning → Daily life**. The table shows, for each of the 10
themes, how many words are drafts (yellow) and published, and how many
learners started, read the lesson and passed the quiz.

New words always arrive as **drafts**: students cannot see them. To check
and publish a theme:

1. Click **Review →** next to the theme.
2. Click **👀 Preview and listen as a student** to see the lesson the way
   students will, with yellow DRAFT badges, and tap 🔊 to hear each word.
3. Back on the review page, open **✏️ Fix this word** under any word to
   change the Japanese, the reading (kana: the voice reads this), the
   meanings, the example or the tip, then **Save**.
4. Publish one word (**Publish**), one part (**Publish this part**) or
   everything (**Publish all … drafts**). **Unpublish** hides it again.

Please ask a teacher to check the safety and disaster themes before you
publish them. Written so far: Numbers & time (125 words), Greetings (118),
Factory safety (125), Disasters (80), Workplace manners (83), Health (89),
Living (73), Transport (62), Food (80) and Money (60). The safety and
disaster lessons show students a red note telling them to follow their
workplace's rules and official announcements first; the health lesson
says it is not medical advice. Under the table you can change the credits (lesson read /
quiz passed, given once per theme) and the quiz pass mark.

## Referrals

Every account has its own referral code and link (`…/r/CODE`), shown on
its **Referrals** page with **Total Referrals** (people who registered and
confirmed their email) and **Referral Impact** (their current levels added
together). It is not a reward system — nothing is given.

Admin → **Referrals**:
- **All users:** code, who referred them, total referrals, Referral Impact
  and not-yet-confirmed sign-ups. Search by username or code; filter by
  join date.
- **Who referred whom:** each referred account with its referrer, how
  (link or code), level and **warnings**: email not confirmed (not
  counted), same email (apart from dots/+tags), same name, many at once (5+
  in 24 hours), suspended, no quiz yet. Tick "Only with warnings" to check
  for suspicious sign-ups.
- A referrer is set only when the account is created and can't be changed.
  Teachers can't see this page.

## Friends (students)

Every account has **MENU → Friends** (and "Friends" in the top bar on
computers). Three tabs:

- **Friends**: each friend's flag, username, level, 🔥 streak, "Studied
  today ✓" and when they were last active; tap → their My Page; **Remove**.
- **Requests**: requests to you (**Accept** / **Decline**) and the ones you
  sent (**Cancel**). A red number on MENU → Friends shows new requests.
- **Add friend**: search at least 3 letters of a username, then **Add
  friend**. "Add friend" is also on everyone's My Page.

Privacy: search shows only username, flag and level (never real names or
emails). Declining is silent — the sender keeps seeing "Request sent".
Settings → "Allow friend requests" (on by default) hides you from search and
stops new requests. Limits: 20 new requests a day, 300 friends. Friendships
are private to the two people; there is no admin screen for them (database
file 0019).

## Meeting rooms

Group chats that **only admins** can open and close: **Admin → Meeting
Rooms**.

1. **＋ New meeting room** → a name, an optional description, then **who can
   join**: tick whole roles (**All students / All teachers / All admins**, and
   any role added later) and/or type 2+ letters of a username or name in
   **Add people by name** and press **+ Add**. A role is "live": someone who
   gets that role later is in the room too. Admins can always open every
   room. Press **Open meeting room**.
2. The people in it see **MENU → Meetings** (💬 in the top bar on computers)
   with a red number when there are new messages. Text and emoji only.
   **Open chat** takes you in; under each message you can **Delete** it for
   everyone. **Edit / close** lets you change the name or the people (people
   you remove lose access at once).
3. When the meeting is over: **🔒 Close room**. Nobody can write and members
   no longer see it.
4. **📄 Download PDF** (Step 1): the whole chat — names, roles, dates and
   times (Japan time). On iPhone or iPad choose "Download", then open it from
   the Files app to check it.
5. **🗑 Erase from server** (Step 2, only after the PDF): deletes the room and
   all its messages for good, to save space. The Admin Log keeps one line
   (name, dates, number of messages — never the messages).

Inside a room everyone sees **who is in it**: usernames, Admin / Teacher
labels and a green dot for people online now (people who turned off "show
me" in Settings never get the dot). On an iPad in landscape or a computer the
list is on the right; on a phone tap **👥 N people** under the room name.

Closed by mistake? **↩ Reopen room** works until the room is erased. Limits:
30 open rooms, 1,000 characters per message, 20 messages a minute per
person, 5,000 messages per room (database file 0020).

## Kanji Fishing (game)

**MENU → Kanji Fishing** (and the card on Home). A 60-second 3D game: tap the
fish carrying the reading of the kanji word at the top. It uses the kanji
**reading** questions of all levels N5–N1 (switch a question off in Admin →
Questions and it stops appearing).

- **A round costs 10 credits** (spendable credits; the level never goes down).
  Fishing gives no credits back — the fish go to the player's **fish storage**
  with a weight (N5 0.5–2 kg … N1 8–25 kg, golden ×2). The weekly **Top
  Fisherman** list is the most kg this week (starts again every Monday, Japan
  time). The 10 credits show as "Games" on the dashboards.
- **Who can play:** level 5 and up, and only after you say yes. Admins can
  always play. With a **pass** (below) someone can play for a while even
  below level 5.

**Admin → Kanji Fishing**

- **Auto-approve** — press *Turn Auto-approve on* and everyone at level 5+ can
  play without asking. Press *Turn Auto-approve off* to go back to asking.
- **Asking for a pass** — below level 5, people can press **Ask for a pass**
  on the Kanji Fishing page. You get a 🔔 notification. Press **1 day**,
  **7 days** or **30 days** to give a pass, or **Decline** (they can ask again
  after a day). For a different end date use *Give a pass* below.
- **Give a pass** — lets one person play for a while even below level 5,
  without asking. Type part of their username or name, tap the person, choose
  **1 day**, **7 days**, **30 days** or **Pick a date** (the pass lasts until
  the end of that day, Japan time), press **Give pass**. Their Kanji Fishing
  page shows "🎟️ Special pass until …". A round still costs them 10 credits.
  Giving a new pass to someone who has one replaces the end date.
- **Passes** — the passes still running, with the end date (Japan time) and
  who gave it. **+7 days** adds a week to it; **End now** ends it at once.
  When a pass ends the normal rule is back; their fish and ranking stay. At
  most one year ahead.
- **Waiting for a yes** — people who pressed *Ask to play*: press **Approve**
  or **Decline**. A declined person can ask again.
- **Decided** — everyone you already answered, with their level, fish and kg.
  *Decline* takes access away again; *Approve* gives it back.
- Every change is written to the Admin Log (database files 0022–0025).

## Notifications (🔔)

Everyone who is logged in has a **🔔 bell** at the top of every page (on
phones between *Start quiz* and *MENU*; on very small phones only as the
*Notifications* tile in MENU). A red number = new notifications. Tap the bell
and a **popup** opens over the page with the newest ones (the red number
clears); close it with **×**, a tap outside, or Escape. Tap a notification to
open what it is about, or **See all →** for the full Notifications page (the
last 60 days).

- **You (admins) get**: someone asked to play Kanji Fishing; someone asked for
  a Kanji Fishing pass (both open Admin → Kanji Fishing).
- **Everyone gets**: answers about Kanji Fishing (yes / no, pass given until
  …, pass declined or ended) and a reminder one day before a pass ends; friend
  requests and accepted requests; a new level; a new badge; a new event,
  announcement or challenge for them; being in a new meeting room.
- Nothing to set up. Notifications show inside Gakuzen only (no phone
  lock-screen alerts). Database file 0026.

## Messages (Contact page)

People write to you from the **Contact** page (link at the bottom of every
page, and in MENU for visitors). Anyone can send one, logged in or not.

- Each new message gives every admin a **🔔** notification. Open it, or go to
  **Admin → Messages**.
- **New / Done / All** tabs. Each message shows the topic (Question, Problem,
  School / teacher, Partnership, Other), the name and email they typed, their
  account (@username) if they were logged in, the language the page was in,
  and the message.
- **Reply by email** opens your email app (Gmail, Mail…) with their address
  and a subject filled in. Write your answer there.
- Then press **Mark done** (it moves to *Done*; **Mark as new** moves it back).
- **Delete** removes a message for good (use it for spam). Every Done / New /
  Delete is written to the Admin Log.
- Your own email address is not shown on the page. Limits against spam: 3
  messages an hour from the same email or account, and at most 30 in 10
  minutes for the whole site. Database file 0027.

## Questions

The JLPT question bank is updated from **one Google Sheet**.

### Built-in question list (easiest)

Gakuzen comes with its own question list (`content/questions.csv` in the
project — 6,500 questions since Nov 2026: per level 500 kanji, 500
vocabulary and 300 grammar). In **Admin → Questions** press
**Update from built-in list — check for changes**, check the preview (new
/ edited / unchanged / removed) and press **Confirm and apply update**.
When the developer adds or fixes questions, they change that file; after
the update is merged, press the button again.

You can still use your own Google Sheet instead (below), but then the sheet
must contain **every** question you want to keep — questions missing from
it are switched off. If you used the built-in list, don't go back to an
older sheet without adding the new questions to it first (the preview warns
you in red when 20 or more questions would be switched off).

### Setting up the sheet (once)

1. In Google Sheets: **File → Import → Upload** and choose
   `content/questions.csv` from the GitHub repository (download it with the
   **Download raw file** button). Choose "Replace spreadsheet".
2. **Share → General access → Anyone with the link → Viewer.**
3. Copy the link from the address bar and paste it in **Admin →
   Questions**.

(Alternative: **File → Share → Publish to web → CSV** and paste that link.)

### Sheet format

First row = column names (order doesn't matter):

| Column | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Permanent ID, e.g. `N5-K-001`. Letters, numbers, `-`, `_`. **Never change or reuse an ID.** |
| `level` | yes | `N5`, `N4`, `N3`, `N2` or `N1` |
| `category` | yes | `kanji`, `vocabulary` or `grammar` |
| `question_type` | yes | Kanji: `reading` (see the kanji, choose the hiragana reading) or `writing` ("which kanji?": see the hiragana, choose the kanji). Vocabulary: `meaning` (choose the English meaning) or `blank` ("which word fits?": fill in the gap in a sentence). Grammar: `blank` (fill in the gap). |
| `question` | yes | What the student sees, e.g. `勉強`. For `writing`: the hiragana, e.g. `べんきょう`. For `blank` (grammar or vocabulary): a sentence with exactly one gap written `（　）`, e.g. `雨が降っている（　）、試合は中止になりました。` |
| `correct_answer` | yes | e.g. `べんきょう` |
| `wrong_answer_1` … `wrong_answer_3` | at least one | Wrong options (optional `wrong_answer_4`, `wrong_answer_5`) |
| `explanation_en` | no | Shown after answering. Sentence (`blank`) questions use three lines in one cell (Alt+Enter in Google Sheets): the full sentence, its English meaning in quotes, and a short note, e.g. `〜ので = because` |
| `explanation_ne` | no | Nepali explanation. If empty, the English one is shown (nothing is auto-translated). |

### Updating questions

1. Edit the sheet (add rows, fix rows, delete rows).
2. In **Admin → Questions**, press **Update — check for changes**.
3. Review the preview: **new**, **edited** (old → new), **unchanged**, and
   **removed** (in the database but no longer in the sheet). Rows with
   mistakes (missing level, duplicate ID, two identical options, …) are
   listed with their row number — fix them in the sheet and check again.
4. Press **Confirm and apply update**.

**Adding a big batch from a CSV file** (e.g. the 1,000 added in Nov 2026,
the 1,500 grammar questions, or the 3,500 extra kanji/vocabulary
questions): in the Google Sheet use **File → Import → Upload**, choose the
file, then either **Replace current sheet** (with the full
`content/questions.csv`) or **Append to current sheet** (with a file that
has no header row, e.g. `content/questions_new_1000_no_header.csv`,
`content/questions_grammar_1500_no_header.csv` or
`content/questions_kanji_vocab_3500_no_header.csv`). Then preview and apply
as above — the preview should show only **new** questions and **0 removed**.

Safety rules built in:

- Questions are matched by **ID**. Changing a question's text keeps its
  history; changing its ID makes it a different question.
- Removed questions are **deactivated, never deleted**: they stop appearing
  in new quizzes, but past results and Study Notebooks keep them. Putting
  the row back re-activates it.
- If the sheet changes between the preview and pressing Apply, nothing is
  applied and you're asked to preview again.

## Quiz Settings

Questions per quiz and seconds per question for N5–N1 and All Levels.
Defaults: 10 questions, 15 seconds. **Sentence seconds** (called "Grammar
seconds" before Nov 2026) is a separate, longer time for every question
that is a whole sentence with a gap: all grammar questions and the
vocabulary "which word fits?" questions (default 30). It also applies to
those questions inside Vocabulary and Mixed quizzes, so the Vocabulary card
shows a range, e.g. "⏱ 15–30s each". Changes apply to quizzes started
after saving; quizzes in progress keep their settings.

## Credit Settings

Per level: reward for a correct answer, penalty for a wrong answer, penalty
for a skip (a time-out currently costs the same as a skip). Plus the daily
login bonus (once per Japan calendar day). Its "🎁 Daily login bonus!"
pop-up shows once per day for each account — on whichever phone or
computer opens the dashboard first — not again after logging out and in.

- Penalties are entered as positive numbers (`2` = minus 2).
- The skip penalty must be smaller than the wrong-answer penalty.
- Changes apply from now on; past credit records are never rewritten.
- The current numbers are **placeholders** until you confirm them (a
  warning is shown until you tick "These are the confirmed values").

## Kanji Fishing open days

**Admin → Kanji Fishing → Open days for students (Japan time)**: choose
"Only on the days below" and tick the days (Saturday + Sunday to start), or
"Every day (no limit)". Optionally "Only from … to …" for opening hours.
**Save open days**. The badge shows whether students can play right now.
Teachers and admins can always play.

## Species Library and Special Events

**Admin → Species Library**: all event species. Tap one to change its name,
kind (how it moves), rarity or picture, or to hide it. **+ Add species** to
add your own (PNG or WebP with a see-through background, 1 MB max).

**Admin → Special Events → + New event**:
1. Title, message, start and end (Japan time).
2. Mode: **🧪 Test** (only admins see it — try it in Kanji Fishing first),
   **Live** (everyone), **Off**.
3. **+ Choose species** and set, for each: 1 in N chance per round, total limit,
   per-player limit, who, where (solo/battle/both), bonus question level,
   bonus credits, 🔔 (legendary only). Rarity fills in sensible defaults.
4. **Save**. "Who caught what" lists the catches. An event with catches can't be
   deleted — switch it **Off** instead.

## Aquarium

Admin → **Aquarium**: students keep fish they caught in Kanji Fishing in an
aquarium on their My Page and feed them with credits.

- **Prices and times**: price to add a fish (default 200 credits), price of
  one feed (default 3), time one feed gives (default 24 hours) and the most
  time a fish can have ahead (default 168 hours = 7 days). New prices apply
  from the next tap; fish keep the time they already have.
- **Boxes**: number of aquariums, fish alive, fish dying within 24 hours,
  dead fish, total feeds and credits spent.
- **Strongest fish** (most feeds), **All aquariums** (alive / dead / last
  fed / when the next fish dies) and **Dead fish** (latest 100). Times are
  Japan time. Tap a name to open their profile.
- Saving is recorded in the Admin Log (`aquarium_settings`).

## Welcome Animation

Admin → **Welcome Animation**: the full-screen "Welcome to Gakuzen"
animation students see on their home page (dashboard).

- **Show the welcome animation**: on or off for everyone.
- **How long it lasts**: 2–10 seconds (default 4).
- **Play it at most once every … hours**: 1–168 (default 3; 24 = once a
  day). It counts per account, so a phone and a computer share the same
  hours. It plays on the first home page visit after that time.
- **Preview**: plays it right there in English, 日本語 or नेपाली with the
  length you typed (even before saving). Students are not affected.
- Students can always tap it or press Skip. When the daily bonus is due
  too, the bonus pop-up comes after it. Saving is recorded in the Admin Log
  (`welcome_settings`).

## Growth Levels

The level table: name and lifetime credits needed for each level. Level 1
always starts at 0. Add or remove rows to change the maximum level.

Press **Preview** to see how many students would be at each level, then
**Save**. Levels are calculated from **lifetime** credits, so they never go
down when credits are spent or deducted, and changing the table never
removes credits or history. The current names (except level 30, "Master")
and thresholds are **placeholders** until confirmed.

**Nobody goes down (Dec 2026).** Saving never lowers a student's level:
just before the new numbers are saved, everyone's current level is kept as
their minimum, and they move up again once their credits reach the next
level. The preview counts students the same way. In December 2026 every
level was made **twice as hard** (database file 0017: Level 2 = 100,
Level 10 = 2,340, Master = 19,140 with the starting numbers); every student
kept the level they had. If levels are removed, a kept level becomes the
new top level.

## Ikouzen (行こう善)

Admin → Ikouzen (in Site Settings). Ikouzen is a hidden outings and
weather section at `gakuzen.../ikouzen`. Everyone sees the ⛅ Ikouzen tile in
MENU, but only people who know the password (and admins) can get in.
- **Password:** type a new shared password (4–64 characters) and press
  Save. Tell it only to the people who should use Ikouzen. Changing it does
  not lock out people who already joined.
- **Members:** everyone who has opened Ikouzen, with their home town.
  Press Remove to take someone out; they need the password again.
- Admins never need the password. Each person's home and places are
  private (only the town name shows here).
- To add it to an iPhone home screen: open the page in Safari → Share →
  Add to Home Screen.
- What members get: weather + calendar + warnings, outings (onsen, drives,
  parks, fruit picking, roadside stations, rainy-day ideas, events and
  offers, day plan) and a vegetable garden (40 vegetables with pictures and
  コツ, reminders, their own vegetables). Everything a member adds is private:
  admins cannot see it either. Nothing to manage for the admin.
- **Photo album:** members can save photos of outings and the garden. Photos
  are private (admins cannot see them either), made smaller before saving
  (about 0.3 MB each), max 3,000 per person. They use the free Supabase
  storage (1 GB ≈ 3,000 photos in total); check Supabase → Storage →
  `ikouzen-photos` if space ever runs low.

## Admin Log

Every admin action with time (Japan), admin, student, reason and details
(old and new values for settings and credit corrections).

## Things only possible from the Supabase SQL Editor

- Giving or removing admin rights:
  `update public.profiles set role = 'admin' where username = '…';`
  (`'student'` to remove).
- Deleting an administrator account (remove the admin role first, then use
  the Students page).
