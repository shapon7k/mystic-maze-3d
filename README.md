# Mystic Maze 3D

**Mystic Maze 3D** is a story-driven, Minecraft-style blocky 3D adventure. Episodes play like an animated film: the camera cuts and glides on its own (auto-cinematic), characters talk and walk, and at key moments you take control of the hero.

> The original procedural labyrinth game is kept on the `feature/maze` branch. Playground and enemy experiments live on `feature/playground` and `feature/enemies`.

---

## Design rules

1. **Not a Minecraft-style world.** No infinite or procedurally streamed terrain; the game stays light.
2. **One episode = one chunk.** Each episode builds a single small, bounded scene (about 84 m square), loaded when it starts and freed when it ends.
3. **No block-breaking system.** Anything that gets "broken", built or collected (a tree, a house, torches) is a scripted prop that a beat shows or hides.
4. **Everything is scripted.** The goal is story mode: cutscenes, dialogue and short player-controlled sections.

---

## Features

- **Story episodes**: data-driven, so a new episode is just a new file. Episode 1, *The Lantern Keeper*, takes place in the village of Lanternvale.
- **The Lost Princess: Prologue** (`src/story/episodeLP0.ts`): a cutscene-only opening in the Kingdom of Eldoria (`KingdomBuilder.ts`, scene `kingdom`): the peaceful kingdom, Dark Lord Malgrath's attack, Princess Lily taken, the King's call and Aron receiving the Diamond Sword. The map is one bounded scene split into four chunks (King's Castle, town, farmland, river and forest) with Malgrath's Dark Castle on a distant mountain. Props: `fires`, `darkClouds`, `portal`.
- **The Lost Princess** (6 levels, `src/story/episodeLP1.ts` to `episodeLP6.ts`): Aron crosses the Forgotten Forest, the Abandoned Village and the Mountain of Shadows, storms the Dark Castle, frees Princess Lily and defeats Dark Lord Malgrath. Everything is scripted (fights are cutscene beats from `src/story/lostPrincess.ts`). Level 4 has its own **Map 4** (`DarkCastleBuilder.ts`, scene `darkcastle`); levels 5-6 use the bounded `castle` scene (`CastleBuilder.ts`): courtyard, Princess's Tower and Crystal Chamber. Bosses use `scale` on an actor, NPC weapons use `weapon`. Skeletons hold a Bow and fire arrows with the `shoot` beat.
- **Level 3 has its own map** (`src/story/MountainBuilder.ts`, scene `mountain`): a real climb. Foothill field, two stairways and ledges up the mountain, a cave tunnel, and the Crystal Cave with crystals, spike traps and the Stone Golem. Scenes can now have height (`Village.heightAt`): actors and the camera follow stairs and ledges. Props: `cave`, `traps`, `crystal1-3`.
- **Level 4 has its own map, Map 4** (`src/story/DarkCastleBuilder.ts`, scene `darkcastle`): Malgrath's Dark Castle at night. Dead-tree approach field with soul-fire torches and banners, a lava moat (animated `lava_still`) crossed by one wooden bridge, the main gate, a courtyard with braziers, statues and three Magic Seals, the Great Keep with a purple arch, and the Princess's Tower with a tall glowing spire. It uses the real Minecraft tiles in `src/assets/minecraft/block` (polished blackstone bricks, deepslate, crying obsidian, dark oak, soul sand, nether bricks). Props: `gate`, `gateOpen`, `seal1-3`, `towerDoor`, `towerWindows`.
- **City Courier** (`src/story/CityBuilder.ts`, scene `city`, `episodeCity.ts`): an **open-world** GTA-style city, 576 m square with a perimeter wall, streamed in 40 m road cells (only the 7 x 7 cells around the player exist, so it stays light) with scripted traffic and pedestrians. The `drive` beat puts the hero in a car (joystick / WASD) and sends him to ordered mission markers, with a rotating minimap (`MiniMap` in `StoryHUD.tsx`). See `Story/city-courier.md`.
- **The Garage** (`src/story/GarageBuilder.ts`, scene `garage`, `episodeGarage.ts`): an indoor showroom with four cars on turntables. The `garage` beat lets the player walk up to a car, repaint it and choose it; the pick is saved and the City `drive` uses it. See `Story/the-garage.md`.
- **Beaten foes fall**: a `defeat` beat (used by `fight()`) topples the foe backwards and leaves it lying on the ground.
- **Cheat Blocks**: during every player-controlled section four command blocks stand beside the route (`src/story/CheatBlocks.ts`). Walk up to one: SPEED (2x run), SKIP (jump to the objective), DAY / NIGHT, WEAPON (next weapon). Touch again to toggle.
- **Auto-cinematic camera**: close-ups, two-shots, follow, crane, orbit and fixed shots, chosen automatically for each beat (or set explicitly per beat).
- **Cutscenes with player-controlled sections**: dialogue, walking, emotes and attacks run as a film; then you steer the hero toward an objective with a free orbit camera.
- **Blocky village scene**: procedural pixel-art textures (no image files), houses, lanterns, trees, campfire, clouds and the Labyrinth gate.
- **Minecraft-style characters**: articulated blocky model with 8 player skins (Neo, Luna, Herobrine, Rex, Finn, Steve, Wandering Trader, Zane) plus enemy skins that only the story uses (Zombie, Skeleton, Ice Skeleton) and 7 weapons (diamond sword, frost sword, katana, bow, master sword, dark blade, ice bow). The **story picks the hero's skin and weapon** (hero actor `skin` / `weapon`, plus `give` beats); Settings only holds sensitivity, volumes and graphics. Story documents live in `Story/`.
- **Skip, tap-to-advance dialogue**, letterbox bars during cutscenes, objective banner and toast messages.
- **100% procedural Web Audio** and **fully offline**: no external APIs, keys or backend.

---

## 3D item models

`src/game/ItemModels.ts` builds a 3D model of every item image (`key`, `carrot`, `diamond`, `ender_pearl`, `elytra`, `diamond_sword`: each pixel becomes a small block, like a dropped item in Minecraft) and of the two block textures (`cobblestone`, `stone_bricks` as cubes). They are not placed in any scene yet:

```ts
const key = createItemModel('key', { size: 0.6 }); // centred, upright, facing +Z
scene.add(key);
disposeItemModel(key); // when the scene is torn down
```

The pixel data in `src/game/itemPixels.ts` is generated: after adding or changing an icon in `src/assets/items`, add its name to `tools/bake-item-models.py` and run `python3 tools/bake-item-models.py`.

## Writing a new episode

1. Copy `src/story/episode1.ts` to e.g. `src/story/episode2.ts` and edit it.
2. Add it to the list in `src/story/episodes.ts`. It appears in the Story menu automatically.

An episode lists its **actors** (id, name, skin, start position) and its **beats**, played in order:

| Beat | What it does |
| --- | --- |
| `title` | Title card |
| `cam` | Set a camera shot |
| `say` | Dialogue line (optional shot; otherwise a close-up on the speaker) |
| `walk` | Move an actor (`wait: false` lets the story continue while they walk) |
| `face` | Turn an actor toward another actor or a point |
| `anim` | `wave`, `cheer`, `dance`, `attack`, `defend` |
| `wait` | Pause |
| `control` | The player walks the hero to a target area |
| `give` | Give the hero a weapon and show a toast |
| `shoot` | An arrow arcs from an archer to an actor or ground point, sticks in for a moment, and a hit actor flinches (`miss: true` lands it in the ground beside the target) |
| `fly` | An actor opens Elytra wings, glides in an arc (`height`, `speed`) and lands at the target |
| `pearl` | An actor throws an Ender Pearl in an arc and teleports to the landing point |
| `defeat` | The actor topples over and stays lying on the ground (`fight()` ends with it) |
| `end` | End card |

Shots: `close`, `medium`, `two`, `wide`, `follow`, `fixed`, `crane`, `orbit` (see `src/story/types.ts`). Village layout: dirt path along `x = 0` from `z = +34` to the gate at `z = -34`, campfire at the centre.

---

## Controls

### Mobile Touchscreen
- **Advance dialogue**: tap the screen. **Skip** jumps to the next part you control.
- **Move** (in control sections): virtual joystick, bottom-left.
- **Look**: drag the right half of the screen.

### Desktop
- **Move**: `W` `A` `S` `D` or arrow keys
- **Look**: click and drag
- **Advance dialogue**: `Space` or `Enter`

---

## Platform & Technical Notice

> The game is a **browser-based 3D web app** built with **Three.js**, **React**, **TypeScript** and **Vite**, wrapped for Android with **Capacitor**.
> It is optimized for mobile touchscreens (responsive viewport, touch gestures, software-WebGL fallback).

---

## Getting Started

### Prerequisites
- Node.js (v18+ recommended)
- npm or yarn

### Installation
```bash
npm install
```

### Development Server
```bash
npm run dev
```
Open your browser at `http://localhost:3000`.

### Production Build
```bash
npm run build
```

### Type Checking / Linting
```bash
npm run lint
```

### Automated Tests
```bash
npm test
```

---

## Android Build (Capacitor)

The repository includes a configured native Android project located in `./android` powered by **Capacitor**:
- **Application ID**: `com.mysticmaze3d.game`
- **Application Name**: `Mystic Maze 3D`
- **Orientation**: Locked to `sensorLandscape`
- **Display**: Immersive fullscreen with hidden status bar and system navigation bars
- **Screen Wake**: Screen kept awake during story playback via native `FLAG_KEEP_SCREEN_ON` and Screen Wake Lock API
- **Permissions**: **Zero permissions** (`AndroidManifest.xml` contains no internet, camera, audio, location, or contacts permissions). All 3D assets, procedural audio and story logic load 100% locally from device storage with zero network access.

### Building the APK with GitHub Actions (no local setup)

The workflow `.github/workflows/build-apk.yml` runs **only when started manually**: GitHub → **Actions → Build Android Debug APK → Run workflow**. When it finishes, download the debug APK from the run's **Artifacts**.

### Building the Debug APK on Your Computer

To compile the Android APK, you need a computer with **Java JDK (17+)** and **Android Studio** (with the Android SDK):

1. **Clone or download the project repository** to your local machine.
2. **Install dependencies and compile web assets**:
   ```bash
   npm install
   npm run build
   npx cap sync android
   ```
   *What this does*: Compiles the TypeScript/Vite web application into `dist/` and syncs the static assets into `android/app/src/main/assets/public`.

3. **Option A: Build via Command Line (Gradle)**:
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   *(On Windows use `gradlew.bat assembleDebug`)*  
   *What this does*: Executes Gradle, builds the native Android wrapper and WebView, and outputs the debug APK file to `android/app/build/outputs/apk/debug/app-debug.apk`.

4. **Option B: Build & Run via Android Studio**:
   ```bash
   npx cap open android
   ```
   *What this does*: Launches Android Studio with the `./android` project. From there:
   - Click **Run** (`Shift + F10`) to deploy and test directly on a connected Android phone or emulator.
   - Or go to **Build > Build Bundle(s) / APK(s) > Build APK(s)** to generate the APK.

---

## Credits and legal

Some sounds and textures come from the open **minecraft-assets** library:

- Source: https://github.com/InventivetalentDev/minecraft-assets (`https://github.com/InventivetalentDev/minecraft-assets.git`), version **26_3**
- Sounds: `src/assets/sounds/`. Textures: `src/assets/minecraft/`.

The original Minecraft sounds and textures belong to **Mojang Studios / Microsoft**. "Minecraft" is a trademark of Mojang AB.

**NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**

Mystic Maze 3D is an independent story game with its own story, characters and code. It does not modify, rebrand or redistribute Minecraft.

Before publishing (for example on Google Play):

- Read the Minecraft Usage Guidelines (https://www.minecraft.net/usage-guidelines). Sharing a game that contains Mojang assets counts as commercial use there, and the guidelines do not clearly cover putting those assets into a separate game. Credit alone does not grant permission.
- Replace the Mojang sounds, textures and Minecraft-recognisable characters (Steve, Herobrine, Creeper, Zombie, Skeleton) with your own or CC0 / free-licence files.
- Keep the disclaimer above in the app's credits screen, the store description and the website.
- Do not use Minecraft or Mojang logos anywhere. All five logo files in `src/assets/minecraft/gui/title/` (`minecraft.png`, `mojangstudios.png`, `realms.png`, `edition.png`, `minceraft.png`) were deleted; only the panorama backgrounds remain there.
- Do not publish the Minecraft files as a separate download (redistribution is not allowed).

### Release replacement checklist

Development uses Minecraft assets. Replace everything below with your own or CC0 / free-licence files **before** any public release
(Google Play, a public repository, or sending the APK to other people). Keep the file names and sound keys so no code changes are needed.
Tick each box when done and record the licence/source of every replacement in this README.

- [ ] **Sounds, Minecraft library** (`src/assets/sounds/ambient|mob|item|misc/`, once copied in): replace the `.ogg` files, same names. Do the mob voices first (zombie, skeleton, creeper, villager, iron golem, wither), they are the most recognisable.
- [ ] **Sounds, current bundle** (`src/assets/sounds/*.mp3` and `library/`): check where each file came from and its licence; replace what you cannot prove is free to use.
- [ ] **Textures** (`src/assets/minecraft/`, 2,541 PNG): replace the 14 blocks that code imports (`DarkCastleBuilder.ts`), then delete the whole folder. Nothing else should reference it.
- [ ] **Block tiles** (`src/assets/blocks/` and `blocks/extra/`, e.g. `command_block.png`, `enchanting_table.png`, `crafting_*.png`): replace or delete.
- [ ] **Skins** (`src/assets/skins/`: `steve`, `herobrine`, `wandering_trader`, and any other Minecraft skin) and **mobs** (`src/assets/mobs/`: zombie, skeleton, ice skeleton, cow, sheep, `library/*`): redraw as your own characters.
- [ ] **Items** (`src/assets/items/`: apple, carrot, diamond, ender pearl, elytra, potion, arrow, key, diamond sword): redraw, then run `python3 tools/bake-item-models.py` to regenerate `src/game/itemPixels.ts`.
- [ ] **Weapons** (`src/assets/weapons/`: `master_sword` is from Zelda (Nintendo), also `frost_sword`, `dark_blade`, `katana`, bows): replace with original designs.
- [ ] **Characters and names**: no Steve, Herobrine, Creeper, Enderman-style designs; no "Minecraft" in the app name, store title, icons or screenshots.
- [ ] **Store listing**: add the disclaimer "NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT" only if any Mojang-derived content remains; list the publisher and a contact method; keep the in-app credits screen.
- [ ] **Repository**: keep it private while Minecraft files are inside. Before making it public, remove them from the working tree and from git history (or add them to `.gitignore` early).
- [ ] **Final check**: search the project for `minecraft`, `mojang`, `steve`, `herobrine`, `creeper` and fix what is left; update the credits section and `Docs/audio.md`.
