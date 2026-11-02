# Mystic Maze 3D – Minecraft assets pack (sounds + textures)

Selected sound effects and textures for the **Mystic Maze 3D** game (React + Three.js + Vite + Capacitor Android).
Only the files the game's story and scenes need were picked from the full library; nothing was edited or re-encoded.

## Credits / source (required)

All files in this pack come from the **minecraft-assets** library by InventivetalentDev:

- Repository: https://github.com/InventivetalentDev/minecraft-assets (`https://github.com/InventivetalentDev/minecraft-assets.git`)
- Version used: **26_3** (`assets/minecraft/sounds/...` and `assets/minecraft/textures`)

The original Minecraft sounds and textures belong to **Mojang Studios / Microsoft**. "Minecraft" is a trademark of
Mojang AB. This game is not affiliated with, endorsed by or approved by Mojang or Microsoft.
Keep this credit in the project README, in the app's credits / about screen and in the store listing.

> Note: giving credit does not by itself grant a licence. The assets are Mojang/Microsoft property and the library is a
> mirror of them. Before publishing the game (for example on Google Play) check Mojang's current
> asset-usage rules (https://www.minecraft.net/usage-guidelines) and replace the files if they do not allow your use.

**NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**

Do not redistribute these files as a standalone download and do not use Minecraft / Mojang logos. Before publishing a game that
contains them, replace them with your own or CC0 / free-licence files (keep the same sound keys so no code changes are needed).

## Contents

| Path | What | Files |
| --- | --- | --- |
| `sounds/ambient/` | Storm (thunder, rain), caves, Nether / soul-sand atmosphere | 18 |
| `sounds/mob/` | Zombie, skeleton, stray, creeper, sheep, cow, pig, villager, iron golem, wither | 42 |
| `sounds/item/` | Axe, bottle, book, shield, crossbow | 16 |
| `sounds/misc/` | Bow, explosions, portal, raid horn, lava / water, steps, player hits, piston, pick-ups | 48 |
| `textures/` | Block, colormap and particle PNGs with `.mcmeta` (same layout as `src/assets/minecraft/`) | 109 |
| `docs/` | One table per folder: which file is used where in the story | 5 |
| `SoundsAdditions.ts.txt` | Ready-to-paste imports and `SOUNDS` entries for `src/game/Sounds.ts` | |
| `sounds_manifest.json` | Machine-readable list: sound key -> file | 124 sounds |
| `AI_NOTES.md` | Notes for an AI assistant continuing this work | |

## How to install

1. Copy `sounds/ambient`, `sounds/mob`, `sounds/item`, `sounds/misc` into `src/assets/sounds/`.
2. Paste the lines you need from `SoundsAdditions.ts.txt` into `src/game/Sounds.ts`.
3. Use the key (file name without `.ogg`) in a story beat, e.g. `{ type: 'sfx', name: 'random_bow' }`.
4. Merge `textures/` into `src/assets/minecraft/`. Every texture here is already in the project, so this is optional.

Sounds are `.ogg`. They play in Chrome and the Android WebView; Safari / iOS older than 17 may not decode them.

## Release replacement checklist
Development uses these Minecraft files. Before a public release (Google Play, public repo, APK sent to others) replace each
group with your own or CC0 / free-licence files. Keep file names / sound keys so no code changes are needed.

- [ ] `sounds/mob/` (do first: zombie, skeleton, creeper, villager, iron golem, wither voices)
- [ ] `sounds/misc/`, `sounds/item/`, `sounds/ambient/`
- [ ] `textures/` (and `src/assets/minecraft/` in the project)
- [ ] Skins / mobs / items / weapons / block tiles in the project's `src/assets/` (see the project README, same checklist)
- [ ] Keep the repository private while Minecraft files are inside
- [ ] Credits screen + store listing (publisher, contact, disclaimer if Mojang content remains)
