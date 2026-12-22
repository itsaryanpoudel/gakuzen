# Game World (2D multiplayer Japanese treasure hunt)

Route: `/game` (login required; MENU → 🗺️ Game World). Phaser **3.90.0**
(pinned; Phaser 4 is "latest" on npm and is NOT used).

## Architecture

- `src/app/game/page.tsx` — server page: login check, translated labels,
  player name + colour. Renders `GameWorld`.
- `src/components/game/game-world.tsx` — client component. Loads Phaser
  only in the browser with `import('@/game/start')`, destroys the game when
  the page closes. Full-screen, Home button. On an upright phone the
  whole game is drawn turned sideways (`turned` in game-world.tsx: box
  rotated 90°; start.ts maps touches back and measures the box by its own
  size), so the player just turns the phone — no "turn your phone" box.
- `src/game/` — all game code (TypeScript, no React):
  - `constants.ts` — sizes (tile 50 px; world 1,000 × 80 tiles =
    **50,000 × 4,000 px**), physics numbers, tile ids, label types.
  - `world/generate.ts` — builds the whole world as data from a seed
    (same seed = same world for every player in a room): ground heights,
    caves/underground passage, river + bridge + waterfall, lake, houses,
    castle (walls, floors, towers, secret tunnel), forest/mountain/cloud
    platforms, sky islands, hidden treasure ledge, decorations per chunk.
  - `textures.ts` — all art drawn by code (original cartoon style, nothing
    to license): tileset atlas (extruded, no seams), 20 decoration kinds,
    parallax layers, water, waterfall, player frames (idle/run/jump/fall,
    backpack, colour per player).
  - `scenes/boot-scene.ts` → makes textures, starts the others.
  - `scenes/background-scene.ts` — sky colour per zone (dark underground),
    sun, mountains, hills, drifting clouds; parallax both directions.
  - `scenes/world-scene.ts` — tilemap layers (Phaser only draws what the
    camera sees), one-way platforms, water (swim) and waterfall, decorations
    created/recycled per 1,000 px chunk near the camera (object pool),
    player physics (acceleration, coyote time, jump buffer, short hop),
    camera follow with lerp, dead zone, world bounds, zoom so ~800 world px
    of height are visible (never the whole world).
  - `scenes/hud-scene.ts` — fixed interface: zone banner, position,
    keyboard help; on touch screens a joystick (left half) + Jump button.
  - `controls.ts` — shared touch input (joystick, Jump, Magic; quick taps
    are queued so none is lost between frames).
  - `puzzles.ts` — 60 N5 sentences with a blank (10 kinds × 6: food,
    drink, place, animal, nature, person, thing, time, verb, adjective),
    with English + Nepali. `buildRound(n)` picks 3 sentences of different
    kinds + 6 wrong words from other kinds (so each word fits one blank
    only); all 60 are used before any repeat. Bag size 5, hint after 2 min,
    stars rule. `world/chests.ts` — chest places (one per 1,000 px chunk).
  - Round (world-scene): 9 chests; right words in the first 10 + 4n spots
    (farther each round), wrong words a little beyond. Walking into a chest
    or hitting it with lantern light (F / X / amber button) opens the
    "Inside the chest" popup (`peek`; chests are drawn 57 × 55, 30% bigger):
    the word, its reading and meaning, 🎒 Put in bag / ✋ Leave it. Solo, the
    world scene pauses while it is open; in a race it does not (if another
    racer takes the chest the popup closes). Leave it sets `hold` (no popup
    again until you walk 80 px away) and `leaveUntil` (+`LEAVE_WAIT_MS` =
    5 s): the chest can't be opened at all, by touch or magic, while a
    small ⏳ 5…1 countdown (`leaveTag`) sits on top of it, so a jump-tap
    right after Leave it can't reopen it by accident. Bag full (5): the popup lists the 5
    bag words with 🗑 — tap one: it goes back into its chest
    (`takePeek(i)`; in a race the drop reaches the server before the take),
    then the new word goes in. A dropped word goes back into its chest. Any open ⛩️ Energy Gate opens
    the fill screen: tap a bag word, then a blank. Compass arrow after
    2 min (Easy: 30 s) points at the nearest needed chest, then the nearest open gate.
  - `scenes/menu-scene.ts` — start menu over the drifting world (the world
    waits with controls locked); Start Game calls `world.begin()` and
    launches the HUD. Settings in `settings.ts` (localStorage
    `gakuzen-game-settings`: sound, music volume, controls).
  - `sound.ts` — Web Audio sounds made by code; one AudioContext made on
    the first tap/key; effects + background per zone; 🔊/🔇 (M) mutes.
    🎵 Gentle background music (Dec 22 2026, owner request): made fresh
    every 8-second bar — warm pad chords (D, Bm, G6, A sus) through a dark
    filter, a soft low bass note, and a koto-like pluck walking on the
    D major pentatonic scale (about half the beats quiet), with a soft echo.
    Booked ~2.5 s ahead by a 1-second timer; stops when the 🎵 volume is 0
    or the sound is off. `MUSIC_VOL` 0.8 × the 🎵 setting (default 40 %),
    well under the effects. The river / harbour background is now rare soft
    water drops (`water`) instead of the old loud noise hiss (owner: "the
    waterfall sound is very noisy"); wind, bird chirps and cave drips are
    softer. Test: `e2e_music.mjs` (music plays, river/harbour = water with
    no noise bed, 🎵 0 or 🔇 stops new music, back on → music again).
  - `effects.ts` — particles: dust, splash, bubbles, lantern trail, chest
    glow/coins, petals/leaves/snow, fireflies, birds.
  - Explorer (`textures.ts` `drawExplorer`): 72 × 104 px, 30 frames drawn
    from one jointed skeleton (poses = angles). Animations in world-scene:
    idle, pant, look, hat, compass, run, jump, fall, land, swim, cast.

## Zones (left → right)
Sakura Village · Rice Farm · Great Forest · River & Waterfall · Snow
Mountains · Rocky Caves (+ long underground passage with 3 caverns) ·
Lantern Harbor · Castle (+ secret tunnel to a hidden room) · Sky Islands ·
Treasure Valley (lake, hidden high ledge).

## Stages
1. Inspect ✅ 2. Phaser 3 ✅ 3. Giant world ✅ 4. Camera ✅ 5. Movement ✅
6. Environments ✅ (first version; more art later)
7. Treasure chests + lantern shot ✅ · 7b. Sentence puzzle rounds, Home Door, stars ✅ · 7c. Explorer, start menu, sounds ✅ · 7d. Layered areas + lava, test password, look-alike + 🔒 locked chests, 4 heroes, unique hero names (0047) ✅ · 7e. Treasure Race multiplayer (0048: rooms with 4-letter codes, shared chests, live heroes, emoji, server-checked places) ✅ · 8. Goal · 9. Supabase multiplayer (Presence
for rooms, Broadcast for movement ~10/s, database + checked functions for
chests, scores, rounds) · 10. Japanese questions + scoring · 11. Mini-map ✅ (🗺️ / M) ·
12. Full tests + deploy. Stages 7–10 need a database migration (rooms,
players, rounds, treasures, scores) and a "Game World" tick in Roles &
Permissions.

## Heroes and names
20 grown-up heroes drawn by code in `src/game/hero-art.ts` (Explorer, Ninja,
Battle Robot, Samurai Fox, Snow Bunny, Panda Monk, Dragon Warrior, Sea
Princess, Sakura Fighter, Thunder Cat, Owl Wizard, Pirate Captain,
Astronaut, Witch, Tanuki Trickster, Shadow Knight, Cloud Rider, Desert
Ranger, Bee Warrior, Dino Hunter). Each has 30 poses (same frame map as
before: idle, pant, blink, look, hat, compass, run, jump, fall, land, swim,
cast) painted at 2× and shown at half size (`HERO_K`, `HERO_S`). A hero's
sheet is made only when needed (`ensureHero`) and freed when not used
(`world.freeHero`). The physics player uses a blank 72 × 104 `hero-body`
texture, so the body never changes.

Magic: every hero has its own ball (`orb-<hero>`), trail bits
(`mp-<hero>`) and glow colour; glowing balls use additive light, solid ones
(rock, honey, bats…) do not. Speed (450, big 360), distance, size and hit
circle (radius 10) are the same for every hero.

Picker (start menu → 🧑 Character, and the first Start): a stage on the
left where the chosen hero throws its magic at a target every 1.5 s, with
the hero and magic names under it; a 5 × 4 grid of portraits on the right
(`hero-portraits` atlas).

Race: the database still stores only explorer / ninja / robot / fox, so
`raceBase(hero)` in `constants.ts` maps each hero to one of those (no
schema change); the real hero travels in the live messages (`h` in
GhostPos and RaceMagic), so other players see the right hero and ball.

Choice kept in localStorage (`gakuzen-game-settings`). Hero name:
`game_heroes` table (0047), only via `my_game_hero()` and
`set_game_hero_name(name)`; the page shows a real text box
(`src/components/game/game-world.tsx`) and the game's input is paused
while it is open.

Sharp screens: `start.ts` makes the canvas the real device-pixel size
(up to 2×, capped at about 4 million pixels) and zooms every camera by
that ratio (`view.ts`: `dprOf`, `view`, `uiCamera`); texts are drawn at
the same resolution. Menu, HUD and background still lay out in CSS pixels.

No pull-to-reload: the game box has `data-no-pull`, so the site's "pull
down to reload" (`components/pull-to-refresh.tsx`) never starts there (on an
upright phone the game is turned, and a joystick push looked like a pull),
and html/body get `overflow: hidden` + `overscroll-behavior: none` while the
game is open (put back when leaving).

