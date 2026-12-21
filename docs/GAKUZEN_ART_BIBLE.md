# Gakuzen Art Bible

The permanent visual standard for **every** Gakuzen game: the Treasure Hunt
(Game World), Kanji Fishing, and every learning game added later.

**Rule for every Claude Code session:** read this file before creating a new
game or changing any game artwork, and check new art against the checklist
in section 11. Only change this file when the owner approves a new
permanent standard (write the date and the change in the history at the end).

---

## How Gakuzen art is made (read first)

Gakuzen has **no image files to license**. Every picture in the games is drawn
by our own code (HTML canvas paths, gradients and Phaser effects for the
Treasure Hunt; three.js models and materials for Kanji Fishing). This keeps the
art original, small to download, and easy to change.

This is a drawing method, not a lower standard. Code-drawn art must look like
smooth, painted **vector illustration**, never like "boxes and circles".
If the owner later buys a commercially licensed art pack or commissions an
illustrator, those files must meet this same Bible (section 9 covers files).

---

## 1. Gakuzen visual philosophy

- **Identity:** a warm, bright **2.5D fantasy adventure set in a storybook
  Japan**: villages, torii, sakura, bamboo, mountains, castles, oni.
  Friendly and inviting for learners of every age, never scary or gritty.
- **2.5D:** flat side-view gameplay, with depth from layered scenery,
  parallax, soft shadows, atmosphere (haze far away, rich colour close up)
  and light that seems to come from one direction.
- **Target quality:** a modern, polished indie adventure game. Every screen
  should look finished and worth a screenshot.
- **Principles:**
  1. *Readable first.* The player, enemies, chests, doors and words must
     stand out from the background at a glance (contrast and value).
  2. *Soft and organic.* Rounded silhouettes, hand-drawn-feeling curves,
     no hard grid edges on terrain.
  3. *Alive.* Something always moves gently: grass, water, lanterns,
     particles, breathing characters.
  4. *Consistent.* One light direction (top-left), one outline style,
     one palette family per area.
  5. *Learning stays the hero.* Art supports the Japanese words and never
     hides them.

## 2. Graphics quality standard

- **Resolution:** draw every texture at **2× its on-screen size** (or more)
  so it stays sharp on retina phones and iPads. Never scale a small image up.
- **Anti-aliasing:** always on (Phaser `render.antialias: true`;
  `pixelArt` must stay off). Use smooth curves (`arc`, `quadraticCurveTo`,
  `bezierCurveTo`) instead of stair-step rectangles.
- **Texture detail:** surfaces are painted with gradients, soft highlight
  strokes, gentle colour variation and organic shapes (pebbles, cracks,
  roots, moss). No hard 1-3 px squares used as "noise".
- **Lighting and shadows:** light from the upper left. Tops of things are
  lighter and warmer; undersides darker and cooler. Objects that stand on
  the ground get a soft oval contact shadow. Deeper ground gets darker
  (ambient occlusion).
- **Outlines:** a soft, darker shade of the fill colour (not pure black),
  about 2-3 px at 2× size.
- **Optimisation:** textures are drawn **once** when the game starts and
  reused (atlases for tiles). No per-frame canvas drawing.

## 3. Permanent no-pixel-art policy

Not allowed in any Gakuzen game, ever:

- pixel art, 8-bit or 16-bit looks, retro arcade styling
- Minecraft-like square blocks with visible grid edges
- low-resolution sprites, or small images stretched up (blurry)
- "noise" made of square dots
- primitive placeholder shapes shipped as final art
- clip-art, or AI images in mixed styles

The only exception: a short, intentional joke or retro mini-theme the owner
approves by name (for example the "Retro" background theme), and even
then it is drawn smoothly.

## 4. Environment art standard

- **Terrain and platforms:** rounded outer corners; grass, snow or moss
  spilling softly over top edges; small tufts, flowers and pebbles breaking
  the straight lines; the edge of every ground mass reads as one smooth,
  painted shape rather than a row of squares. Underground gets darker the
  deeper it goes.
- **Grass:** layered blades with a light tip and dark base, a few flowers in
  the area's colours, gentle sway where it is a separate sprite.
- **Mountains and cliffs:** layered strata with warm and cool sides, moss on
  top surfaces, cracks drawn as curves.
- **Trees:** full, round canopies made of several overlapping leaf masses,
  each with a light top and a dark bottom; trunks with bark curves.
- **Water:** semi-transparent gradient (light top, deep bottom), a bright
  moving surface line, and sparkles; waterfalls with foam at the bottom.
- **Snow and ice:** soft blue shadows, white highlights, never flat grey.
- **Buildings:** Japanese-inspired (tiled roofs, wooden beams, paper
  windows, lanterns); warm light from windows at night.
- **Backgrounds:** at least three parallax layers (far mountains, mid hills,
  near trees), each farther layer lighter and hazier. Sky is a gradient,
  themed by the background theme of the day (see `docs/GAME_WORLD.md`).

## 5. Character design standard

