# Gakuzen learning system — investigation and plan

Written Nov 2026 (Stage 1 of the "Dashboard improvements & learning system"
request). Nothing in this plan has been built yet. The owner chooses the order;
each feature becomes its own pull request.

## 1. Summary

Gakuzen already has two strong foundations for a real learning system:

1. **A large, structured question bank**: 6,500 questions, written for
   Gakuzen. Every question has an English explanation. About 3,000 distinct
   words have a reading and a meaning, and 2,750 example sentences come with
   an English translation.
2. **A detailed answer history**: every answer is stored separately — which
   question, which choice the student picked, right or wrong, and how long they
   took.

Together these are enough to build **weakness-based practice, a personal
study plan, and flashcards without writing any new learning content**. A
**workbook** is also possible for vocabulary, kanji and grammar. Reading
comprehension and listening are not: there is no content for them yet, and
inventing it is out of scope.

Recommended order:
1. weakness practice and a "next step" study plan
2. flashcards
3. a workbook per level
4. tools for teachers and the admin

Details are in sections 5–8.

## 2. What was inspected — and what could not be

| Inspected (directly) | How |
| --- | --- |
| All 11 database migrations (every table, function and permission rule) | `supabase/migrations/0001`–`0011` |
| The full question bank: 6,500 rows | `content/questions.csv` (the "built-in list" the admin loads) |
| How every statistic and badge is calculated | the SQL functions `get_public_profile`, `get_profile_activity`, `get_profile_extras` |
| All student pages, admin pages, translations (EN/JA/NE) | `src/` |
| A working copy of the database, built from the migrations with test data | local Postgres used by the automatic tests |

| **Not** accessible (not checked) | Why |
| --- | --- |
| The **live Supabase database**: real students, their quiz history and scores, and how many questions are currently active there | No live database credentials are available in this development session, and they must not be added. So I can't say how many students there are or what they get wrong — only what the data *structure* allows. |
| The owner's **Google Sheet** | Its link is stored only in the live database. Since Nov 2026 the questions come from the built-in list, so the sheet is probably out of date anyway. |
| The **Vercel** and **Supabase dashboards** | Not connected to this session. |

Unknown: whether the live site has already applied the Nov 2026 update with
3,500 more kanji/vocabulary questions. If it has, the live bank has 6,500
questions; if not, 3,000.

## 3. What data exists

### Question bank (`questions` table / `content/questions.csv`)

| Per JLPT level (N5–N1) | Questions | Format |
| --- | --- | --- |
| Kanji — reading | 250 | see 学校, choose がっこう |
| Kanji — "which kanji?" | 250 | see がっこう, choose 学校 |
| Vocabulary — meaning | 250 | see a word, choose the English meaning |
| Vocabulary — "which word fits?" | 250 | a sentence with a gap |
| Grammar — fill the gap | 300 | a sentence with a gap |
| **Total per level** | **1,300** | **6,500 in all** |

Each question has an ID, a level, a category, a question type, the question,
the correct answer, 3 wrong answers, and `explanation_en`.

What the explanations contain (checked across all 6,500 rows):

- **Words**: `学校（がっこう）— school`. This gives about **3,000 distinct
  words with a reading and a meaning**: N5 509, N4 418, N3 611, N2 747,
  N1 734. 1,470 words appear in 2–4 different question formats.
- **Sentences** (all grammar questions and vocabulary-sentence questions):
  the full sentence, its English translation, and a short note. That is
  **2,750 example sentences with English**.
- **Grammar notes**: the third line names the grammar point, e.g.
  `〜ので = because`. There are roughly **870 different grammar points**
  (N5 ≈ 80, N4 ≈ 120, N3 ≈ 190, N2 ≈ 240, N1 ≈ 240). At N2 and N1 most
  points have only 1–3 questions.

What does **not** exist:

| Missing | Effect |
| --- | --- |
| A **difficulty** value per question | Difficulty can only be judged by JLPT level. Later it can be **measured** from real answers (the share of students who get each question right). |
| A **grammar-point tag** (a separate field) | The point is only inside the explanation text. Grouping by grammar point needs a new field, filled automatically from the note and then checked. |
| A **link between questions about the same word** | 学校 appears in up to 4 questions with nothing connecting them. Flashcards and "I know this word" need a shared word key. |
| **Reading comprehension** passages | None. Would need new content (a teacher or licensed material). |
| **Listening** audio | None. Would need recordings or text-to-speech, plus storage. |
| **Nepali explanations** | `explanation_ne` is empty in all 6,500 rows. The site's interface is translated into Nepali, but explanations fall back to English. (Decided earlier: no automatic translation.) |
| **Japanese explanations** | No column for them. (Earlier idea: an `explanation_ja` column — still undecided.) |

### Student data (structure — live contents not inspected)