Menu: animated title (gold gradient + shine), light rays and a magic
circle behind the hero, rising sparkles in the hero's colour, the hero
shows off (looks around, tips the hat, throws its magic), buttons slide in
and Start gently breathes.

## Map size and layout (700 × 160) — a new map every game
The areas are built on a long "drawing board" (`GEN` in constants: 1,000 ×
120 tiles, ground at row 56, the old layout), then `generateWorld(seed)`
cuts it into 8 area blocks (`BLOCKS`) and lays them out (rows move down 40):
- **Sakura Village is always first** (home door + start). The other 7
  (farm, forest, river, mountains, caves, harbor, castle) come in a random
  order; farm, river, mountains, harbor and castle are flipped left ↔ right
  half the time (forest and caves never: their Kanji doors open from the
  east). Tiles, decorations (`flip`), water, lava, waterfalls and doors are
  mirrored with the block.
- Where two areas meet more than 3 tiles apart in height, plank steps are
  added up the side of the lower one.
- The **sky islands** (`SKY`) go to a random column; cloud steps go down
  from the lowest cloud at each end (outwards, or underneath if a mountain
  is in the way). The **treasure valley** (`DEEP`) goes to a random column
  deep underground, with a sloping tunnel down from the surface to each end
  (never through water, lava, waterfalls or Kanji doors).
