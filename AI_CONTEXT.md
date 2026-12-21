# AI_CONTEXT.md — নতুন session এ আগে এটা পড়ো

এই ফাইলটা আছে যাতে নতুন AI session এ প্রজেক্ট আর আগের কাজ প্রথম থেকে বোঝাতে না হয়।
(Project zip আবার upload করলেই এই ফাইল পাওয়া যাবে।)

## 🎯 Game plan (ব্যবহারকারীর সিদ্ধান্ত, ডিসেম্বর ২০২৬)
- **Story mode এর সব idea বাতিল।** নতুন story, chapter, কাহিনি-ভিত্তিক cut-scene লিখবে না। বাতিল: `Docs/city-story-bible.md` (City Signals), `Docs/dead-drop-act1.md` + `Story/` (Dead Drop), মেনুর "Story: Dead Drop" button (কোড এখনও আছে, সিদ্ধান্ত বাকি: মুছবে নাকি চারটা job কে সাধারণ mission রাখবে, `Docs/game-plan.md` এর ধারা ৬)।
- **গেম = Free Roam + Mission, GTA style।** শুরু থেকেই খোলা শহর; mission হলো map এর marker থেকে শুরু হওয়া ছোট optional job (cash পুরস্কার, fail হলে আবার খেলা যায়), শেষে সবসময় free roam এ ফিরে আসা।
- সবিস্তার পরিকল্পনা, নিয়ম আর কোনটা হয়েছে / হবে: **`Docs/game-plan.md`**। নতুন কাজ free roam বা mission এর অংশ হতে হবে।
- "GTA style" মানে খেলার স্বাধীনতা আর কাঠামো (খোলা শহর, wanted star, mission), content নয়: family-friendly, gore নেই।

## ⚠️ Asset নিয়ম: পুরো প্রজেক্টে Minecraft asset নেই (ব্যবহারকারীর নির্দেশ, ডিসেম্বর ২০২৬)
- **`main` এ Minecraft (Mojang/Microsoft) এর কোনো asset ব্যবহার হবে না:** texture, item icon, sound, mob, skin, model, logo কিছুই না। শুধু নিজের বানানো, ব্যবহারকারীর দেওয়া, বা CC0/licensed ফাইল।
- সরানো হয়েছে: `src/assets/blocks`, `src/assets/items`, `src/assets/sounds/ambient` (cave/nether/rain/thunder), `villager-sound-effect`, `chest-open-and-close`, Minecraft-skin `skin_character` model, `Docs/assets-pack` (Minecraft texture/sound pack এর নোট), `ChestModel`, `ItemModels`/`itemPixels`।
- তার জায়গায়: block tile আর item icon এখন কোডে আঁকা (`paintTile` in `VillageBuilder.ts`, `svgIcon` / `paintSprite` in `Skins.ts`), command-block এর বদলে সাধারণ রঙিন block।
- চেনা Minecraft নাম/ডিজাইনও নেই: skin নাম `Shade`/`Sam`/`Wanderer`, mob kind `brute`/`mage`/`raider`/`marsh`/`dried` (আগে illager/husk নাম), `creeper` মুছে ফেলা, weapon নাম `Steel Sword`।
- **Guard test: `tests/noMinecraft.test.ts`** — ওই folder ফিরে এলে বা কোনো ফাইল `assets/blocks|items|minecraft|skins|mobs` থেকে import করলে বা Minecraft-only নাম ফিরে এলে CI ভাঙবে।
- আগের Minecraft-style story mode (Map 1–6, Minecraft Basics, Open world `realm`) আছে শুধু `minecraft-story` branch এ; সেখানকার asset সেখানেই থাকবে, `main` এ ফেরত আনবে না।
- নতুন asset এর নিয়ম: PNG হলে alpha সহ, tile হলে ছোট বর্গকার (16/32/64 px, nearest filter); ফাইলের নাম `snake_case`, ব্যবহারকারীর দেওয়া ফাইলের নাম বদলাবে না। প্রতিটা নতুন asset এর source ও license মনে রাখো; credit দরকার হলে README এর "Credits and assets" এ লেখো।
- এখনও যাচাই হয়নি এমন ফাইল: `src/assets/sounds/BG1` (আগের story mode থেকে এসেছে, উৎস অজানা)। `hit_sound`, `eating_food`, `sword-swing`, `walking-on-grass` আর `src/assets/weapons/*.png` মুছে ফেলা হয়েছে; তাই আঘাত ও তলোয়ারের শব্দ নতুন শব্দ যোগ না করা পর্যন্ত নীরব; পায়ের শব্দের code-ও সরানো হয়েছে (হাঁটা নীরব)।

