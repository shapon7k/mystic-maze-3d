# AI_CONTEXT.md — নতুন session এ আগে এটা পড়ো

এই ফাইলটা আছে যাতে নতুন AI session এ প্রজেক্ট আর আগের কাজ প্রথম থেকে বোঝাতে না হয়।
(Project zip আবার upload করলেই এই ফাইল পাওয়া যাবে।)

## 🎯 Game plan (ব্যবহারকারীর সিদ্ধান্ত, ডিসেম্বর ২০২৬)
- **Story mode এর সব idea বাতিল।** নতুন story, chapter, কাহিনি-ভিত্তিক cut-scene লিখবে না। বাতিল: `Docs/city-story-bible.md` (City Signals), `Docs/dead-drop-act1.md` + `Story/` (Dead Drop), মেনুর "Story: Dead Drop" button (কোড এখনও আছে, সিদ্ধান্ত বাকি: মুছবে নাকি চারটা job কে সাধারণ mission রাখবে, `Docs/game-plan.md` এর ধারা ৬)।
- **গেম = Free Roam + Mission, GTA style।** শুরু থেকেই খোলা শহর; mission হলো map এর marker থেকে শুরু হওয়া ছোট optional job (cash পুরস্কার, fail হলে আবার খেলা যায়), শেষে সবসময় free roam এ ফিরে আসা।
- সবিস্তার পরিকল্পনা, নিয়ম আর কোনটা হয়েছে / হবে: **`Docs/game-plan.md`**। নতুন কাজ free roam বা mission এর অংশ হতে হবে।
- "GTA style" মানে খেলার স্বাধীনতা আর কাঠামো (খোলা শহর, wanted star, mission), content নয়: family-friendly, gore নেই।

## ⚠️ City map এর Asset নিয়ম (ব্যবহারকারীর নির্দেশ)
- **শুধু City map এ Minecraft official asset (Mojang/Microsoft এর texture, sound, mob, item, logo) ব্যবহার করা হবে না।** City map এর সব ছবি/texture/icon হবে নিজের বানানো বা CC0/লাইসেন্স-সম্মত **Image ও PNG**।
- City map এর কোড (`CityBuilder.ts`, `SchoolBuilder.ts`, `episodeCityFree.ts`, `CarModels.ts` ইত্যাদি) `src/assets/minecraft/` থেকে কিছু import করবে না।
- **অন্য map গুলোর (Minecraft story mode: Map 1–6, Minecraft Basics, Open world `realm` ইত্যাদি) নিয়ম বদলায়নি।** সেগুলোতে আগের মতোই Minecraft asset চলবে, শুধু নিচের Legal অংশ মানতে হবে।
- City map এর PNG নিয়ম: transparent দরকার হলে alpha সহ PNG; texture tile হলে ছোট ও বর্গকার (যেমন 16/32/64 px), pixel look চাইলে nearest filter; ফাইলের নাম `snake_case`।
- City map এর প্রতিটা নতুন asset এর source ও license মনে রাখো (নিজের বানানো / CC0 / কোথা থেকে নেওয়া), credit দরকার হলে README তে লেখো।
- City map এ Minecraft এর চেনা নাম/ডিজাইন (Steve, Creeper ইত্যাদি) আর Minecraft/Mojang logo আনবে না।
- README অনুযায়ী `main` এখন **City open-world**; আগের Minecraft-style story mode আছে `minecraft-story` branch এ। নিচের Map 1–6 ইত্যাদি অংশ সেই story mode এর ইতিহাস। কাজ শুরুর আগে `README.md` আর বর্তমান `src/` দেখে নিও।

## প্রজেক্ট
- নাম: **Mystic Maze 3D** (zip: `mystic-maze-3d-main-map3.zip`)
- Minecraft-style blocky 3D story game: React + Three.js + Vite, Capacitor দিয়ে Android।
- Episode data-driven (`src/story/*.ts`), scene builder: `VillageBuilder`, `WildBuilder`, `CastleBuilder`, `KingdomBuilder`, `MountainBuilder`।
- বিস্তারিত: `README.md`, `Story/`, `Docs/audio.md`।

## আগের কাজ (সংক্ষেপে)
1. Texture library zip: **InventivetalentDev/minecraft-assets, version 26_3**, `assets/minecraft/textures`
   - মোট ৩,৯৬৪ PNG, ২১৮ `.mcmeta`, ১৮৯ `.json` (সব json শুধু `_list.json` ইনডেক্স)।