- `WorldData.zones` / `zoneAt(col, row)` follow the layout (sky colour, map
  strip, area names). Decorations live in 20 × 20 chunks (`chunkOf`).

**Only checked maps are used.** `src/game/world/seeds.ts` (`MAP_SEEDS`,
made by `npx tsx scripts/check-world.ts --pick 150`) lists seeds whose map
passed the world check (every chest reachable, no place you can get into
but not out of). `mapSeedFor(n)` turns any number into one of them: the
game page picks a random one per game (and a new one after ← Menu); in a
race every player uses `mapSeedFor(room seed)`, built as soon as they join
the room (`onSeed` from the lobby rebuilds the game under it), so all
racers share the map. **After changing anything in `src/game/world`, run
the pick again** (about 10 minutes) and commit the new `seeds.ts`.

## Oni, whole-world view, How to Play, magic
- **Oni placement** uses `Math.random` (new every game): min(5, 2 + round)
  guards by chests (first one on a right-word chest that has room), plus
  2–3 roamers (`chest: -1`) on any standing spot ≥ 900 px from spawn, away
  from chests, home and other oni, patrolling ±140 px.
- **🥷 Jutsu** (`jutsu()` in world-scene, `JUTSU` = 8 tiles, 8 s): finds
  the farthest clear spot (no solid non-one-way tile over the hero's body,
  no lava, inside the world, before a shut Kanji door). Input:
  `controls.jutsuTaps` (C key, HUD `jutsuBtn`).
- **Jutsu looks** (`src/game/jutsu-fx.ts`, list in `jutsu-styles.ts`):
  `dash` (default), `smoke`, `log`, `leaves`, `shadow`, picked in ⚙️
  Settings (`settings.jutsu`, localStorage). `playJutsu` moves the body at
  once, hides the hero, plays stand-in pictures with tweens, then shows the
  hero again (0.25–0.8 s; `jutsuBusy` locks moving meanwhile; a 1.5 s
  safety timer always brings the hero back).
- **Top-left page button** (`game-world.tsx`): world-scene `begin()` calls
  `opts.onPlay`, so during a game the button reads "← Menu" and the box
  asks "Back to the menu?"; yes rebuilds the Phaser game (the `run`
  counter in the effect) so it opens on the start menu. On the start menu
  it is "← Home" with the "Quit the game?" box (→ /dashboard).
- **Energy Gates** (replaced the Home Door): standing in an *open* gate,
  world-scene sets `atDoor` and emits `doorNear`; the HUD shows `doorBtn`
  ("⛩️ Tap here to answer", E/Enter) and `openDoor()` opens the fill-in box.
  It never opens by itself. A guarded gate emits `gateSealed` instead.