## 📌 বড় task এর নিয়ম: ছোট ভাগ, প্রতি season এ commit, শেষে merge (ব্যবহারকারীর নির্দেশ, ডিসেম্বর ২০২৬)
ব্যবহারকারী কোনো **বড় task** দিলে (এক session এ শেষ হবে না এমন, যেমন নতুন map, বড় system, অনেক ফাইলের কাজ):
1. **আগে ছোট ছোট ভাগে ভাগ করো:** task টাকে **১০ থেকে ১৫টা season** এ বিভক্ত করো। এক season = এক session এ শেষ করা যায় এমন একটা কাজ, যার শেষে গেম চলে আর test পাস করে।
2. **ভাগের পরিকল্পনা আগে লেখো:** `Docs/` এ একটা plan ফাইল (প্রতি season এর লক্ষ্য, নিজের ফাইল, শেষ হওয়ার শর্ত, কার ওপর নির্ভর, progress table, Handoff এর ছক)। উদাহরণ: `Docs/city-map-plan.md` section 9। কোনগুলো একসঙ্গে চালানো যায় তা লিখে দাও।
3. **প্রতি season এর শেষে commit করো** (সবুজ অবস্থায়: `npx tsc --noEmit`, `npx vitest run`, `npx vite build`), branch এ push করো, plan এর progress table আর "Handoff" নোট ওই commit এই হালনাগাদ করো, যাতে পরের season শুধু plan পড়েই শুরু করতে পারে। অর্ধেক কাজ commit করো না; জায়গা কমে গেলে শেষ সবুজ commit এ থামো আর বাকিটা Handoff এ লেখো।
4. **একটা task এর জন্য একটা branch** (বা season ভিত্তিক feature branch)। `main` এ সরাসরি আধা-কাজ নয়।
5. **সব season শেষ হলে branch `main` এ merge করো:** আগে সর্বশেষ `main` টেনে নাও, পুরো test/build চালাও, তারপর merge। merge এর পর plan এর progress table "done" করো আর `README.md`, `AI_CONTEXT.md`, `Docs/game-plan.md` হালনাগাদ করো। সব season শেষ না হওয়া পর্যন্ত merge নয়, শুধু ব্যবহারকারী আলাদা করে বললে ছাড়া।
6. ব্যবহারকারীকে বাংলায় বলো প্রতি season এ কী হলো, কী যাচাই হয়নি (যেমন আসল ফোনে চালানো), আর পরের season কোনটা।

## এখন কী আছে (ডিসেম্বর ২০২৬, সর্বশেষ)
- **Main menu:** GTA-style title screen, পেছনে জীবন্ত skyline (`src/game/TitleBackdrop.ts`), Lobby বাটন নেই। **Lobby** খোলে শহরের ভেতরের **My Apartment** বিল্ডিং থেকে (`cityPlaces.ts` এর `lobby` place); গেম শুধু pause হয়, `GameEngine.startLobby(true)` / `endLobby()` (`Docs/lobby.md`)।
- **City places:** Hospital, Police Station, Clothing Store, Safe House, My Apartment (`Docs/city-places.md`); **Race:** Downtown Circuit (`Docs/race.md`); **NPC life:** বেঞ্চে বসা, জোড়ায় কথা, বৃষ্টিতে ঘরে (`Docs/npc-life.md`)।
- **Kit building collision:** পুরো প্লট নয়, মডেলের আসল দেয়াল (`src/story/kitFootprints.ts`, generated: `node tools/kit-footprints.mjs`; `Docs/kit-city.md`)। মডেল বদলালে tool আবার চালাও।
- **বড় map পরিকল্পনা:** branch `docs/city-map-plan`, ফাইল `Docs/city-map-plan.md` (১০টা work session এ ভাগ করা)। সেই plan এর session ক্রম মেনে কাজ করো, আগের session এর "Handoff" অংশ পড়ে শুরু করো।
- **Island এখন DEFAULT (S10 B1):** দ্বীপই একমাত্র world; পুরোনো square শহর (`CityBuilder.ts`, `?world=city` flag, পুরোনো square big-map, Continue/old save) **মুছে ফেলা হয়েছে**। দ্বীপ এখনো save লেখে না, তাই Continue নেই। Shared constant এখন `src/story/cityConstants.ts` এ। পুরো বিবরণ ও বাকি কাজ: `Docs/island.md`।
- **Island (S1 data + S2 মাটি শেষ):** `?world=island` দিয়ে Play চাপলে নতুন দ্বীপ (`src/story/IslandBuilder.ts`, `islandGround.ts`, `seaPlane.ts`): সমতল মাটি, সাগর, উপকূল আটকায় (হিরো ও গাড়ি), autosave বন্ধ (S10 থেকে flag ছাড়াই এটা default)। বাকি সব (রাস্তা, বাড়ি, মানুষ) পরের session এ।
- **Island buildings (S8 শেষ):** `?world=island` এ kit বিল্ডিং + ৪টা place + হাতে-গড়া School, হাঁটা-যায় এমন House, Park, Plaza, Tower, Shop, Helipad (হেলিকপ্টার সহ) নিজেদের lot এ (`src/story/islandSpecialParts.ts` pure, `IslandSpecials.ts` streaming)। দ্বীপে Car Garage নেই (lot নেই)। বাকি: citizen বাড়ি, `?debug=lots`, lobby/airport/military lot (S9/S10)। Handoff: `Docs/city-map-plan.md`।
- **Island data (S1):** `src/world/` (`worldPlan.ts`, `terrain.ts`, `mapCoords.ts`, `flag.ts`): pure data, 3D নয়;  north = -z। `npx tsx tools/plot-world.ts` দিয়ে `Docs/images/world-plot.svg` আঁকা যায়। বিস্তারিত ও পরের session: `Docs/city-map-plan.md` section 9 ও শেষের Handoff।
- সাউন্ড: `hit_sound`, `sword-swing`, পায়ের শব্দ ইত্যাদি মুছে ফেলা, তাই নীরব; নতুন শব্দ `Sounds.ts` এ যোগ করলেই বাজবে।