2. ব্যবহারকারী প্রথমে শুধু PNG গুলো আলাদা zip এ চেয়েছিল → `png_only.zip` (৩,৯৬৪ PNG, folder structure সহ)।
3. তারপর চেয়েছিল: প্রজেক্টে কত PNG / `.mcmeta` / `.json` লাগতে পারে (আনুমানিক), আর original zip থেকে সেগুলো প্রজেক্ট zip এ যোগ করে নতুন zip।

## .mcmeta আর .json কী কাজে লাগে
- `ছবি.png.mcmeta`: অ্যানিমেশন (frametime, frames: পানি, লাভা, আগুন, পোর্টাল, লণ্ঠন) আর GUI স্কেলিং (nine-slice)। অ্যানিমেটেড PNG এর সাথে এটা না রাখলে ছবি লম্বা স্ট্রিপ হয়ে দেখাবে।
- `_list.json`: লাইব্রেরির নিজের ফোল্ডার-ইনডেক্স, গেমে লাগে না। তাই library থেকে কোনো `_list.json` আনা হয়নি।

## যা যোগ করা হয়েছে → `src/assets/minecraft/`
লাইব্রেরির ফোল্ডার-কাঠামো হুবহু রাখা হয়েছে (`block/`, `item/`, `entity/`, `gui/`, `particle/`, `environment/`, `colormap/`)।

| ফোল্ডার | PNG |
| --- | --- |
| block | 769 |
| entity (mob) | 717 |
| item | 464 |
| gui | 388 |
| particle | 191 |
| environment | 14 |
| colormap | 3 |
| **মোট** | **2,546 PNG + 143 `.mcmeta`** |

- `src/assets/minecraft/textures_manifest.json` = যোগ করা সব ফাইলের তালিকা (এই প্রজেক্টের জন্য তৈরি ১টি json)।
- বাদ গেছে ১,৪১৮ PNG (মেনু/অপ্রাসঙ্গিক mob/নেদার-এন্ডের কিছু ব্লক ইত্যাদি)। দরকার হলে original library zip থেকে আবার নেওয়া যাবে।
- আনুমানিক হিসাব: গল্পের জন্য বাস্তবে ৩০০–৫০০ PNG যথেষ্ট; বাকিগুলো ভবিষ্যৎ episode এর জন্য রিজার্ভ।
- আগের `src/assets/` ফাইল (blocks, items, skins, mobs, weapons, sounds) বদলানো হয়নি।
- (City map এ এই ফোল্ডার ব্যবহার হবে না, উপরের নিয়ম দেখো।)

## Map 4 (Level 4 / episode `lp4`) — তৈরি হয়েছে
- নতুন ফাইল: `src/story/DarkCastleBuilder.ts` (scene নাম `darkcastle`), `SceneKind` এ যোগ, `StoryDirector.ts` এ wired, `episodeLP4.ts` এখন `scene: 'darkcastle'`।
- Level 5-6 এখনও পুরনো `castle` scene (`CastleBuilder.ts`) ব্যবহার করে, সেটা বদলানো হয়নি।
- কী আছে: মৃত গাছের approach field, লাভা পরিখা (animated `lava_still`) আর একটাই কাঠের Bridge, main gate, courtyard (braziers, statues, ৩টি Magic Seal), Great Keep (বেগুনি arch), উঁচু Princess's Tower।
- টেক্সচার: `src/assets/minecraft/block` এর আসল PNG (polished_blackstone_bricks, deepslate, crying_obsidian, dark_oak, soul_sand, nether_bricks, lava_still, soul_fire_0)।
- নতুন গুরুত্বপূর্ণ নিয়ম: lava/soul-fire এর `.png` লম্বা animation strip; `makeTile()` (DarkCastleBuilder.ts) frame ধরে ধরে দেখায়।
- নতুন coordinate: শুরু (0,41) → Bridge (0,32.2) → gate (0,28.4) → seals (-14,10) (14,10) (0,-8) → Tower door target (22,-8.6)।
- Props: gate, gateOpen, seal1-3, towerDoor, towerWindows (নাম পুরনো castle এর মতোই)।
- Tests: `tests/story.test.ts` এ "Map 4: the Dark Castle" অংশ যোগ হয়েছে। এই sandbox এ `node_modules` নেই, তাই vitest চালানো যায়নি; এর বদলে `three` stub দিয়ে একই যাচাই (collider, reachability, closed gate leak) চালানো হয়েছে, সব OK। নিজের মেশিনে `bun install && bun run test` চালিয়ে নিশ্চিত করো।