- **Oni** (solo only, never in a race): `placeOnis` in world-scene puts
  min(6, 2 + round) oni next to chests (always one on a right-word chest),
  on ground with 3 free tiles above, not in water/lava. A guarded chest
  will not open (`guarded(id)`); magic orbs fly past the chest to the oni.
  3 orb hits (`hitOni`) defeat it for the rest of the round. Touching a
  live chest oni or roamer (`touchOni`) plays `eatHero` (see "😋 The oni
  eats the hero" below): every opened chest closes and the backpack is
  emptied, and the hero is spat out beside the oni (not sent home). On guard they pace
  45 px/s between `minX`/`maxX` (safe ground 55–160 px from the chest,
  same side), stop 1.2–2.6 s at each end (facing the player when close),
  stomp-rock while walking and pant (scale tween + breath puffs near the
  screen) — `updateOnis`; the static body follows via `body.reset`. Picture: 'oni' canvas
  texture in `textures.ts`.
- **🌏 Whole-world view**: `showWorld(intro)` in hud-scene. The world is
  painted once into a 700 × 160 texture ('worldmap', 1 px per tile,
  `paintWorld`) and scaled; the game never draws all tiles. At Start Game
  (not a race) it shows ~1.6 s, then zooms into the hero's screen spot and
  fades; then the quest opens. The 🌏 button / O key opens it any time.
- **How to Play** (start menu): `fillHow` in menu-scene, 4 cards with
  looping demos (timers kept in `demo`, stopped on close). Opens by itself
  once per device (localStorage `gakuzen.game.howSeen`).
- **Magic**: `MAGIC` in world-scene — 450 px/s for 2.6 s (~1,170 px;
  half speed so it can be dodged). In a race a freeze only counts while
  the orb is younger than `freezeMs` (1.3 s, ~585 px), so racers off
  screen cannot be frozen.
- **🎯 Charge shot**: `CHARGE` in world-scene. Hold magic: after `showMs`
  the glow grows in the hero's hand (`drawCharge`, objects made once per
  charge); at `fullMs` (1 s) "MAX!" + chime. Let go when full → big orb
  (`data big`, ×2.2 size, ×0.8 speed, same reach, 2 oni hp, taller hit
  box, freeze window `freezeMs / 0.8`), then `restMs` 1.5 s rest. Let go
  early or tap → normal orb.

## ⛩️ Energy Gates and guard oni

- `world/gates.ts` `placeGates(world)` (no Phaser): 4 spots near columns
  34, 175, 345, 545, on flat open ground (wide first, then narrower), at
  least 26 columns from the start (so the guards never reach the first steps) and 30 from each other, never in or next
  to water or lava. Same world = same places for every racer.
- `gate-art.ts` paints every gate picture once at 2× in the boot scene
  (`makeGateTextures`): the stone arch (shared), per colour the glowing
  runes, dim and lit mist, 2 barrier frames, the crystal with its kanji, the
  energy ball; white ring/puff/halo/mote pieces are tinted. `EnergyGate`
  places the layers and moves them (`power` 0..1: dim + barrier → bright,
  rings from the crystal, motes down the rune groove, rising mist puffs,
  ground mist); it only works while on screen. `miniGate` is the still gate
  in How to Play.
- `world-scene.ts`: `gates: Gate[]` (`spot`, `art`, `rect` doorway,
  `open`, `label`). `placeOnis` adds 2 guards per gate last (`gate` index,
  `max`/`hp` = `GUARD.hp` 4, texture `oni` / `oni-water` / `oni-forest` /
  `oni-thunder`, facing out). `guardShoot`: within `GUARD.range` 460 px, an
  energy ball grows in the hand for 0.55 s, then flies at the hero
  (`GUARD.ballSpeed` 250, lives 3.2 s, pops on rock; magic orbs knock it
  out). A hit while throwing cancels the ball. Both guards beaten →
  `openGate` (1.5 s power-up, flash, `gateOpen`). Touching a guard costs a
  heart (chest oni and roamers still eat you and empty the bag).
- Hero hearts: `heroHp` (`HERO_HEARTS` 2), `hurtHero(fromX)`: knock-back,
  1.5 s blinking safe time, `hearts` event; at 1 heart `lastChance` (HUD:
  see-through red note + soft red edge glow, fades by itself, never takes
  taps); at 0 the nearest guard (within 1,200 px) eats the hero
  (`eatHero(guard, false)`: same eat animation, no penalty, `guardCaught`
  message), bag kept, hearts refill (fallback: `heroDown` + `warpHome()`
  when no guard is near). No hurt
  while a popup is open or during a warp. `startRound` re-guards every gate
  and refills the hearts. Race: no guards, gates open, hearts hidden.
- Chests and roaming oni keep away from the gates (`nearGate`).
- Test: `e2e_gates.mjs` (scratchpad suite).

## ✨ Shiny popups (Art Bible §8)

