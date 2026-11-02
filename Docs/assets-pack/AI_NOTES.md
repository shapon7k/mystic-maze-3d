# AI_NOTES.md – read this first in a new session (নতুন session এ আগে এটা পড়ো)

User: Joynul. Speaks Bangla (mixes English). Reply in Bangla, short and direct. Stay strictly inside the uploaded
project/files; do not drag in other projects. Do not re-explain past work; continue from these notes.
(Also read the project's own `AI_CONTEXT.md` and `Docs/audio.md` if the project zip is uploaded.)

## What this pack is
Sound + texture files picked from the Minecraft assets library for the game **Mystic Maze 3D**
(`mystic-maze-3d-main`, story "The Lost Princess", episodes `episodeLP0`–`episodeLP6`, `episodeDay1`, `episode1`).
Source: https://github.com/InventivetalentDev/minecraft-assets, version 26_3 (credit is mandatory, see README.md).
Files are unchanged originals (.ogg). Nothing has been wired into the game code yet.

## Legal (important)
Assets are Mojang/Microsoft property; credit does not grant permission. Never use Minecraft/Mojang logos (all five logo files in the project's
`gui/title/`: minecraft, mojangstudios, realms, edition, minceraft, were deleted on the user's request). Before a public release (Google Play),
suggest replacing the sounds/textures and Minecraft-recognisable characters with CC0 / own files, same keys. Keep the
disclaimer "NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT" in README, credits screen and store listing.

## Layout
- `sounds/ambient|mob|item|misc/*.ogg` -> goes to `src/assets/sounds/<same folder>/`
- `SoundsAdditions.ts.txt` -> generated imports + `SOUNDS` entries (paste into `src/game/Sounds.ts`)
- `sounds_manifest.json` -> key -> file, 124 sounds
- `docs/sounds-*.md` -> where each file belongs in the story; `docs/textures.md`
- `textures/` -> subset of `src/assets/minecraft/` (all already in the project; optional)

## Key naming
Registry key = file name without `.ogg`. Flat prefixes:
- ambient: `thunder1-3`, `rain1-3`, `cave1-6`, `nether_wastes_*`, `soulsand_*`
- mob: `<mob>_<name>` e.g. `zombie_say1`, `irongolem_hit1`, `wither_spawn`
- item: `<group>_<name>` e.g. `axe_strip1`, `bottle_fill1`, `shield_block1`
- misc: `random_*`, `portal_*`, `liquid_*`, `raidhorn_*`, `step_*`, `player_attack_*`, `player_hurt_*`, `piston_*`
No key collides with the 19 existing mp3 keys (`BG1`, `cave_sound1`, `walking-on-grass`, ...).

## How the game plays sound (src/game/AudioManager.ts)
- `playSfx(name, volume)`: one-shot; `playMusic(name, volume, loop)`: crossfading loop, only ONE music track at a time;
  `setFootsteps(active)`: loops `walking-on-grass`. Loading = `fetch` + `decodeAudioData` from `SOUNDS[name]`.
- Story beats: `{ type: 'sfx', name, volume }`, `{ type: 'music', name, volume, loop }`, `{ type: 'anim', ..., sfx }`,
  `fight(id, hits, 'cry-name')` in `story/lostPrincess.ts`.
- Only files imported in `Sounds.ts` are bundled; unknown names are silently ignored (`name in SOUNDS`).

## Decisions already made (ask the user before changing)
- Bow sound: `random_bow` (+ `random_bowhit1-2`); crossbow shots in `item/` are alternatives. Old set used `fire-ball`.
- Stone Golem (Level 3, `kind: 'zombie'` body) -> `irongolem_*`; Demon Malgrath (Level 6) -> `wither_*`.
- Storm over Eldoria (Prologue, `darkClouds`) -> `thunder*`, `rain*` (rain clips are only ~2 s: loop or random-repeat).
- Level 4 Dark Castle (lava moat, soul fire) -> `nether_wastes_ambience`, `soulsand_*`, `liquid_lava*`.
- `step_*` are single steps; the game only has one grass loop, so per-surface steps need new code in `AudioManager`.
- Because `playMusic` allows only one track, long ambience (`nether_wastes_ambience`, `soulsand_ambience`) replaces `BG1` /
  `cave_sound2`. For layered ambience, add a second looping channel to `AudioManager`.

## Not included on purpose (no scene needs them)
underwater, end_flash, crimson/warped/basalt nether biomes; mobs: spider, enderman, blaze, ghast, wolf, horse, bee, water
and End mobs, witch; item: armor, bucket, bonemeal, elytra, totem, spyglass; entity: boat, fish, shulker, painting, item frame;
swim/drown/freeze sounds; textures: entity, gui, item, trims, paintings, fonts. If the story grows (new mobs, a swimming or
End level), pull them from the full library zips (`InventivetalentDev_minecraft-assets_26_3_assets-minecraft_sounds_*.zip`,
`..._textures.zip`) and add them here.

## How to add a sound (checklist)
1. Copy the .ogg to `src/assets/sounds/<folder>/`. 2. `import x from '../assets/sounds/<folder>/<file>.ogg'` in `Sounds.ts`.
3. Add `'<key>': x` to `SOUNDS`. 4. Use `name: '<key>'` in a beat. 5. Update `Docs/audio.md` (table of used sounds).
6. Keep the credit to InventivetalentDev/minecraft-assets (Mojang/Microsoft) in the project README and about screen.

## Textures
Only 14 library blocks are imported by code today (`DarkCastleBuilder.ts`). `leaves`, `roof`, `wool` are still procedural
(`VillageBuilder.TILE_URLS` maps real tiles for grass, dirt, bark, plank, coal, cobble, stone). Grey tiles (grass, leaves)
need tinting with `textures/colormap/grass.png` / `foliage.png`. Animated PNGs (water, lava, soul fire) are vertical
strips: keep their `.mcmeta` and use the frame logic (`makeTile()` in `DarkCastleBuilder.ts`).

## Verified in the sandbox
No game code was changed or run. Files were only selected and copied. Total pack ~3.5 MB.

## Release plan (user decision)
The user keeps developing with the Minecraft assets and will replace them before publishing to Google Play. The full
checklist is in README.md here and in the project README ("Release replacement checklist"). Remind the user of it before a
release build, a public repo or when sharing an APK. Keep keys unchanged when replacing files.
