---
name: tiktok-video
description: Make Gakuzen TikTok marketing videos (Nepali + English versions, with voice and music) from scripts/tiktok/videos.json. Use when the owner asks for new TikTok videos, more videos from the marketing plan, or changes to existing ones.
---

# Gakuzen TikTok videos

Tool: `scripts/tiktok/` (read its README.md first).

1. Setup once per session: `bash scripts/tiktok/setup.sh`. If voice downloads
   are refused, the environment needs `huggingface.co` and `us.aws.cdn.hf.co`
   allowed (use update_environment; the owner approves the card).
2. Write the new videos into `scripts/tiktok/videos.json`, using the next free
   two-digit id prefix. Ideas come from the Claude Doc "Gakuzen TikTok marketing
   plan" (30 ideas table). Every text needs `ne` and `en`. Write Japanese `say`
   lines in kana. Check Japanese and Nepali for correctness; keep claims honest
   (the site is free "at the moment"; never promise exam results).
   Never show or mention the password-gated game or the Ikouzen pages.
3. Render: `node scripts/tiktok/make.mjs <id-prefixes> --out <scratchpad>/out`
   (English by default; `--lang ne,en` adds Nepali, which needs the Azure Speech
   key saved as a network secret for japaneast.tts.speech.microsoft.com; the
   offline Nepali voice sounded bad to the owner, never post it).
4. Check: pull frames with ffmpeg (`-ss <t> -frames:v 1`) and look at them for
   overflow and overlaps; check that the length is 20–60 s and that no
   "not narrated" warnings remain unless intended.
5. Send the owner the MP4s, covers and caption text with SendUserFile, and say
   which is which (`_ne` Nepali, `_en` English). The owner uploads to TikTok.
6. Commit only `videos.json`/tool changes (never `out/` or `voices/`) on the
   work branch with a PR.
