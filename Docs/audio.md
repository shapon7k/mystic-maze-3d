# Audio

Sounds live in `src/assets/sounds/` (the City ones in `src/assets/sounds/city/`) and are registered in `src/game/Sounds.ts`.
Story beats and code use the **registry name**: `{ type: 'sfx', name: 'car-door' }`, `{ type: 'music', name: 'BG1' }`,
`playSfx('hit_sound')`. A name that is not registered is simply **not played** (no error), so `tests/citySounds.test.ts` checks that
every name the episodes and the code ask for exists.

No Minecraft sounds are in the repo (the cave / nether / rain / thunder ambience, the villager voice, the chest sound and the old door sounds were deleted). `bell` (cheat blocks) and `fire-ball`
(bow shots) are still asked for by the code and stay silent; they are listed as known silent in the test. `tests/noMinecraft.test.ts` keeps the removed files from coming back.

## City sounds (`src/assets/sounds/city/`)

| Name | File | Where it plays |
| --- | --- | --- |
| `car-door` | `car-door-opening-walking-on-leaves.mp3` | Getting INTO and OUT OF the car. `StoryDirector.beginDrive` (enter and exit) |
| `car-engine-start` | `car-engine-startin.mp3` | The engine starts: when the hero gets in |
| `car-engine-speeding` | `car-engine-speeding.mp3` | The engine LOOP while driving a car: `AudioManager.setEngine(speed)`, pitch and loudness follow the speed (idle to full). Switched off when the hero gets out. Not for the helicopter / plane |
| `fight` | `fighting-sound-effect.mp3` | Fights (reserved: the street-fight mission was removed) |
| `mission-complete` | `gta-san-andreas-mission-complete-sound-hq.mp3` | A goal reached or a delivery made (`StoryDirector`, `OpenWorld`); `CITY_SFX.missionComplete` |
| `car-starting` | `car-starting_3yX7REv.mp3` | not used yet (another start-up sound) |
| `fight-cartoon` | `cartoon-fight-cloud.mp3` | not used yet (the cartoon fight) |
| `wasted` | `gta-v-death-sound-effect-102.mp3` | not used yet (the hero went down) |
| `purchase` | `purchase-for-my-teardrop.mp3` | not used yet |
| `faaah` | `faaah.mp3` | not used yet (a funny fail sound) |
| `city-intro` | `gta-san-andreas-abertura-oficial.mp3` | not used yet (the City opening jingle) |

## Other bundled sounds (`src/assets/sounds/`)

`BG1` (music, loops), `house-door-open` / `house-door-close` (the walk-in houses, `CityBuilder.ts`). The `tool-break`, `Unlocked_achievement`, `character-Taking-damage`, `hit_sound`, `sword-swing`, `eating_food` and `walking-on-grass` files were deleted (unknown source); a cash pickup plays `purchase`. The footsteps code (`setFootsteps`, `onFootsteps`) was removed too: the hero walks in silence. The code still asks for `hit_sound` (hits, hurt, car bump) and `sword-swing`, but a name that is not registered is simply not played, so those are silent until new sounds are added in `Sounds.ts`. The weapon pictures (`src/assets/weapons/`) were deleted too: `WEAPONS[i].url` is `null` and the HUD shows ⚔.

## Cars: who plays what

- Free roam (the interact button, a parked car, a carjack): `StoryDirector.beginDrive(..., free = true)` plays `car-door` + `car-engine-start`
  when the hero gets in and `car-door` when he gets out; the engine loop runs in both cases (`onEngine` callback, wired in `App.tsx`).

## Adding a sound

1. Put the file in `src/assets/sounds/city/` (or `src/assets/sounds/`).
2. Import it in `src/game/Sounds.ts`, add it to `CITY_SOUNDS` + `CITY_SOUND_FILES` (City) or to `SOUNDS`.
3. Use its name in an episode beat or in code. `npm test` fails if a file is not registered or a name is unknown.