- **Proportions (heroes, since 2026-12-17):** grown-up, slim and fierce:
  a small head (about one seventh of the height), long legs, narrow waist,
  broad shoulders, a determined frown. No chibi heroes. All heroes share
  the same skeleton and the same invisible physics body, so hitboxes never
  change.
- **Clothing and materials:** simple readable shapes with 2-3 tones each
  (light, base, shadow), soft outline, top-left light, one accent colour
  per hero (the player's colour). Each hero has a clear silhouette (hat,
  hair, cape, wings, tail or helmet) so it can be told apart at a glance.
- **Faces:** narrow eyes with a highlight and angled brows; emotions
  through eyes and eyebrows.
- **Hero magic:** each hero has its own magic ball (painted once at 2×,
  56 px, shown at half size) with its own trail bits and glow colour.
  Only the look changes: speed, distance, size and hit circle are the same
  for every hero.
- **Enemies (oni) and NPCs:** same rounded style and outline as the heroes;
  cute-scary, never gory. Each enemy kind has its own colour and a clear
  silhouette.
- **Gameplay safety:** changing how a character looks must never change its
  size used for collisions (the invisible physics body).

## 6. Animation standard

- **Idle:** gentle breathing (squash a few percent), blinking, look-around.
- **Walk and run:** at least 6-8 frames per cycle, arms opposite legs,
  a small body bob.
- **Jump and fall:** take-off squash, stretched rise, tucked top, landing
  squash with dust.
- **Collecting:** item pops up, sparkles, flies to the HUD.
- **Attacks and magic:** wind-up, bright effect, impact flash, small screen
  shake only for big hits.
- **Environment:** swaying grass and trees, flowing water, flickering
  lanterns, drifting particles.
- **Transitions:** fades and eased tweens (`Sine`, `Back`, `Cubic`), never
  instant cuts, 150-400 ms for interface, longer for scenes.

## 7. Lighting and atmosphere

- One light direction (top-left) everywhere.
- Soft contact shadows under characters, chests and props.
- Depth: far = lighter, bluer, less detail; near = richer, darker,
  more contrast.
- Parallax on every outdoor background.
- Glows (additive blending) for magic, lanterns, portals, lava, treasure.
- Particles that fit the area and theme: petals, leaves, snow, fireflies,
  dust, bubbles. Keep them few and soft.
- Caves and night themes: darker overall with warm light pools.

## 8. Game UI standard

- **Style:** rounded cards with soft shadows, a gentle gradient fill and a
  light top edge; one shared palette (purple primary, gold for rewards,
  red for danger, green for success).
- **Buttons:** large touch targets (at least 44 px), pressed state that
  sinks slightly, icon plus short label.
- **Icons:** one consistent style (emoji or matching drawn icons, not
  both mixed on one screen).
- **Inventory (bag):** clear slots, the word large, kana and meaning smaller.
- **Typography:** rounded, friendly fonts; Japanese words always large and
  readable with a stroke or shadow over busy backgrounds.
- **Mobile controls:** joystick and action buttons semi-transparent,
  thumb-sized, always in the same places.
- All interface text through `src/lib/i18n` (en / ja / ne).

## 9. Asset production standard

- **Code-drawn (default):** all Treasure Hunt drawing lives in
  `src/game/textures.ts` (tiles, heroes, props) and the scene files
  (backgrounds, effects). Each texture is drawn at 2× and shown at 1×.
- **Image files (if ever added):** PNG or WebP with transparency, at least
  2× the on-screen size, sprite sheets or texture atlases, stored under
  `public/game/<game-name>/`, names in `kebab-case` (`chest-open.webp`,
  `oni-red-run.webp`). Keep a written note of where each file came from
  and its licence (must allow commercial use). Never delete original
  files without a backup.
- **Tiles:** one atlas, every tile with a 1 px extruded border so no seams
  show when the camera zooms.
- **Large backgrounds:** at most 2048 px on the long side for mobile.

## 10. Mobile performance standard

- Target: smooth 60 fps on a recent iPhone or iPad, and playable on a
  mid-range Android phone.
- Draw textures once at start-up; reuse them. Never redraw canvases
  every frame.
- Keep each texture at or under 4096 px on any side (older devices).
- Hidden or off-screen effects stop their particle emitters.
- Keep particles modest (tens, not thousands) and use additive glows
  sparingly.
- Test on a phone-sized screen in landscape after every visual change.

## 11. Quality control checklist

Before any visual change ships, check:

1. Does it look professionally illustrated and finished?
2. Is it smooth and sharp on a retina screen (drawn at 2×)?
3. Any pixel-art look, square dot noise or visible tile grid? (must be no)
4. Does it match this Bible: rounded, soft, top-left light, warm palette?
5. Is it consistent with the other art in the same game?
6. Can the player, enemies, chests and words still be read at a glance?
7. Are any placeholder shapes left? (must be none)
8. Does it look good on a phone in landscape and on desktop?
9. Is gameplay unchanged (same collisions, sizes, speeds)? Run the
   game e2e tests.
