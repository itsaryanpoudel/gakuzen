---
name: tiktok-video
description: Make Gakuzen TikTok/Reels/Shorts marketing videos (English voice, music, real Gakuzen screens) from scripts/tiktok/videos.json — 60-second series episodes and 10–25 s shorts. Use when the owner asks for new videos, more videos from the plan, or changes to existing ones.
---

# Gakuzen marketing videos

Read first, every time:
1. `docs/marketing/VIDEO_BRIEF.md` — the owner's brief and hard rules, incl. the
   **Approved format** (keep it until the owner suggests changes). Descriptions +
   hashtags for every video go in `docs/marketing/CAPTIONS.md`.
2. `docs/marketing/VIDEO_STRATEGY.md` — shorts vs episodes, series, rhythm.
3. `scripts/tiktok/HISTORY.md` — every video so far. Never repeat a hook,
   structure or scenario; each new video must improve on at least one thing.
4. `scripts/tiktok/README.md` — the tool.
5. Hooks: use the **viral-hooks** skill (`.claude/skills/viral-hooks`, installed
   2026-12-25 at the owner's OK) to draft 3 hook options per new video, then pick
   one that is new against HISTORY.md. Owner rules still win: English, under
   12 words, no clickbait the video can't deliver, Japanese said by the Japanese voice.

Hard rules: **English voice on every scene of every video** (owner rule; the
tool refuses otherwise), **Japanese words spoken by the Japanese voice**
(`{{みず}}`, `{{かんじ|kanji}}`, `{{がくぜん|Gakuzen}}` in narrator lines; never romaji
for the English voice; a lone あ automatically uses the owner's chosen
recording `scripts/tiktok/sounds/ja_a.wav`, also in any other video tool), **no
single vowel spoken on its own** (あいうえお or を: say a word such as あさ instead;
the tool refuses), English only, real screens only (never mock-ups),
no invented features or statistics, accurate Japanese, never show the
password-gated game or Ikouzen.

Steps:
1. Setup once per session: `bash scripts/tiktok/setup.sh` (voices need
   `huggingface.co` + `us.aws.cdn.hf.co` allowed; use update_environment).
2. Plan the batch: mix episodes (`"length": 60`, `"series"`) and shorts
   (`"short": true`), usually a spin-off short per episode and sometimes a
   comment challenge (`"noReveal": true` + `pinnedAnswer`). Use the next free
   two-digit id. Write `say` (Japanese voice) in kana; spell out English acronyms
   ("J L P T", "N five"); every Japanese word goes in `{{ }}`.
3. Check timings without rendering: `node scripts/tiktok/make.mjs <ids> --plan
   --out <scratchpad>/out`. Episodes must hit exactly 60.0 s; trim lines until
   they do.
4. **Voice script first (owner rule, 2026-12-26).** Run
   `node scripts/tiktok/make.mjs <id> --plan --voicescript --out <scratchpad>/out`: it writes
   `docs/marketing/voice-scripts/<id>.md` (a text-only paste block, Japanese words in kana) and
   `scripts/tiktok/voiceover/<id>/script.json`. Give the owner the paste block in chat (never
   the timing table: ElevenLabs reads numbers aloud) and **stop**: the owner makes ONE audio file
   in ElevenLabs (Multilingual model, one voice) and sends it. Then
   `python3 scripts/tiktok/voiceover.py <id> <file>` cuts it into the lines (check the printed
   grouping) and the render uses it. ElevenLabs free-plan audio is not for paid Promote.
5. Render: `node scripts/tiktok/make.mjs <ids> --out <scratchpad>/out` (two
   processes in parallel is fine). Real screens are filmed automatically from
   the live site (`screens.mjs`, public pages only).
6. Check frames with ffmpeg (`-ss <t> -frames:v 1`) for overflow/overlap, and
   loudness (`ebur128`, about −14 to −15 LUFS).
7. Add a record per video to HISTORY.md (number, title, topic, hook, format,
   visual style, lesson, CTA, what's different, what to improve, performance
   "not yet available").
8. **Owner rule (2026-12-26): every finished video goes out WITH its description + hashtags** (from `docs/marketing/CAPTIONS.md`, ready to copy, in the same message). Send the MP4s + captions (+ any comment to pin) with SendUserFile, with a
   posting order. Ask the owner for TikTok analytics of earlier videos.
9. Commit tool/videos.json/docs changes (never `out/`, `voices/`, `screens/`)
   on the work branch with a PR.

Nepali versions are on hold (needs the Azure Speech key; the offline Nepali
voice sounded bad to the owner, never post it).