## জানা দরকার
- নতুন ফাইলগুলো এখনও **কোডে import করা হয়নি**। ব্যবহার করতে `VillageBuilder.ts` এর `TILE_URLS` এর মতো করে import যোগ করতে হবে।
- প্রজেক্ট এখন কিছু block এ procedural pixel (paintTile) ব্যবহার করে; `grass, dirt, bark, plank, coal, cobble, stone` এর আসল PNG আছে। `leaves, roof, wool` এখনও procedural।
- `oak_leaves`, `grass_block_top` ইত্যাদি লাইব্রেরিতে ধূসর (গ্রেস্কেল); রঙ দিতে হয় (`colormap/` ফোল্ডার সেই কাজে রাখা)।
- Item 3D মডেলের pixel data generated: নতুন icon যোগ করলে `tools/bake-item-models.py` এ নাম যোগ করে `python3 tools/bake-item-models.py` চালাতে হয়।
- Sound library: `src/assets/sounds/library/` (bundle হয় না, ব্যবহার করতে `src/assets/sounds/` এ সরিয়ে `Sounds.ts` এ import)।

## নতুন session এ কী করবে
- ব্যবহারকারী বাংলায় কথা বলে; বাংলায় উত্তর দাও, ছোট ও সরাসরি।
- ব্যবহারকারী চায় না আগের কাজ আবার প্রথম থেকে ব্যাখ্যা করতে হোক। এই ফাইল পড়ে সেখান থেকে এগোও।

## Termux (ব্যবহারকারীর ফোন)
- প্রজেক্ট ফোল্ডার: `~/storage/shared/apps/mystic-maze-3d`
- Command দিলে এই ফোল্ডারে `cd` সহ **একটাই copy-paste command** দাও, যেন এক command এ কাজ হয়ে যায়। ফাইল বদলাতে বললে file location উল্লেখ করো।
- কোনো branch কে `main` এ দিতে (ব্যবহারকারী চাইলে; `<branch>` বদলে নাও):

```bash
cd ~/storage/shared/apps/mystic-maze-3d && git fetch origin && git push origin origin/<branch>:main
```

- Push `rejected` হলে `--force` দেবে না; সর্বশেষ `main` থেকে branch আবার মিলিয়ে নাও।

### Push এ সমস্যা হলে (ব্যবহারকারীর নির্দেশ)
- Termux local folder: `cd ~/storage/shared/apps/mystic-maze-3d`। Push বা file modified নিয়ে কোনো সমস্যা হলে (push fail, rejected, ফাইল বদলাতে না পারা, হাতে push লাগবে) আমাকে দুটো জিনিস দাও:
  1. **বদলানো ফাইলগুলোর zip** (পুরো ফাইল, repo এর একই path এ)।
  2. **পুরো Termux command**, যা এক বারে কাজ করে: `cd` সহ zip এর জায়গা থেকে unzip করে ফাইল ওভাররাইট, `git add`, `git commit`, `git push`। Branch এর নাম আর commit message লিখে দাও।
- Command এর নমুনা (zip ফোনের `Download` এ থাকলে; ফাইলের নাম আর branch বদলে নাও):

```bash
cd ~/storage/shared/apps/mystic-maze-3d && git fetch origin && git checkout -B <branch> origin/main && unzip -o ~/storage/shared/Download/<name>.zip -d . && git add -A && git commit -m "<message>" && git push -u origin <branch>
```

- Zip এর সাথে patch ফরম্যাটও রাখো: যে ফাইলে যে লাইনে কী বদলেছে (file location, line number, old code, new code) একটা `.md` ফাইলে।

