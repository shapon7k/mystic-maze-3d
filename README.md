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
- **The Lost Princess** (6 levels, `src/story/episodeLP1.ts` to `episodeLP6.ts`): Aron crosses the Forgotten Forest, the Abandoned Village and the Mountain of Shadows, storms the Dark Castle, frees Princess Lily and defeats Dark Lord Malgrath. Everything is scripted (fights are cutscene beats from `src/story/lostPrincess.ts`). Levels 4-6 use the bounded `castle` scene (`CastleBuilder.ts`): courtyard, Princess's Tower and Crystal Chamber. Bosses use `scale` on an actor, NPC weapons use `weapon`. Skeletons hold a Bow and fire arrows with the `shoot` beat.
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