| Table | What it records | Useful for |
| --- | --- | --- |
| `quiz_sessions` | every quiz: level, type, mode (normal or Study Notebook), score, credits, start/end time | progress over time, streaks, which levels and types a student practises |
| `quiz_answers` | **every single answer**: question, the shuffled choices, **which choice was picked**, right / wrong / skipped / timed out, when it was shown and answered | weak areas, **repeated mistakes**, **which wrong answer is chosen** (common confusions), answer speed |
| `notebook_entries` | the Study Notebook: questions missed automatically or saved by the student | an existing "review my mistakes" list |
| `daily_activity`, `credit_transactions` | login days, credits | streaks, growth level |
| `profiles` | JLPT goal level + exam date, language, role, class membership | the plan's target and pace (the goal date already exists) |
| `classes`, `class_members` | teachers and their students | a class-wide weakness report for teachers |

Badges are calculated from these tables every time a page loads; nothing extra
is stored.

## 4. What can be built from it

| Feature | Uses existing data? | New content needed? | Database change |
| --- | --- | --- | --- |
| Weakness-based practice | Yes — `quiz_answers` | No | A new function only |
| Personal study plan ("what to do next") | Yes — answers, goal level and date | No | A new function only |
| Flashcards (words, kanji) | Yes — the ~3,000 words from the explanations | No | Word key + one progress table |
| Grammar flashcards / grammar review | Yes — grammar notes + 1,500 sentences | No | Grammar-point field |
| Workbook per level (vocabulary, kanji, grammar) | Yes | No (built from the bank) | The two fields above |
| Workbook — reading comprehension | No | **Yes** | New content + table |
| Listening practice | No | **Yes** (audio) | New content + storage |
| Question-quality report for the admin | Yes — the answers of all students | No | An index + admin function |

## 5. Recommended learning system

### Step 1 — "Practise my weak spots" and "What next?" (highest value, smallest change)

> **Status (Nov 2026): dropped for now by the owner.** Kept here for reference.

**Purpose**: stop students repeating what they already know. Send them
straight to what they get wrong.

- **Weak spots**: for each student, calculate accuracy per *level × type*
  (e.g. "N3 grammar 52%", "N4 kanji 'which kanji?' 61%") from
  `quiz_answers`. Only use groups with enough answers (for example 10 or
  more), so a few lucky or unlucky answers don't mislead.
- **Repeated mistakes**: questions answered wrongly two or more times, and
  pairs the student keeps confusing (from the **chosen** wrong answer, e.g.
  always picks 待 for 持).
- **"Practise my weak spots" quiz**: a normal quiz drawn mostly from the
  weakest group, plus questions the student got wrong before. It earns credits
  like any quiz. This is an extension of the existing Study Notebook practice,
  which already restarts missed questions.