10. Does it run smoothly (no new per-frame drawing, textures ≤ 4096 px)?

If any answer is wrong, improve it before shipping. Show the owner
before/after pictures for every visual change.

## 12. Future game requirements

- Every new Gakuzen game must follow this Art Bible from its first version.
- Each game may have its own theme (the ocean for Kanji Fishing, the
  adventure world for the Treasure Hunt), but the same professional
  production quality is required.
- No game may quietly downgrade to basic shapes, pixel art or placeholder
  graphics. If a placeholder is needed during development, it must be
  listed as unfinished and replaced before the feature ships.
- When the owner approves a new permanent visual rule, add it here.

---

## History

- 2026-12-15: first version (owner request: premium 2.5D, no pixel art,
  rules for all current and future games).
- 2026-12-15: ⛩️ Energy Gates (4 coloured stone arches with a floating
  crystal, runes, mist, energy barrier) and colour guard oni checked against
  §11: painted once at 2× (`gate-art.ts`), top-left light, soft outlines,
  additive glows, no per-frame drawing, no placeholder shapes.
- 2026-12-16: Quest card (glossy step discs, soft rows, glowing blank
  pills, gold progress bar), jump tricks (eased turns, squash only on the
  picture) and the parachute canopy (soft panels, top-left light, outline)
  checked against §11: painted once at 2×, tweens only, gameplay unchanged.
  Guard energy balls: red sphere with a dark rim and white-gold lightning,
  3 pictures painted once at 2× and swapped (no per-frame drawing).
- 2026-12-16: Chest "Tap to open" button (glossy gold `buttonTexture`),
  gold dotted line (`chestDotTexture`, painted once, only moved), pulsing
  gold ring under the chest and the bottom chest card (`cardTexture`)
  checked against §11.
- 2026-12-16: "Oni eats the hero" poses (`oni-eat`, 7 frames painted once
  at 2× from the oni's own shapes: open jaw, full belly, green face, all
  green, BLEH), dizzy star and sweat drop, checked against §11 (no
  per-frame drawing; colours change face-first so they never go muddy).
- 2026-12-16: Boss stage Part 1 — bosses 1–5 (`boss-art.ts`: 6-pose sheet
  painted once at 2× with soft shading, rim light and outlines; halo and
  scrolls as separate pictures), baby oni (2 poses, facing the hero),
  arena ground strip, floating islands, shockwave, lightning bolt + warning
  ring, 岩石山 rocks, sword slash, sun beam, heart and crown — all painted
  once and only moved/tinted/scaled; boss HUD bar uses `cardTexture`, the
  Try again / Continue buttons use `buttonTexture`. Checked against §11
  (no pixel or blocky art, no per-frame drawing, readable on a phone).
- 2026-12-16: Boss stage Part 2 — bosses 6–10 (Shadow Ninja, Snow, Sakura,
  Volcano, Sea; same 6-pose sheet painted once at 2× from the approved
  mockups) and their effects: shuriken, snowball, petal gust, lava blob +
  puddle, tidal wave (curling crest, foam, light on the face) — painted
  once, only moved/rotated/scaled/faded. Checked against §11 (soft shading,
  outlines, top-left light, readable on a phone, no per-frame drawing).
- 2026-12-17: 20 grown-up heroes (slim, fierce, realistic proportions —
  replaces the chibi style; the 4 old heroes redrawn) in `hero-art.ts`:
  30 poses each painted once at 2× (shown at half size), only the chosen
  hero's sheet is kept in memory. Each hero's own magic ball, trail bits
  and glow (painted once; only moved, tinted, scaled). Hero picker
  portraits (one atlas). Whole game drawn at the screen's real pixel
  density (up to 2×), so text, heroes and the HUD are sharp on retina
  screens ("fixes the pixeling"). Checked against §11: no pixel or blocky
  art, no per-frame drawing except the menu's thin magic circle, textures
  ≤ 4096 px, gameplay unchanged (same body, ball speed 450 and hit circle).
- 2026-12-20: **Gakuzen Sensei**, the Zero Course teacher (style #11
  chosen by the owner: panda, black graduation gown with a gold "GAKU / ZEN"
  stole and logo, mortarboard with tassel, square glasses). Drawn as clean SVG
  (`src/components/zero/gakuzen-sensei.tsx`) in 6 poses — wave, teach,
  cheer, think, bow, sleepy — with soft shading, top-left light, gentle
  breathing, waving, jumping and tilting animations. Checked against §11: no pixel or blocky art, sharp at any
  size, readable on a phone, light enough for a lesson page.
- 2026-12-21: **Round card** ("Round N" at the start of a new round):
  warm sunset ribbon card (golden orange top left to deep red-orange),
  light from the top left, glossy band, soft sparkles with halos, gold rim
  and thin inner line, big white title with a warm outline and soft shadow.
  Painted once per size at 2× (`roundCardTexture`), tweens only. Checked
  against §11: no pixel or blocky art, matches the quest and boss cards,
  readable on a phone in en/ja/ne, gameplay unchanged.
