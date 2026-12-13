# Game World (2D multiplayer Japanese treasure hunt)

Route: `/game` (login required; MENU → 🗺️ Game World). Phaser **3.90.0**
(pinned; Phaser 4 is "latest" on npm and is NOT used).

## Architecture

- `src/app/game/page.tsx` — server page: login check, translated labels,
  player name + colour. Renders `GameWorld`.
- `src/components/game/game-world.tsx` — client component. Loads Phaser
  only in the browser with `import('@/game/start')`, destroys the game when
  the page closes. Full-screen, Home button, "turn your phone sideways".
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
  - `controls.ts` — shared touch input.

## Zones (left → right)
Sakura Village · Rice Farm · Great Forest · River & Waterfall · Snow
Mountains · Rocky Caves (+ long underground passage with 3 caverns) ·
Lantern Harbor · Castle (+ secret tunnel to a hidden room) · Sky Islands ·
Treasure Valley (lake, hidden high ledge).

## Stages
1. Inspect ✅ 2. Phaser 3 ✅ 3. Giant world ✅ 4. Camera ✅ 5. Movement ✅
6. Environments ✅ (first version; more art later)
7. Treasure chests · 8. Backpack + goal · 9. Supabase multiplayer (Presence
for rooms, Broadcast for movement ~10/s, database + checked functions for
chests, scores, rounds) · 10. Japanese questions + scoring · 11. Mini-map ·
12. Full tests + deploy. Stages 7–10 need a database migration (rooms,
players, rounds, treasures, scores) and a "Game World" tick in Roles &
Permissions.

## Tests
`e2e_game.mjs` (scratchpad suite): world is 50,000 × 4,000, camera shows
only part, run + camera follow, jump + land, stands in 8 zones, phone
joystick + Jump button, Phaser destroyed when leaving.
