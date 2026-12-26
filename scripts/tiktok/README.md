# Gakuzen TikTok video maker

Makes ready-to-post TikTok videos for Gakuzen's marketing plan. Every video
comes in **two versions**:

- `_ne`: Nepali narration and Nepali on-screen text
- `_en`: English narration and English on-screen text

Both versions use a Japanese voice for the Japanese words, and both have
original background music and sound effects. Nothing here touches the website
or the database.

## What you get

For each video in `videos.json`, the folder `scripts/tiktok/out/<id>/` gets the files below.
English is made by default; add `--lang ne` (or `--lang ne,en`) for Nepali once the Azure key is saved.

| File | What it is |
|---|---|
| `<id>_ne.mp4`, `<id>_en.mp4` | The video: 1080×1920, 30 fps, H.264 + AAC, loudness −14 LUFS, ready for TikTok |
| `cover_ne.jpg`, `cover_en.jpg` | A still to use as the cover |
| `caption_ne.txt`, `caption_en.txt` | Caption text with hashtags, ready to paste |

`out/` and `voices/` are not committed (they are large and can be rebuilt).

## Run it

```bash
bash scripts/tiktok/setup.sh          # once per machine
node scripts/tiktok/make.mjs          # every video, English
node scripts/tiktok/make.mjs 03 05    # only videos whose id starts with 03 or 05
node scripts/tiktok/make.mjs --lang ne
node scripts/tiktok/make.mjs 01 --no-narration   # quick look without Nepali/English voice
```

Each video takes about a minute to render. Playwright's Chromium and ffmpeg
must be installed.

## Adding a video

Add an entry to `videos.json` → `videos`. Every visible text has an `ne` and
an `en` version. The scene types are:

- `hook`: the first 2–3 seconds, which decide whether people keep watching. It is on screen
  from frame 1 with an impact sound. Fields: `text` (the bold line; wrap the punch words in
  `[[ ]]` for the yellow highlight), `tease` (1–3 Japanese words shown big, popping in),
  `tag` (a red challenge pill, e.g. "Answer in 5 seconds"), `say` (the spoken line).
  Make it a challenge, a mistake to avoid, or a promise ("Stop saying ありがとう to everyone"),
  never a made-up statistic.
- `quiz`: question, choices, a 3-2-1 countdown, the answer turns green and is read in Japanese, then an explanation.
  Fields: `label`, `prompt`, optional `big` + `bigKana` (a sentence with ＿), `choices: [{jp}]`, `correct` (index), `say` (kana for the Japanese voice), `explain`.
- `cards`: words or phrases, each read in Japanese, then its meaning.
  `mode: "list"` stacks them all on one screen (up to 5), `mode: "one"` shows one big card at a time.
  Items: `{ jp, kana?, say, mean: {ne, en}, reply? }`. `reply` is an answer card with the same fields (used for the konbini dialogue).
  Items may have a `label` (e.g. a time of day, "7:00 · your neighbour"), shown on the card and narrated (`labelSay`).
- `fix`: a mistake and its correction. `wrong {jp, kana?, say}` is read in Japanese, crossed out (buzz),
  `why` explains; then `right {…}` appears in green (ding) and `fix` says what to do. Plus `title`.
- `phone`: a phone showing **real** Gakuzen screens. `shots: [{ src, scroll?, text, say }]` where
  `src` is a file in `screens/` (`home_full.png` + `scroll` in CSS px scrolls a whole page), or
  `{ seq: "dict_eat", … }` plays a dictionary search typed letter by letter, or
  `{ clip: "about_tour", from: "name", to: "stats", skip?: 0.6, … }` plays a **recorded page tour**
  between two of its steps in real time (the page's own scroll animations, e.g. 学善 written stroke by
  stroke). Tours are listed in `CLIPS` in `screens.mjs` (steps = label, scroll position at 440 px width,
  seconds to hold) and recorded with `node scripts/tiktok/screens.mjs --clip about_tour` (Chrome
  screencast, 30 fps, `screens/clip_<name>/`); missing tours are recorded automatically.
  `screens.mjs` films them from the live site (public pages only) when missing; delete
  `screens/` to refresh. Never use mock-ups.
- `text`: a call to comment or save, `{ "type": "text", "text": {ne, en} }`
- `end`: the logo end card (shared text in the top-level `end` block; a video's own `end`
  overrides it, e.g. with the slogan and a `next` episode line).

