# Gakuzen marketing videos: the owner's brief (standing rules)

The owner gave this brief on 2026-12-25, as two pasted documents: the
"60-second viral marketing video master prompt" and "Continuous growth &
future video evolution system". This file condenses it rule by rule. Read it,
with `docs/marketing/VIDEO_STRATEGY.md` and `scripts/tiktok/HISTORY.md`,
before planning or making any Gakuzen video.

## Owner rules (hard rules: the tool enforces the first)

1. **An English voice on every video, all the way through.** Every scene is
   narrated in English. (The owner wrote "Also add voice on all. English. Make
   that rule!!".) `make.mjs` refuses to render a scene without an English voice.
2. **Japanese words always sound Japanese.** The English narrator never reads
   a Japanese word (みず, あなた, さん, を, kanji, Gakuzen…) in an English way.
   Those words are spoken by the Japanese voice, mid-sentence: `{{みず}}` in
   videos.json. (Owner, 2026-12-25: "The english speaker should not pronounce
   the japanese in english way. Make it Japanese to all videos".)
   **あ on its own** always uses the owner's chosen recording
   (`scripts/tiktok/sounds/ja_a.wav`): a clear, open "Aaa" like Nepali आ,
   0.55 s. The owner picked it from 25 samples on 2026-12-25 ("Make this
   default from now on"); computer voices made a lone あ sound like "aw/uh?".
   The tools use it automatically. Don't replace it without asking the owner.
   **But avoid single vowels altogether** (owner, 2026-12-25: "Try not to use
   Japanese single vowel letters coz it is not perfect till now"): never speak
   あ い う え お (or を, which sounds like お) on its own. Speak a word with
   that sound instead (あさ, いぬ, うみ, えき, おちゃ, コーヒーを…). The letter
   can still be shown on screen. `make.mjs` refuses a lone vowel.
3. **English only:** voice, subtitles and explanations. Japanese appears only
   as the thing being taught. No Nepali or Hindi narration in these videos.
   **Exception (owner, 2026-12-26: "Japanese version too with sound script"):** a video for
   teachers in Japan may also get a full **Japanese version** (`--lang ja`: Japanese text,
   Japanese teacher screens, the whole voice by one native Japanese voice, its own voice script
   `voice-scripts/<id>.ja.md` and recording folder `voiceover/<id>.ja/`). First: video 17.
4. **Short videos as well as 60-second ones.** The owner: "consider short
   video not just 60 sec, think strategically". See VIDEO_STRATEGY.md.
5. **Never invent features or fake screens.** Phone scenes show only real
   screens filmed from the live site (`scripts/tiktok/screens.mjs`). Claims
   must match what the site shows.
6. **Educational accuracy first.** Never sacrifice accuracy or honesty for
   views. No made-up statistics.
7. **Keep a history.** Add one record per video to `scripts/tiktok/HISTORY.md`.
   Never pretend to have analytics: ask the owner for them.
8. As always: original designs only; never show the password-gated game or
   the private Ikouzen pages.

## Approved format (owner, 2026-12-25): keep using this

The owner: "Just remember the video format now and i will suggest in
future". Until the owner suggests a change, every new video uses this format
(the 13 videos re-made on 2026-12-25 and the 20-second brand video are the
reference).

- **Three kinds:** shorts (10–25 s, one quiz or one fix), episodes (exactly
  60 s, a series with "Next: Ep N"), and the 20-second brand video (motion
  graphics with the /brag skill: hook → reveal → real screens → end card).
- **Shape:** the hook is on screen from frame 1 with an impact sound and the
  Japanese teased big → content (quiz with timer, word cards, fix cards,
  real phone screens) → a comment/save line → end card: logo, "Learn
  Japanese. Build confidence. Move forward.", gakuzen.com.
- **Look:** 1080×1920, light Gakuzen background, navy text, orange accents,
  white cards, the logo top left, subtitles in a dark pill, real Gakuzen
  screens only.
- **Sound:** English voice on every scene; Japanese words by the Japanese
  voice, few and clear; never a single vowel on its own; background music
  plus soft sound effects; loudness −14 LUFS.
- **Delivery:** the MP4, a cover, and a description with 5–6 hashtags
  (`docs/marketing/CAPTIONS.md`), always ending with #gakuzen and a
  gakuzen.com line; a HISTORY record per video; post at 6:00 pm Nepal time.

## Format (episodes)

- Vertical 9:16, 1080 × 1920. TikTok, Instagram Reels, YouTube Shorts.
- **Exactly 60 seconds** for full episodes (`"length": 60` in videos.json).
- Timeline:
  - **0–3 s, hook:** a surprising statement, an unexpected question, a quiz,
    a relatable problem or a mystery. Never open with a logo, intro or greeting.
    Draft 3 options with the viral-hooks skill and pick the strongest new one.
  - **3–10 s:** build curiosity with a problem, challenge or mystery.
  - **10–35 s:** the main content, valuable and fast-paced.
  - **35–48 s:** the payoff (the answer, the lesson or a twist).
  - **48–56 s:** Gakuzen, shown naturally on real screens.
  - **56–60 s:** a memorable call to action. Slogan: **"Learn Japanese. Build
    confidence. Move forward."**
- Retention: curiosity gaps, mini cliffhangers, progressive challenges, a
  new visual every 2–4 s, and questions that invite comments. Don't reveal
  the answer too early, and don't feel rushed.
- Look: premium and modern, with a Japanese feel, bold readable subtitles and
  smooth motion. Avoid pixel art, cheap cartoons, static slideshows and
  excessive logos.

## Content categories (rotate)

A. Japanese challenges (Can you pass N5? Read this kanji in 5 s; 3 questions
that get harder; beginner vs advanced).
B. Japanese education (words people confuse, grammar mistakes, everyday
expressions, kanji that look easy, memory tricks).
C. Japan life (work expressions, convenience stores, foreigners' mistakes).
D. Emotional storytelling (learning from zero, JLPT struggle, why people
give up, beginner to advanced).
E. Gakuzen itself (the platform, N5–N1 study, kanji and vocabulary, the Zero
Course, the real learning experience).

## For every video, produce

Descriptions and hashtags for each video live in `docs/marketing/CAPTIONS.md` (add one per new video).
**Owner rule (2026-12-26):** "From now on, after generating videos, also generate the video description with hashtag." Every time a finished video is sent, its description + hashtags go in the same message, ready to copy.

Title, hook, full script with timestamps, scene descriptions, AI
video-generation prompts per scene (optional cinematic B-roll, made in
another tool), English voiceover, exact subtitles, camera and motion
notes, music direction, sound effects, editing and transitions, branding
placement, the call to action, a caption and hashtags. The production
pack doc holds these. The video tool renders the motion-graphics version
itself.

## Quality check before approving

Does the first second stop the scroll? Are the first 3 s irresistible? Is
there a reason to watch to the end? Does it give real value? Is there a
satisfying payoff? Does Gakuzen appear naturally? Would people share it?
If the concept is weak, rewrite it.

## Growth system (never reset)

- Each new video builds on the earlier ones. Don't reuse hooks, structures,
  visual sequences or scenarios. Evolve a recognisable Gakuzen identity.
- Improve step by step: story, visual quality, originality, hook strength,
  emotion, educational value, editing, brand recognition, engagement and
  conversion.
- When analytics are available, use them: views, watch time, retention,
  completion, shares, saves, comments, likes, profile visits and website
  clicks. Learn *why* a video worked; don't copy it.
- Make **connected series** in which each episode also works alone: JLPT
  Challenge (N5→N1), From Zero to Japanese, Japanese Mistakes, and more.
- Brand identity: the same typography, logo treatment, ending, editing
  style and recurring formats, so viewers know it's Gakuzen before they
  see the logo.
- Experiment: mini-stories, workplace scenes, quizzes, mysteries,
  before/after, documentary, comedy, animated explanations and plot twists.
  Balance proven formats with new ones.
- **History record per video:** number, title, topic, hook, format, visual
  style, main lesson, CTA, what was different from before, what to improve
  next time, and performance when known.
- Phases: 1 Discovery → 2 Recognition → 3 Community → 4 Trust →
  5 Conversion → 6 Brand authority.
- **Golden rule:** every new video must be better at one thing or more: a
  more creative idea, a better story, a stronger hook, more value, better
  visuals, a fresh format or stronger brand recognition.
- Think about the next 100 videos. Gakuzen should be a brand people enjoy
  following because every video teaches them something, not an app that
  keeps advertising itself.

## Voice workflow (owner rule, 2026-12-26)

"Give me script first and i will generate audio file from eleven labs and give it to you then u put and make video."

1. Claude writes the video and sends the **voice script first**: a text-only block to paste into
   ElevenLabs (no times or numbers, Japanese words in kana).
2. The owner makes **one** audio file (Multilingual model, one voice for English and Japanese) and sends it.
3. Claude cuts it at the pauses into the lines (`scripts/tiktok/voiceover.py`), renders the video with it
   and sends it. The computer voices are only used to time the plan.
4. ElevenLabs free-plan audio: normal posts only, not for paid Promote.


## Layout on the phone (owner, 2026-12-26)

The owner's TikTok screenshot showed the old layout sitting left of centre and the Gakuzen
logo under TikTok's "Following / For You" tabs. Since then (1080×1920 frame):
- Everything is **centred**: content column x 130–950 (820 px wide), same margin both sides.
- The Gakuzen logo row (and the series pill) is centred at y ≈ 218–290, below TikTok's top tabs.
- Content sits in y ≈ 306–1456; subtitles at y ≈ 1468, above TikTok's caption area.
Videos 01 and 02 were posted with the old layout; 03 onwards use the new one.