## প্রজেক্ট
- নাম: **Mystic Maze 3D / Block City Rush**: React + Three.js + Vite + Tailwind, Capacitor দিয়ে Android। `main` = City open-world (আগের Minecraft-style story mode `minecraft-story` branch এ)।
- Episode data-driven (`src/story/*.ts`), City scene: `IslandBuilder.ts` (`src/world/` data), কিছু helper `VillageBuilder.ts` এ।
- বিস্তারিত: `README.md`, `Docs/`, `Docs/audio.md`।

## নতুন session এ কী করবে
- ব্যবহারকারী বাংলায় কথা বলে; বাংলায় উত্তর দাও, ছোট ও সরাসরি।
- ব্যবহারকারী চায় না আগের কাজ আবার প্রথম থেকে ব্যাখ্যা করতে হোক। এই ফাইল পড়ে সেখান থেকে এগোও।

## Termux (ব্যবহারকারীর ফোন)
- প্রজেক্ট ফোল্ডার: `~/storage/shared/apps/mystic-maze-3d`
- Command দিলে এই ফোল্ডারে `cd` সহ **একটাই copy-paste command** দাও, যেন এক command এ কাজ হয়ে যায়। ফাইল বদলাতে বললে file location উল্লেখ করো।
- কোনো branch কে `main` এ দিতে (ব্যবহারকারী চাইলে; `<branch>` বদলে নাও):

```bash
cd ~/storage/shared/apps/mystic-maze-3d && git fetch origin && git push origin origin/<branch>:main
```

- Push `rejected` হলে `--force` দেবে না; সর্বশেষ `main` থেকে branch আবার মিলিয়ে নাও।

### Push এ সমস্যা হলে (ব্যবহারকারীর নির্দেশ)
- Termux local folder: `cd ~/storage/shared/apps/mystic-maze-3d`। Push বা file modified নিয়ে কোনো সমস্যা হলে (push fail, rejected, ফাইল বদলাতে না পারা, হাতে push লাগবে) আমাকে দুটো জিনিস দাও:
  1. **বদলানো ফাইলগুলোর zip** (পুরো ফাইল, repo এর একই path এ)।
  2. **পুরো Termux command**, যা এক বারে কাজ করে: `cd` সহ zip এর জায়গা থেকে unzip করে ফাইল ওভাররাইট, `git add`, `git commit`, `git push`। Branch এর নাম আর commit message লিখে দাও।
- Command এর নমুনা (zip ফোনের `Download` এ থাকলে; ফাইলের নাম আর branch বদলে নাও):

```bash
cd ~/storage/shared/apps/mystic-maze-3d && git fetch origin && git checkout -B <branch> origin/main && unzip -o ~/storage/shared/Download/<name>.zip -d . && git add -A && git commit -m "<message>" && git push -u origin <branch>
```

- Zip এর সাথে patch ফরম্যাটও রাখো: যে ফাইলে যে লাইনে কী বদলেছে (file location, line number, old code, new code) একটা `.md` ফাইলে।

