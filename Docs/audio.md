# Audio

Sounds live in `src/assets/sounds/` (the City ones in `src/assets/sounds/city/`) and are registered in `src/game/Sounds.ts`.
Story beats and code use the **registry name**: `{ type: 'sfx', name: 'car-door' }`, `{ type: 'music', name: 'BG1' }`,
`playSfx('hit_sound')`. A name that is not registered is simply **not played** (no error), so `tests/citySounds.test.ts` checks that
every name the episodes and the code ask for exists.

The old Minecraft sounds (bell, cave, fire-ball, mob voices, the Minecraft doors) are gone from the repo. `bell` (cheat blocks) and `fire-ball`
(bow shots) are still asked for by the code and stay silent; they are listed as known silent in the test.

## City sounds (`src/assets/sounds/city/`)

| Name | File | Where it plays |
| --- | --- | --- |
| `car-door` | `car-door-opening-walking-on-leaves.mp3` | Getting INTO and OUT OF the car. Free roam: `StoryDirector.beginDrive` (enter and exit). Mission 1: episode beats before the drive and at the school gate |
| `car-engine-start` | `car-engine-startin.mp3` | The engine starts: free roam when the hero gets in, Mission 1 before the drive |
| `car-engine-speeding` | `car-engine-speeding.mp3` | The engine LOOP while driving a car: `AudioManager.setEngine(speed)`, pitch and loudness follow the speed (idle to full). Switched off when the hero gets out. Not for the helicopter / plane |
| `fight` | `fighting-sound-effect.mp3` | Mission 3: right before the street fight |
| `mission-complete` | `gta-san-andreas-mission-complete-sound-hq.mp3` | End of every mission (Missions 1 to 3 in `episodeCityFree.ts`, Mission 4 in `PlaneMission.ts`) |
| `car-starting` | `car-starting_3yX7REv.mp3` | not used yet (another start-up sound) |
| `fight-cartoon` | `cartoon-fight-cloud.mp3` | not used yet (the cartoon fight) |
| `wasted` | `gta-v-death-sound-effect-102.mp3` | not used yet (the hero went down) |
| `purchase` | `purchase-for-my-teardrop.mp3` | not used yet |
| `faaah` | `faaah.mp3` | not used yet (a funny fail sound) |
| `city-intro` | `gta-san-andreas-abertura-oficial.mp3` | not used yet (the City opening jingle) |

## Other bundled sounds (`src/assets/sounds/`)

`BG1` (music, loops), `walking-on-grass` (footsteps loop), `hit_sound`, `sword-swing`, `tool-break` (car bumps), `character-Taking-damage`,
`Unlocked_achievement` (goals reached), `chest-open-and-close`, `eating_food`, `villager-sound-effect`, `house-door-open` / `house-door-close`
(the walk-in houses, `CityBuilder.ts`).

## Cars: who plays what

- Mission 1 (scripted `drive`): the episode plays `car-door` and `car-engine-start` as beats, the drive itself only adds the engine loop.
- Free roam (the interact button, a parked car, a carjack): `StoryDirector.beginDrive(..., free = true)` plays `car-door` + `car-engine-start`
  when the hero gets in and `car-door` when he gets out; the engine loop runs in both cases (`onEngine` callback, wired in `App.tsx`).

## Adding a sound

1. Put the file in `src/assets/sounds/city/` (or `src/assets/sounds/`).
2. Import it in `src/game/Sounds.ts`, add it to `CITY_SOUNDS` + `CITY_SOUND_FILES` (City) or to `SOUNDS`.
3. Use its name in an episode beat or in code. `npm test` fails if a file is not registered or a name is unknown.
