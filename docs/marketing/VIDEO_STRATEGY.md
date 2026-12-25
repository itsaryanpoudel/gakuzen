# Gakuzen video strategy: shorts and episodes

Owner (2026-12-25): "Also consider short video not just 60 sec, think
strategically." The brief is in `VIDEO_BRIEF.md`; each video's record is in
`scripts/tiktok/HISTORY.md`.

## Two formats, two jobs

| | **Shorts** (10–25 s) | **Episodes** (exactly 60 s) |
|---|---|---|
| Job | Reach: get discovered, get replays | Trust: teach properly, build the series and brand |
| Why it works | Short videos are watched to the end and often looped, which the algorithm rewards | Room for a story, a payoff and real Gakuzen screens |
| Shape | Hook → one quiz or one fix → quick end card | Hook → curiosity → content → payoff → Gakuzen → CTA |
| CTA | "Comment your answer" / "More quizzes free at gakuzen.com" | Slogan + gakuzen.com + "Next episode" |
| videos.json | `"short": true` | `"length": 60`, `"series": …` |

**Spin-offs:** every episode gives 1–2 shorts, for example its hardest
question alone, or one mistake alone. The short reaches new people, and the
series badge points them to the full episode on the profile.

**Comment challenges:** a short with a question and *no answer*
(`"noReveal": true`). Viewers comment their guess, and comments push the
video further. Two to three hours after posting, the owner pins the answer
as a comment. The text to pin is in that video's `pinnedAnswer` in
videos.json and in its HISTORY record.

## Weekly rhythm (Phase 1: Discovery)

One post a day at 6:00 pm Nepal time, as in the marketing plan.

- 2 episodes a week: one series continues (e.g. JLPT Challenge Ep 2, the
  N4 challenge).
- 4–5 shorts a week, mostly spin-offs, plus one comment challenge.
- Formats and series alternate, so two days in a row never look the same.

Later (not now): TikTok's Creator Rewards program pays only for videos
**longer** than one minute (check the current rules first). If Gakuzen
joins it, episodes become about 65 s. Until then, the owner's exact
60 s rule stands.

## Series (each episode works on its own)

1. **JLPT Challenge:** Ep 1 N5 (done), Ep 2 N4, Ep 3 N3, Ep 4 N2, Ep 5 N1.
   Each episode has 3 questions that get harder.
2. **Japanese Mistakes:** Ep 1 beginner mistakes (done), Ep 2 vocabulary,
   Ep 3 kanji, Ep 4 grammar, Ep 5 mistakes foreigners make in Japan.
3. **From Zero:** Ep 1 day-one phrases (done), Ep 2 hiragana from zero,
   Ep 3 first sentences, Ep 4 everyday Japanese, Ep 5 ready for N5.

Next formats to try (the golden rule asks for a fresh format regularly):
a workplace mini-story, beginner vs advanced, a kanji "mystery" (guess the
meaning from its parts), and a before/after learning story.

## Recognisable Gakuzen look (keep consistent)

- Navy #00224D and red #C8102E with a sun-yellow highlight, and soft
  blue/peach backgrounds.
- The Gakuzen mark at the top left, and a series badge at the top right.
- Every hook card is visible on frame 1, punches in with an impact sound,
  shows the Japanese big and has yellow-highlighted punch words.
- Bold navy subtitles, and the same navy end card with the logo and slogan.

## What to measure (ask the owner, never guess)

For each video, 3–7 days after posting: views, average watch time, % who
watched the full video, shares, saves, comments, profile views and website
clicks. In the TikTok app: Profile → ☰ (top right) → TikTok Studio →
Analytics, then tap the video (menu names can change a little). Add the
numbers to the video's HISTORY record. Then compare hooks (which kept
people past 3 s), formats (shorts vs episodes) and topics.