## ভুল থেকে শেখা: কাজের নিয়ম (সত্যিকারের ভুল থেকে, ডিসেম্বর ২০২৬)
1. **লেখার আগে সর্বশেষ `main` পড়ো।** একটা session পুরনো অবস্থা পড়ে `main` এর আগের commit থেকে branch খুলেছিল, আর `SchoolBuilder.ts`, `tests/school.test.ts`, `Docs/city-school-map.md` (যেগুলো `main` এ আগে থেকেই নতুন ও বড় ছিল) নিজের পুরনো ধাঁচের কোড দিয়ে overwrite করেছিল। নিয়ম: কাজ শুরুর আগে `list_commits` দেখো, যে ফাইল বদলাবে সেটা `ref: refs/heads/main` দিয়ে পড়ো, আগে থেকে থাকা ফাইলের ওপর না পড়ে লিখে নতুন করে লিখো না (পড়ে তারপর বদলাও), আর branch সবসময় সর্বশেষ `main` থেকে। Zip upload করা হলে সেটাই সর্বশেষ অবস্থা ধরো এবং repo এর সাথে মিলিয়ে নাও।
2. **আচরণ (behaviour) বদলালে test একই commit এ বদলাও।** CI ভেঙেছিল কারণ helicopter এখন **UP / LAND button** দিয়ে ওঠে-নামে (উচ্চতা joystick এর সাথে বাঁধা নেই), কিন্তু `tests/missions.test.ts` পুরনো নিয়মে (joystick সামনে ঠেলে ওঠা) ছিল। CI log দিলে আগে কোড পড়ে বোঝো test পুরনো না কোডে regression, তারপর ঠিক করো।
3. **GitHub Actions workflow বদলালে context নিয়ম দেখো।** job-level `env` এ `runner` context চলে না (পুরো workflow invalid হয়েছিল: `Unrecognized named-value: 'runner'`)। `runner.*` শুধু step এ; job-level এ শুধু `github`, `secrets`, `vars`, `needs`, `strategy`, `matrix`, `inputs`। Workflow push করার পর Actions এ run দেখে নিশ্চিত হও, আর "ঠিক আছে" বলার আগে সেটা সত্যিই চলেছে কিনা দেখো।
4. **যা চালাতে পারোনি তা পরিষ্কার বলো।** Sandbox এ npm/network নেই, তাই vitest আর Actions চালানো যায় না। Push এর সময় বলো "চালাইনি"; `three` stub দিয়ে যা যাচাই করেছ সেটা আলাদা করে লেখো। চালাতে না পারা কাজকে "পাশ করেছে" বোলো না।
5. **`main` এ সরাসরি push শুধু ব্যবহারকারী স্পষ্ট বললে** (যেমন CI fix / workflow)। না হলে আলাদা branch + PR। মনে রাখো: `main` এ প্রতিটা push (`.md` আর `Docs/` বাদে) APK build চালু করে।
6. **APK signing (Release):** workflow `.github/workflows/build-apk.yml` signed release APK বানায় (GitHub Release এ prerelease `apk-<run number>`)। ৪টা repository secret লাগে: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`mystickey`), `ANDROID_KEY_PASSWORD`। `android/app/build.gradle` এগুলো environment variable থেকে পড়ে, `versionCode` = run number। `.jks` বা base64 লেখা repo তে commit করবে না, password কোথাও লিখবে না।

## Credits
- City sound/model/credit এর তালিকা: `README.md` এর "Credits and assets"। Publish এর আগে প্রতিটা ফাইলের license আবার দেখো।

## Moon
Real moon photos (transparent PNGs from the user, `src/assets/sky/moon/*.png`: full + 6 phases) are shown by `src/story/Moon.ts`: a camera-following sky sprite, visible 18:00-06:00; `Episode.moonPhase` (0 new = hidden, 0.25 first quarter, 0.5 full) picks the nearest photo. Lost Princess levels 2-6 grow from a crescent to the full moon at the final battle. Tests: `tests/moon.test.ts`.

## Combat
Story fights are real-time (attack, dodge, weapon choice, health). See Docs/combat-system.md; rules in src/story/Combat.ts; `fight()` in lostPrincess.ts returns a `battle` beat.

## Planned
Offline 2-player co-op: see Docs/multiplayer-plan.md (not implemented).

## Graphic Bug Logger (added)
Blink / z-fighting catcher: see `Docs/graphic-bug-logger.md`. Settings → Graphic Bug Logger. User sends the copied report; fix by making decoration blocks stick out ≥ 0.03 m or polygonOffset. Not yet run against real three.js (sandbox had no npm access): run `npm test` and try it in a story first.
