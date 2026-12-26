# Instructions for Claude Code

Before doing anything in this repository, read `PROJECT_CONTEXT.md` (full
project handoff) and `docs/PROJECT_DECISIONS.md` (confirmed vs open
decisions). Follow "Continuing in a fresh Claude Code session" in
PROJECT_CONTEXT.md.

Key rules:
- The owner is not a programmer: explain in plain English; give exact
  click paths for Supabase/Vercel steps.
- Decide design/product details yourself (owner's wish, 2026-12-21) and
  only ask the owner at critical moments: money, deleting or changing real
  data, running SQL, merging/deploying, legal or safety risk. When you do
  ask, ask one question at a time.
- Work on a branch and open a PR; merge only when the owner says "merge".
- Database changes = a new numbered file in `supabase/migrations/` + tests;
  the owner runs it in the Supabase SQL Editor before merging.
- All interface text goes through `src/lib/i18n` (en/ja/ne).
- Never put Supabase secret/service-role keys in the app.
- Game art: BEFORE creating any new Gakuzen game or changing any game
  artwork (Treasure Hunt, Kanji Fishing, any future game), read
  `docs/GAKUZEN_ART_BIBLE.md` and check the work against its section 11
  checklist. No pixel art, no blocky placeholder art.
- Marketing videos (TikTok/Reels/Shorts): follow `docs/marketing/VIDEO_BRIEF.md`,
  `docs/marketing/VIDEO_STRATEGY.md` and `scripts/tiktok/HISTORY.md` (the
  `tiktok-video` skill). Owner rule: **an English voice on every video, every
  scene**, and Japanese words spoken by the Japanese voice (`{{みず}}`), never
  read with an English accent; never a single vowel (あいうえお, を) spoken on
  its own (say a word like あさ instead); English only; real Gakuzen screens only; add a HISTORY record per video.
  **Voice workflow (owner rule, 2026-12-26):** for every video, give the owner the voice
  script FIRST (`make.mjs <id> --plan --voicescript` → the paste block in
  `docs/marketing/voice-scripts/<id>.md`); the owner makes one ElevenLabs file and sends it;
  then `voiceover.py <id> <file>` cuts it and the video is rendered with it. Don't send a
  finished video with the computer voice.
  **Captions (owner rule, 2026-12-26):** every time you send a finished video, put its
  description + hashtags (from `docs/marketing/CAPTIONS.md`; write one there first if missing)
  in the same message, ready to copy into TikTok.
- ChatGPT prompt: when a feature ships, append a numbered "Gakuzen Update N"
  block to PART 2 of `docs/chatgpt/GAKUZEN_CHATGPT_PROMPT.md` (never rewrite
  PART 1) and give the owner that block to paste into ChatGPT.