- **"What next?" card on Home**: one clear suggestion, e.g. *"Your N3
  grammar is 52% — do a 10-question N3 Grammar quiz"*. It uses the goal level
  and exam date already saved on My Page ("38 days to go — about 2 quizzes a
  day").

Database: one or two new read-only SQL functions (`my_weak_spots`,
`start_review_quiz`). No new tables. Tested like every migration.

### Step 2 — Flashcards with spaced repetition

> **Status (Nov 2026): built for vocabulary and kanji** (migration
> `0013_flashcards.sql`). Differences from this plan: the word key is a
> generated column `questions.flashcard` filled by the database from the
> explanation (no build-script step), and two tables were added
> (`flashcard_progress`, plus `flashcard_days` for the streak). Grammar cards
> are still to do.

**Purpose**: memorise words and kanji efficiently. Cards a student finds hard
come back sooner; known cards come back later.

- **Cards**: built from the bank — word, reading, meaning, and an example
  sentence where one exists (2,750 available). Kanji cards come from the same
  words. Grammar cards: the grammar point, its meaning, and the example
  sentences that use it.
- **Student actions**: flip a card; mark it **"I know it"** or **"Review
  again"**. A "Difficult cards" pile is kept.
- **Uses quiz history too**: words the student missed in quizzes start in the
  "review" pile automatically.
- **Database**: a `word_key` on questions (e.g. `学校`) so the 2–4 questions
  about one word share one card. A grammar `topic` field for grammar cards.
  One new table `flashcard_progress` (student, card, box 1–5, next review
  date). Both fields are filled automatically from the explanations by the
  same build script that makes the built-in list, then spot-checked.

### Step 3 — Digital workbook per level

**Purpose**: an organised place to study *before* testing, not only quizzes.

- **Chapters per level**: Vocabulary (word lists by theme or alphabetical,
  with readings, meanings and an example), Kanji (the words, with readings
  and "which kanji?" practice), Grammar (one page per grammar point: meaning,
  example sentences with English, then 3–5 practice questions from the bank).
- **Review page** at the end of each chapter: a short quiz made of that
  chapter's questions, and progress ("Chapter done: 80%").
- Uses the same `word_key` and `topic` fields as Step 2, so there is no
  duplicate content.
- **Reading** and **Listening** chapters are left out until there is real
  content (see section 7).

### Step 4 — Further suggestions (each uses data we already have)

- **Teacher class report**: for a teacher's class — the weakest topics, the
  most-missed questions, students who stopped studying. Teachers can already
  see their students; this adds a summary. *Purpose: teachers can plan
  lessons around real gaps.*
- **Question-quality report for the admin**: questions almost nobody gets
  right, or a wrong answer chosen surprisingly often. These usually point to a
  confusing or faulty question. *Purpose: since the questions were written by
  AI, this is the fastest way to find the ones a teacher should check first.*
- **Measured difficulty**: once enough students have answered, label each
  question easy, medium or hard from real results. Plans and quizzes can then
  increase difficulty gradually.
- **Mock exam mode**: a longer, timed test mixing all types at one level,
  scored against a pass mark. *Purpose: exam readiness before the real JLPT
  date, which students already set as their goal.*
- **"Words I know" counter towards the goal**: e.g. "N4: 312 of 418 words
  known", taken from flashcards and quiz results. *Purpose: a concrete
  measure of readiness.*

Not recommended now: leaderboards for students (decided earlier to keep them
for staff), automatic translation of explanations (decided earlier), and
AI-generated reading passages or audio presented as real exam material.

## 6. Database additions (minimal)

| Change | Kind | For |
| --- | --- | --- |
| `questions.word_key` (text, optional) | new column | flashcards, workbook, "words I know" |
| `questions.topic` (text, optional; grammar point) | new column | grammar cards, workbook pages, weakness by grammar point |
| `flashcard_progress` (user, card key, box, due date, last result) | **one new table** | spaced repetition |
| index on `quiz_answers (question_id)` | index | question-quality report (all students) |
| `my_weak_spots`, `start_review_quiz`, `my_study_plan`, admin/teacher report functions | functions | Steps 1 and 4 |

Nothing existing is changed or deleted. The Google Sheet and built-in list
format would get two optional columns (`word_key`, `topic`); old sheets
without them keep working.

## 7. Possible problems

- **Grammar points are free text.** Notes sometimes name two patterns
  (`〜一方だ … 〜反面 …`) or a general label ("particles (mixed practice)").
  Automatic tagging will need a manual check, especially N2/N1.
- **Thin data per grammar point.** At N2/N1 most points have 1–3 questions,
  so "weak at 〜かたがた" can't be judged from one answer. Weakness should be
  judged by *level × type* first, and by grammar point only when there are
  enough answers.
- **Word forms differ.** Sentence answers are sometimes conjugated (泳いで,
  not 泳ぐ). Word keys need the dictionary form; the note line usually
  gives it.
- **Volume.** `quiz_answers` grows by roughly 10 rows per quiz. Per-student
  analysis is fast (it reads only that student's quizzes). All-student
  reports need the new index and must stay under Supabase's 8-second limit
  and 1,000-row reads (as already handled on Admin → Questions).
- **No live data checked.** Thresholds (e.g. "10 answers before judging")
  should be confirmed once real students have used the features for a few
  weeks.
- **Question quality.** All 6,500 questions were written by AI and checked
  automatically, not by a teacher. The quality report (Step 4) helps, but a
  teacher review is still recommended, N2/N1 first.

## 8. Decisions for the owner

1. Which step to build first (recommended: Step 1).
2. Whether a teacher can review the AI-written questions, and any automatic
   grammar tags.
3. Later: whether to add reading and listening content, and where it would
   come from.

## 9. Done in this update (Stage 2, sections 1–5 of the request)

- **Badges**: every badge, collected or grey, opens a small popup with what
  it means, how to get it, and the student's progress (EN/JA/NE). It closes
  with the ✕ button, the Close button, the Escape key, or a tap outside.
- **Logo**: no logo was designed. The brand name is now drawn by one
  component (`src/components/logo.tsx`), used by the header and the footer,
  so the future logo is a one-file change.
- **Study Calendar** removed from My Page. Its data is kept; the streak and
  study-day numbers above it still work.
- **My Page made compact**: quizzes completed, questions answered, average
  and highest score in one row; tighter header card; JLPT progress moved
  above the badges; smaller badge tiles (5 per row on phones, 10 on
  computers); charts in cards; "coming soon" sections reduced to one line.
  About 34% shorter on a phone.
- **MENU button**: a bright orange button with white "MENU" text (メニュー /
  मेनु in Japanese / Nepali) replaces the three-line icon on phones and
  tablets. Same menu as before.