`src/game/ui-art.ts` paints popup art once on a small canvas at 2× and
caches it by size: `cardTexture(w, h, colour)` (rounded card, soft shadow,
gradient, top glow, faint stars, gold rim; only the last 4 sizes are kept)
and `buttonTexture(w, h, colour)` (glossy rounded button with a darker lip).
`HudScene.open` draws the card behind every popup (the old `bg` rectangle
still holds the size and colour but is hidden). The reading question uses
the glossy buttons (they sink 3 px when tapped, then answer) and pops in
with sparkles like the chest popup.

## 📜 Quest card, 🤸 jump tricks, 🪂 parachute, 🔴 red energy balls

- `HudScene.openQuest()` draws the quest as a three-step mission: three
  step discs (`questStepTexture`) that light up in turn every 0.95 s with
  dotted arrows and a running light, one soft row per sentence
  (`questRowTexture`) with a breathing pill for the blank
  (`questPillTexture`: gold "?" / blue 🎒 in the bag / green filled word),
  "Words found n / 3" (`questBarTexture`) and an orange Start button that
  closes it. Fonts shrink if the card would not fit the screen; long
  meanings move under the sentence. All art is painted once (ui-art.ts);
  only tweens move it, and they are killed when the popup closes. The
  fill screen at a gate is unchanged.
- `src/game/hero-moves.ts`: `pickTrick` (random, never twice in a row) and
  `trickPose` (front / back flip, spin, star, tuck-roll). A trick starts
  110 ms after take-off only on a full jump (jump still held, still rising)
  and runs about 0.5 s on the picture only (`look` turns around its middle,
  then goes back to its feet); landing, water, jutsu, warp or the parachute
  end it. The physics body is untouched.
- Parachute: falling more than `CHUTE.openFallPx` (400 px = 8 tiles) below
  the highest point since leaving the ground, at more than 600 px/s, opens
  it; the body's `maxVelocity.y` eases down to 190 px/s (same on slow and
  fast devices), steering is unchanged, and it folds away on landing, in
  water, jutsu or warp. The canopy is painted once at 2× and sways with
  the hero's speed; the name tag moves above it.
- Energy balls (all gates): `eball-red-0..2` in `gate-art.ts` (red ball, dark
  rim, white-gold lightning; 3 bolt patterns). `eballKey(time)` picks the
  picture, swapped every 70 ms for the thrown ball and the one charging in
  the guard's hand, so the lightning flickers. Normal blend (not additive)
  so it shows on light skies; scale 0.7 with a 11 px hit circle; trail and
  burst use `EBALL_TINT`.
- Test: `e2e_moves.mjs` (scratchpad suite); the balls by `e2e_gates.mjs`.

## 👹 Boss stage (after every solo round)

- When the 3rd word is placed (solo, not the attract demo), the round does
  not end yet: fanfare, `bossComing` banner, then
  `world.boss = new BossFight(world, round, result)` (`src/game/boss.ts`).
  Race rounds have no boss.
- Arena: past the world's right edge (`ARENA` x 36,200, 1,150 wide, floor
  y 4,800). Physics bounds shrink to the arena, the camera stops following
  and is centred each frame (touch screens: zoomed so the arena sits left
  of the Jump/✨/🥷 buttons). Painted ground strip, torii, 2 lanterns and
  2 floating islands (static zones, land from above only). Everything is
  undone in `end()` (bounds, `fitCamera()`, follow, hero back where they
  stood, hearts 2, textures removed).
- Bosses (`boss-art.ts`, painted once at 2×, sheet of 6 poses: idle, blink,
  roar, raise, strike, hurt), one per round 1–10, each with its own attack:
  1 Kanabo King (club-slam shockwave — jump), 2 Thunder Drummer (lightning
  at and beside the hero — move), 3 Scroll Sage (岩石山 rocks fall — run),
  4 Shogun Oni (two low sword slashes — jump), 5 Golden Sun Oni (sun beam
  along the floor — stand on an island), 6 Shadow Ninja Oni (shuriken
  thrown straight at the hero — jump or step aside), 7 Snow Oni (snowballs
  lobbed onto blue rings — step away), 8 Sakura Oni (petal gust along the
  floor — jump; harder: a 2nd gust up high — stay on the ground), 9 Volcano
  Oni (lava blobs that leave burning puddles for 1.8 s — keep off them),
  10 Sea Oni (a tidal wave about 110 px tall rolls across — jump it or
  stand on an island). `bossFor(round)`: round 11+ starts again at boss 1,
  harder (`BOSS_ROUNDS` 10: extra shots/rocks/waves, shorter warnings).
- Fight loop (`BOSS`): boss has 5 hearts; every ~6.6 s it roars out up to 3
  babies (1 heart, face and hop toward the hero), then does its special.
  Touching the boss, a baby or an attack costs a heart. Magic on a baby →
  dizzy baby, the boss clock and physics pause, HUD lock card (boss style,
  5 s timer bar, no ✕) with `bossQuestion()` (a kanji word from this round,
  a look-alike reading as a choice). Right → baby poofs, boss −1 heart.
  Wrong / time up → baby wakes, boss attacks at once. Magic on the boss
  itself does nothing.