## ভুল থেকে শেখা: কাজের নিয়ম (সত্যিকারের ভুল থেকে, ডিসেম্বর ২০২৬)
1. **লেখার আগে সর্বশেষ `main` পড়ো।** একটা session পুরনো অবস্থা পড়ে `main` এর আগের commit থেকে branch খুলেছিল, আর `SchoolBuilder.ts`, `tests/school.test.ts`, `Docs/city-school-map.md` (যেগুলো `main` এ আগে থেকেই নতুন ও বড় ছিল) নিজের পুরনো ধাঁচের কোড দিয়ে overwrite করেছিল। নিয়ম: কাজ শুরুর আগে `list_commits` দেখো, যে ফাইল বদলাবে সেটা `ref: refs/heads/main` দিয়ে পড়ো, আগে থেকে থাকা ফাইলের ওপর না পড়ে লিখে নতুন করে লিখো না (পড়ে তারপর বদলাও), আর branch সবসময় সর্বশেষ `main` থেকে। Zip upload করা হলে সেটাই সর্বশেষ অবস্থা ধরো এবং repo এর সাথে মিলিয়ে নাও।
2. **আচরণ (behaviour) বদলালে test একই commit এ বদলাও।** CI ভেঙেছিল কারণ helicopter এখন **UP / LAND button** দিয়ে ওঠে-নামে (উচ্চতা joystick এর সাথে বাঁধা নেই), কিন্তু `tests/missions.test.ts` পুরনো নিয়মে (joystick সামনে ঠেলে ওঠা) ছিল। CI log দিলে আগে কোড পড়ে বোঝো test পুরনো না কোডে regression, তারপর ঠিক করো।
3. **GitHub Actions workflow বদলালে context নিয়ম দেখো।** job-level `env` এ `runner` context চলে না (পুরো workflow invalid হয়েছিল: `Unrecognized named-value: 'runner'`)। `runner.*` শুধু step এ; job-level এ শুধু `github`, `secrets`, `vars`, `needs`, `strategy`, `matrix`, `inputs`। Workflow push করার পর Actions এ run দেখে নিশ্চিত হও, আর "ঠিক আছে" বলার আগে সেটা সত্যিই চলেছে কিনা দেখো।
4. **যা চালাতে পারোনি তা পরিষ্কার বলো।** Sandbox এ npm/network নেই, তাই vitest আর Actions চালানো যায় না। Push এর সময় বলো "চালাইনি"; `three` stub দিয়ে যা যাচাই করেছ সেটা আলাদা করে লেখো। চালাতে না পারা কাজকে "পাশ করেছে" বোলো না।
5. **`main` এ সরাসরি push শুধু ব্যবহারকারী স্পষ্ট বললে** (যেমন CI fix / workflow)। না হলে আলাদা branch + PR। মনে রাখো: `main` এ প্রতিটা push (`.md` আর `Docs/` বাদে) APK build চালু করে।
6. **APK signing (Release):** workflow `.github/workflows/build-apk.yml` signed release APK বানায় (GitHub Release এ prerelease `apk-<run number>`)। ৪টা repository secret লাগে: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`mystickey`), `ANDROID_KEY_PASSWORD`। `android/app/build.gradle` এগুলো environment variable থেকে পড়ে, `versionCode` = run number। `.jks` বা base64 লেখা repo তে commit করবে না, password কোথাও লিখবে না।

## Legal / credits (নতুন)
- Minecraft sound/texture এর source: https://github.com/InventivetalentDev/minecraft-assets (version 26_3), মালিক Mojang/Microsoft। README তে "Credits and legal" অংশ আছে, credit সবসময় রাখো।
- Minecraft/Mojang logo ৫টাই মুছে ফেলা হয়েছে (ব্যবহারকারীর নির্দেশে): `gui/title/` এর `minecraft`, `mojangstudios`, `realms`, `edition`, `minceraft`। শুধু panorama background আছে। logo আবার যোগ করো না।
- Publish (Google Play) করার আগে Mojang/Minecraft asset আর Steve/Herobrine/Creeper ইত্যাদি চেনা ডিজাইন নিজের বা CC0 ফাইলে বদলানো নিরাপদ। key নাম একই রাখলে কোড বদলাতে হয় না।
- Release replacement checklist: `README.md` এর "Release replacement checklist" অংশ। Development এ Minecraft asset চলছে, publish এর আগে সব বদলাতে হবে। ব্যবহারকারী চাইলে checklist ধরে একটা একটা করে কাজ করো, আর বদলানো শেষ হলে box টিক দাও।
- City map এ শুরু থেকেই Minecraft official asset নেই (উপরের "City map এর Asset নিয়ম")।

## Map 1: The Forgotten Forest (lp1)
Scene `forest`: `ForestBuilder.ts` + coordinates in `forestLayout.ts` + mission in `episodeLP1.ts`. Picture, locations, props and limits: `Docs/level1-forest-map.md`. Tests: `tests/forest.test.ts`.

## Level 4 (episode number 6) update
Dark Castle: torches (stick + flame, merged mesh) and 5 warm point lights (8 lights total), 3 loot chests (`chest1-3` / `chest1Open-3Open`) used by every pickup in `episodeLP4.ts`; `Episode.noCheats` hides the Cheat Blocks (set on lp4).

## Map 2: The Abandoned Village (lp2)
Scene `abandoned`: `AbandonedVillageBuilder.ts` + `abandonedLayout.ts` + `episodeLP2.ts`. Doc: `Docs/level2-abandoned-village-map.md`. Tests: `tests/abandoned.test.ts`.

## Map 5: Malgrath's Tower (lp5)
Scene `tower`: `TowerBuilder.ts` + `towerLayout.ts` + `episodeLP5.ts`. Doc: `Docs/level5-tower-map.md`. Tests: `tests/tower.test.ts`. Level 6 still uses `CastleBuilder`.