Quiz extras: `noReveal: true` makes a "comment your answer" quiz (no answer shown; put the
answer to pin in the video's `pinnedAnswer`).

Video fields:

- `length: 60`: the video is exactly that long (the end card fills the rest; the maker stops
  with "N s too long" if the scenes don't fit). Use `--plan` to see each scene's timing.
- `short: true`: a short video with a quick end card (10–25 s total).
- `series: {en}`: badge at the top right, e.g. "JLPT Challenge · Ep 1".
- `caption`: the post text with hashtags.

Voice rules:

- `say` is what the **Japanese** voice reads. Write it in kana (no kanji) so the reading is always right.
- The Nepali/English voice reads the visible text. If that text has Japanese in
  it, or should be read differently (numbers, symbols), add an override next to it:
  `"say"` for hook/text, `"titleSay"`, `"promptSay"`, `"explainSay"`, `"meanSay"`.
  **Owner rule: every scene must have an English voice.** The maker stops if a scene has no
  narration, or if a narrated line has Japanese without an override.
- **Owner rule: Japanese words are spoken by the Japanese voice, never with an English accent.**
  In a narrator line, wrap them in `{{ }}`: `"{{みず}}. It means water."`, `"Use {{を}} after the object"`.
  `{{かんじ|kanji}}` is spoken in Japanese but shown as "kanji" in the subtitles (also for Gakuzen:
  `{{がくぜん|Gakuzen}}`, hiragana, konbini, romaji). Never write romaji like "Mizu" for the English voice.
- **Owner's default あ:** when あ (or ア, あー) is spoken on its own, the tools use the
  owner's chosen recording `sounds/ja_a.wav` (a clear, open "Aaa" like आ, 0.55 s) instead
  of the computer voice. Words that only start with あ (あい, ありがとう) use the normal
  Japanese voice. Keep this recording for あ in any other video tool too (e.g. /brag).
- **Owner rule: no single vowel spoken on its own** (あ い う え お, or を which sounds like お):
  the voices can't say them well yet. Speak a word with the sound instead (`"say": "あさ"` on
  the あ card). The maker stops with a "vowel rule" error otherwise.
- Subtitles appear automatically for spoken words that aren't already on screen.
  Spelled-out words for the voice ("J L P T", "N five", "gakuzen dot com") show normally.
- Keep text inside the safe area; TikTok's buttons cover the right side and bottom.

## How it works

- `make.mjs` reads `videos.json` and works out each scene's timing from the voice
  lengths. It writes one HTML page whose CSS animations follow that timeline, then
  Chromium (Playwright) takes a picture of every frame and ffmpeg makes the MP4.
- `audio.py` makes the voices, sound effects (whoosh, pop, tick, ding, chime) and
  an original music loop (96 bpm, C–G–Am–F), then mixes them. The music gets quieter
  while someone speaks.

## Voices and licences

| Language | Voice | Licence / cost |
|---|---|---|
| Japanese | pyopenjtalk (offline) | BSD-style, free for commercial use |
| Nepali | **Microsoft Azure** `ne-NP-HemkalaNeural` (natural neural voice) | Azure Speech free tier F0: 500,000 characters a month at no cost; commercial use allowed |
| English | Piper `en_US-ljspeech-high` (offline), trained on LJ Speech | Public domain |

The Nepali voice needs an **Azure Speech key** (region Japan East):

- In a Claude cloud session it is saved as a network secret for
  `japaneast.tts.speech.microsoft.com`, header `Ocp-Apim-Subscription-Key`.
  The key never appears in code or chat.
- On another computer, set `AZURE_SPEECH_KEY` (and `AZURE_SPEECH_HOST` for a
  different region).
- For a male voice, set `GAKUZEN_NE_AZURE_VOICE=ne-NP-SagarNeural`.

An offline Nepali voice (Piper `ne_NP-google-medium`, speaker 9, CC BY-SA
4.0) is kept for previews only: `GAKUZEN_NE_VOICE=piper`. Its pronunciation is
poor, so don't post videos made with it.

Don't swap in Piper voices whose data is "non-commercial" (for example `lessac`,
`ryan`, `hfc_female`): these videos are marketing.

The music and sound effects are generated by `audio.py` and are original.

## Own voice recordings (ElevenLabs) — the default workflow (owner rule, 2026-12-26)

1. `node scripts/tiktok/make.mjs <id> --plan --voicescript --out <tmp>` writes
   `docs/marketing/voice-scripts/<id>.md` (text-only paste block + timing table) and
   `voiceover/<id>/script.json` (expected line lengths). Send the owner the paste block only.
2. The owner makes ONE audio file in ElevenLabs (Multilingual model, one voice) and sends it.
3. `python3 scripts/tiktok/voiceover.py <id> <file>` copies it to `voiceover/<id>/voice.mp3`, finds the
   pauses and groups the speech into the script's lines (best fit of line lengths + longest pauses),
   writing `voiceover/<id>/clips.json`. Check the printed grouping.
4. Render as usual: each narrator/Japanese line plays the next clip and scenes stretch to fit. The tool
   stops with an error if the clip count doesn't match. `--plan --script` shows the new timings ("VO").
   ElevenLabs free-plan audio is not for paid Promote.