- Win (0 boss hearts): babies poof, the boss tips over, a 👑 flies to the
  hero → round screen shows 👑 "Crown star". Lose (hero 0 hearts): the
  boss eats the hero (GULP + belly wobble) → `bossLost` card:
  🔁 Try again (fresh fight) or ➡️ Continue (round still counts, no crown,
  ♔ shown). No database change: the crown is only shown on the round screen.
- HUD: boss bar (name + eased red heart bar) at the bottom, map and world
  view are blocked during the fight (`bossBusy`), the position text hides.
- Test: `e2e_boss.mjs` (desktop and `PHONE=1`) — arena, real run/jump,
  island landing, babies face the hero, a real magic hit → question from
  the round's words, right answer, time-up attack, map blocked, every
  attack of bosses 1–10 hurts a hero standing in it, the island dodges the
  sun beam and the tidal wave, rounds 1–10 each have their own boss and
  round 11 starts again, eaten → Try again → eaten → Continue (no crown), a real win
  (crown, world restored), next round.

## 🏁 Next round: back to the start + big "Round N" card

- Owner report (2026-12-16): after a boss the next round began right where
  the old one ended, often between two gate guards who hit at once.
- Now the round screen's ▶ Next round calls `world.nextRound()` (solo):
  controls lock, a 280 ms dark fade, the hero goes back to `world.spawn`
  (`safe` spot too), then `startRound(n)` places the new chests and oni
  (roamers keep > 900 px from the start, gates are > 1,300 px away) and the
  hero is safe for `ROUND_SAFE_MS` (3.5 s: `hurtUntil`, the hero blinks).
  Fade in, controls back. A race just calls `startRound` (no guards there).
  The fade uses a timer, not the camera's "fade complete" event, so a
  second fade can never leave the hero locked.

## 🔓 No chest locks, magic does not open chests (Dec 22 2026)

- Owner request: "Remove the chest locking kanji system, and disable the
  hit magic to open chest".
- `startRound` no longer locks any chest (`lockSet` is empty), so every
  chest opens with "Tap to open" straight away; the 🔒 reading question is
  gone from chests. The same question card still serves the 🚪 kanji doors
  (race option), the ❄️ freeze and the boss's baby oni.