## Moon
Real moon photos (transparent PNGs from the user, `src/assets/sky/moon/*.png`: full + 6 phases) are shown by `src/story/Moon.ts`: a camera-following sky sprite, visible 18:00-06:00; `Episode.moonPhase` (0 new = hidden, 0.25 first quarter, 0.5 full) picks the nearest photo. Lost Princess levels 2-6 grow from a crescent to the full moon at the final battle. Tests: `tests/moon.test.ts`.

## Raid on Woodland Mansion! (Minecraft Basics, ep 10)
See Docs/woodland-mansion-map.md. Scene `mansion` (MansionBuilder.ts + mansionLayout.ts), episode `mansion` in episodeMansion.ts, mob kinds `vindicator` / `evoker` (Skins.ts, StoryDirector.ts). Tests: tests/mansion.test.ts.

## Village Raid! (Minecraft Basics, ep 11)
See Docs/village-raid-episode.md. Episode `raid` (episodeRaid.ts), Village Bell prop in VillageBuilder.ts, mob kind `pillager`.

## Trial Chambers (Minecraft Basics, ep 12)
See Docs/trial-chambers-map.md. Scene `trial` (TrialBuilder.ts, trialLayout.ts), episode `trial` (episodeTrial.ts), mob kind `bogged`. Tests: tests/trial.test.ts.

## Secret of the Desert Temple (Minecraft Basics, ep 13)
See Docs/desert-temple-map.md. Scene `temple` (TempleBuilder.ts, templeLayout.ts), episode `temple` (episodeTemple.ts), mob kind `husk`. Tests: tests/temple.test.ts.

## Map 6: The Crystal Cavern (lp6)
Scene `crystal`: `CrystalBuilder.ts` + `crystalLayout.ts` + `episodeLP6.ts` (battle underground, Ending on the surface plaza). Doc: `Docs/level6-crystal-cavern-map.md`. Tests: `tests/crystal.test.ts`. `CastleBuilder` is no longer used by any episode.

## Combat
Story fights are real-time (attack, dodge, weapon choice, health). See Docs/combat-system.md; rules in src/story/Combat.ts; `fight()` in lostPrincess.ts returns a `battle` beat.

## Planned
Offline 2-player co-op: see Docs/multiplayer-plan.md (not implemented).

## Graphic Bug Logger (added)
Blink / z-fighting catcher: see `Docs/graphic-bug-logger.md`. Settings → Graphic Bug Logger. User sends the copied report; fix by making decoration blocks stick out ≥ 0.03 m or polygonOffset. Not yet run against real three.js (sandbox had no npm access): run `npm test` and try it in a story first.

## Open world
Episode `realm` (The Emerald Realm): generated terrain, `explore` beat. See Docs/open-world.md.

### Open world RULES (free play, GTA 6 style) — rules লেখা হয়েছে, কোডে এখনও নেই
সম্পূর্ণ নিয়ম: `Docs/open-world.md` এর "Open world RULES" অংশ। সংক্ষেপে (নতুন open-world কাজ করার আগে ওই অংশ পড়ো):
- **Free roam**: শুরু থেকেই সব জায়গায় যাওয়া যাবে; main goal যেকোনো ক্রমে; শেষ goal এর পরেও দুনিয়া খোলা থাকে; মৃত্যু = শেষ campfire এ respawn, progress যায় না; auto-save।
- **Side activities**: সবসময় optional, ছোট পুরস্কার, main goal আটকায় না, একবারের পুরস্কার দুইবার না।
- **Threat level (wanted level)**: ০–৫ star, শুধু শান্ত villager/প্রাণীর ক্ষতিতে বাড়ে; stars অনুযায়ী pillager/vindicator/evoker patrol (নতুন gore বা বাস্তব police নয়); আড়ালে গেলে বা respawn এ কমে/০ হয়।
- **যানবাহন**: Minecraft ধাঁচের (minecart, boat, horse, pig); কোনো main goal এ যানবাহন বাধ্যতামূলক না; `Village.blockedAt` নিয়ম মানে।
- **NPC জীবন**: দিন-রাত অনুযায়ী routine, রাতে hostile mob (chunk প্রতি সীমা), phone এ চলার জন্য NPC/mesh সংখ্যা সীমিত।
- **Tech**: seed ভিত্তিক deterministic, একটাই bounded map (96 x 96 m), block ভাঙা বা infinite world নেই; rule এর logic pure function যাতে test করা যায়।
- tone: family-friendly, "GTA style" মানে খেলার স্বাধীনতা, content না।
