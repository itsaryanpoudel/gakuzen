# Teacher screens for video 17 (made-up sample class)

Teacher pages need a login, so these phone frames are filmed from a **local** copy of
Gakuzen with a **made-up** class (teacher "sato_sensei", 8 fictional students,
`@example.test` emails). Never point this at the real Supabase project.

The five frames are committed in `../screens/teacher_*.png` (force-added; the rest of
`screens/` is ignored), so normally nothing needs re-filming. To re-film them:

1. Local PostgreSQL 16 (run as the `postgres` user) on socket `/var/tmp/gzpg`, port 54329,
   database `gz`: load `supabase/tests/supabase_mock.sql`, every file in
   `supabase/migrations/`, then `seed.sql`.
2. `npm i pg` somewhere, then `node mock-supabase.js` (port 54321): a tiny stand-in for
   Supabase's REST + auth "user" endpoint. Writes are ignored.
3. Build and start the app against it:
   `NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=local-anon-key npx next build`
   then `... npx next start -p 3456`.
4. `psql -d gz -f fresh.sql` (online = seen in the last 5 min, studying = answered in the last
   15 min, so refresh right before filming), then
   `SID=<id of sita_gurung's latest kanji quiz> node capture.js` (needs `playwright`).

`seed.sql` also adds an earlier week of study and credits for correct answers.

**Japanese frames** (`teacher_*_ja.png`): before filming, rename the class and message in Japanese
(`update classes set name='N5 朝のクラス'`; `update events set title='金曜日に模擬試験', description='金曜日の10時に、N5の模擬試験をします。今週は毎日、漢字を練習しましょう！'`),
then run `capture.js` with the `lang` cookie set to `ja`, locale `ja-JP` and output names ending `_ja.png`.