- The orb ↔ chest overlap is removed: magic flies past chests and only hits
  oni (and the boss's babies). A chest guarded by oni still needs the oni
  beaten first. How to Play text and its magic animation no longer say that
  magic opens chests.
- Old saves: a saved round rebuilds its chests unlocked.
- While `world.roundGo` is true the HUD shows the **Round card**
  (`roundCardTexture` in `ui-art.ts`: warm sunset ribbon card, gold rim,
  glossy top, soft sparkles, painted once per size at 2×) with
  "Round N" big and `game.roundGo` under it; fanfare, pop in, short pulse,
  floats up and fades after ~2.5 s; then the quest card opens. The card
  grows with the text (Japanese / Nepali). It never blocks taps.
- A round restored from a save, the first round and races keep the old
  small "Round N" note.
- Test: `e2e_round_card.mjs` (desktop, `PHONE=1`, `GLANG=ja|ne`) — the hero
  stands next to a gate guard, opens the round screen, ▶ Next round → round
  2, hero at the start, 3.5 s safe time (a hit does nothing), nearest oni
  far away, Round card with the right text, then the quest card;
  `e2e_boss.mjs` checks the same after a real boss win.

## 😋 The oni eats the hero

- `touchOni` → `eatHero(o)` (solo only; gate guards use `hurtHero`). While
  it plays, `warping` and `controls.locked` are on (no touches, chests,
  magic or jutsu; any trick or parachute ends), the body stops with no
  gravity, the hero picture and name are hidden, and the real oni image is
  hidden behind a stand-in sprite `oni-eat` (7 poses painted once at 2×,
  `makeOniEatTextures` in textures.ts, shown at half size, feet at the
  bottom like the oni).
- Timeline `ONI_EAT_MS` (ms): 0 mouth opens (pose 0→1) and a copy of the
  hero spins into the mouth · 380 GULP (pose 2, `gulp` sound, small shake,
  `oniPenalty()` closes chests + empties the bag) · 1000 green face (3) ·
  1350 all green + sway + `sweat-drop`s (4) · 1950 BLEH (5, `bleh` sound),
  the hero copy tumbles out along an arc · 2400 hero lands (6): body reset
  at `spitSpot(o)`, `oniCaught` message, 3 `dizzy-star`s circle the head ·
  2700 controls back · 3200 the real oni comes back.
- `spitSpot`: up to ~140 px from the oni on the side the hero came from,
  only over solid ground with 2 free tiles above, not in water/lava, inside
  the world; otherwise where the hero stood. `oniSafeUntil` = touch + 5.2 s
  and the oni's `stunUntil` = touch + 4.2 s, so the hero can get away.
- Words via `comicWord()` (labels `oniGulp`, `oniBleh`). Test: the oni
  section of `e2e_oni.mjs` records every pose in order and checks the bag,
  chests, landing spot, message, sounds and that a second touch is ignored.

## 🧰 Chests: "Tap to open"

- Chests never open by touching them. `WorldScene.updateNearChest()` finds
  the chest the hero stands at (within 62 px sideways, 80 px up/down; not
  opened, not taken in a race, not in its ⏳ "Leave it" wait, no popup,
  not frozen) and emits `'chestNear'`; a gold `gate-ring` pulses under it.
- `HudScene.updateChestPill()` shows the gold **🧰 Tap to open** button
  (`buttonTexture`, plus "(E)" without touch controls) at the bottom middle
  (higher in a race, above the emoji row). Its taps never count as jump or
  joystick. `updateChestDots()` moves 9 painted dots (`chestDotTexture`)
  along a curve from the button to the chest every frame (moved, never
  redrawn). Tap / E / Enter → `WorldScene.tapChest()` → `openChest()`.
- `HudScene.openPeekCard()` is the chest card at the bottom: word, reading ·
  meaning, "Found in the chest!", Put in bag / Leave it (glossy buttons that
  sink when pressed). With a full bag the old centred popup with the 🗑 list
  is used. Magic orbs still call `openChest()` directly.
- `start.ts`: the name box holds the input pause only once, even if it is
  asked for twice.
- Test: `e2e_chestpill.mjs` (desktop + phone, real taps).

## 🖌️ Painted ground (Art Bible)

The art rules for every Gakuzen game are in `docs/GAKUZEN_ART_BIBLE.md`
(read it before changing any game art).

- The ground is drawn by `src/game/terrain-art.ts` at **2× size** (100 px per
  tile) and shown at 1×, so it is sharp on retina screens.
- The collision tilemap (`tiles` atlas, 50 px) is still created but is
  **invisible**. A separate visual tilemap (`terrain` atlas, scaled 0.5)
  shows the painted tiles, so the art can never change how the ground
  behaves.
- Each ground tile picks a version by which sides touch air: rounded outer
  corners, a grass / snow / moss / sand cap on top, a lit left side, a
  shaded right side and bottom, and a soft outline only on the air sides.
  Two versions of each, picked by position, so the ground doesn't repeat.
- A third layer (`tufts` atlas, depth 0.5, behind chests and heroes) puts
  grass blades and flowers, snow drifts, moss and pebbles on top of the
  ground, and roots, moss drips and icicles under overhangs.
- Background walls (caves, castle) use the same painted tiles, slightly
  darkened.
- Heroes and oni (`textures.ts`) use `tube()` (lit cylinder limbs),
  `sphere()` (heads, hands, bodies), `glint()` (eye shine) and `boot()`;
  a `soft-shadow` image sits under the hero's feet.

## 🎨 Background themes

`src/game/themes.ts` holds 50 themes (times of day, seasons and weather,
Japan, fantasy, colour moods). `themeFor(seed)` picks one from the map seed,
so each game looks different and racers in one room share it. A theme
changes only the background scene: a sky gradient over the area's own sky
colour (`a` = how strongly; theme 0 "Classic sky" = no change), sun or moon,
twinkling stars, tints for mountains / forest / hills / clouds, and its own
weather (`fx`: petals, leaves, ginkgo, snow, blizzard, rain, storm with
lightning, fireflies, lanterns, fireworks, embers, bubbles, aurora, mist,
rainbow, sparkle, wisps, sand). A theme with weather turns off the area's
weather. Underground the theme fades away. The HUD says "Today: <theme>"
at the start (names in i18n `game.theme.<key>`). Test: `e2e_themes.mjs`
(SHOTS=dir saves a picture of every theme).

## Treasure Race (multiplayer)
- Database (0048): `game_rooms`, `game_room_players`, `game_room_chests`,
  closed to direct reads; functions `game_create_room`, `game_join_room`,
  `game_room_state`, `game_start_room`, `game_take_chest`,
  `game_drop_chest`, `game_finish_race`, `game_leave_room`.
- Chest numbers: right word w (0–2), copy c (one per player) → w*10 + c;
  wrong words 100–111. Every player builds the same layout from the room's
  seed (`startRound` in race mode).
- Live: Supabase Realtime Broadcast channel `game-race:<room id>` (JSON
  protocol 1.0.0, `createGameClient()`): `pos` ~10/s (slot, x, y, frame,
  facing), `emoji`, `sync` (someone took/dropped a chest → read the room
  now), `magic` (slot, x, y, d, b = big: others draw the ball as a
  picture only — hits are decided by the shooter's game + the server). The room is also read every second. Code: `src/game/race.ts`,
  lobby `src/components/game/race-lobby.tsx`.
- If the other heroes never appear on the live site: Supabase → Project
  Settings → Realtime → make sure public channels are allowed.

### Freeze attacks (0049)
- Host switch in the lobby: `game_set_room_freeze` (host, waiting room
  only). `game_room_state` then has `freeze`, and per player `froze`,
  `frozen`, `fz` (time of the last freeze in ms). If 0049 is not run yet,
  `freeze` is missing and the lobby hides the switch.
- A magic orb that touches another hero calls `game_freeze_player`; the
  server checks: freeze on, race playing, neither hero finished, 8 s
  shooter cooldown, target not frozen/shielded (5 s ice + 3 s shield).
  A `sync` broadcast makes everyone read the room; each new `fz` is shown
  once (`seeIce` in world-scene). The frozen hero gets a word question
  (lock modal, ❄️ title); right answer = free early.

### Kanji doors
`WorldData.doors` (col, row, rows). Two doors close the tunnel shortcuts
at forest mesa A and the crystal mesa (board cols 186 and 516; their world column changes with the map). Touching one from
the west asks a word question (wrong = 5 s wait); from the east it opens by
itself, because the tunnels are also the way home. `check-world.ts` treats
doors as shut going forward and open on the way back.

## Tests
`e2e_game.mjs` (scratchpad suite): start menu shows first (HUD off, player
locked), How to Play + Settings panels, Easy is saved, real click on Start
Game; world is 50,000 × 4,000, camera follows, jump + land, stands in 8
zones; round 1 = 3 sentences with ＿＿ and 9 chests; a lantern shot at a
chest from 260 px does nothing (Dec 22 2026: magic no longer opens chests); collect 3 right + 1 wrong, drop the wrong one; Energy Gate
fill screen (1 wrong try, 3 right) → done screen; round 2 has new words;
full bag keeps the 6th chest shut; every sound kind played, background
sound on, 🔇 mutes and is saved; phone joystick, Jump and lantern buttons;
Phaser destroyed when leaving. Also: test password (wrong refused, the
password is not in the page), first Start opens the hero picker, picking
Ninja changes the hero, the name box refuses a staff name and a name with a
space, keys typed in the box don't move the game, saving starts the game and
the name shows above the hero (and again on the phone), 15 chests and none
locked, "Tap to open" opens a chest at once (no reading question), map, lava.
`e2e_heroes.mjs`: the picker shows 20 heroes, a real tap picks Dragon
Warrior (names shown, the old sheet freed, choice saved), the preview
throws the hero's own ball, every hero has 30 poses at 2× plus its own ball
and names, 5 heroes' balls all fly at 450 with radius 10, and on a 2×
screen the canvas is 2× with cameras zoomed, real clicks work and the HUD
lays out in CSS pixels.
`e2e_noscroll.mjs`: on an upright phone a long swipe still reloads an
ordinary page, but on the game the joystick moves the hero and swipes never
reload or scroll; after leaving, pull-to-reload works again.
`e2e_race.mjs`: two players (computer + phone), name asked before the
lobby, bad code refused, host-only Start, same 18 chests on both screens,
3-2-1 lock, live hero with name, 👋 arrives, first taker wins a chest, the
other sees it empty, drop closes it again, one copy per word, places 1st and
2nd from the server, results on both screens, OK → playing alone again.

### World check (no traps)
`npx tsx scripts/check-world.ts` scans every map in `MAP_SEEDS` (or the
seeds you name: `… check-world.ts 7 42`): every spot you can reach must have
a way back, and every chest must be reachable. `--pick N` makes a new
`MAP_SEEDS` list; `MAPPNG=<folder>` also writes a picture of each map
(green = reachable, red = trap). Run it after any map change. It found and we fixed (Dec 2026): the Sakura Cliff cave and
the forest cavern (carving the room erased the lowest steps), the drop east
of forest mesa B (new door into the mesa), the drop out of the mountain
tunnel (new step), the castle gate (steps stood in front of it; towers now
open to the roof), lids on the underground shafts, the temple pillars (now
arches), and the steps to the high sky and treasure-valley islands.
Safety net: a jump at the top of the water is 1.3× (so you can leave a pool),
and the map has **🏠 Stuck? Back to the start** (`warpHome()`: controls
wait 1.2 s, 5 s in a race).
