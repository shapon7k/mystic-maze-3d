# Audio

All game audio lives in `src/assets/sounds/` and is registered in `src/game/Sounds.ts`.
The registry key is the **file name without `.mp3`** (e.g. `zombie-sounds`). Story beats use that key:
`{ type: 'sfx', name: 'zombie-sounds' }`, `{ type: 'music', name: 'BG1' }`, `{ type: 'anim', ..., sfx: 'sword-swing' }`.

Source of the new files: `part1.zip` (15 files) and `part2.zip` (19 files). All 34 were added; the files are used
exactly as supplied (not re-encoded), so the bundled set is larger than the old mono 56 kbps copies.

## 1. Files removed (old bundled sounds)

`achievement`, `bell`, `bow`, `cave`, `cave2`, `chest`, `door_close`, `door_open`, `grass_walk`, `hit`, `hurt`,
`music_day`, `music_title`, `nom`, `sheep`, `skeleton`, `swing`, `villager`, `wood`, `zombie` (all `.mp3` in
`src/assets/sounds/`), plus the whole old `src/assets/sounds/library/` folder (41 originals) and its README.

## 2. Files added and used (`src/assets/sounds/`, bundled)

| New file | Zip | Replaces old sound | Where it is used |
| --- | --- | --- | --- |
| `BG1.mp3` | part1 | `music_day` **and** `music_title` | Background music (looping) in `episodeDay1` (title + day), `episodeLP1`, `episodeLP2`, `episodeLP3`, `episodeLP6`; opening title music in `episodeDay1` and `episodeLP1` |
| `bell.mp3` | part1 | `bell` | `episode1`, `episodeLP2`, `episodeLP6` |
| `cave_sound1.mp3` | part1 | `cave` | sfx in `episodeDay1`, `episodeLP3`, `episodeLP4`, `episodeLP6` |
| `cave_sound2.mp3` | part1 | `cave2` | cave music/sfx in `episodeDay1`, `episodeLP1`–`episodeLP6` |
| `character-Taking-damage.mp3` | part1 | `hurt` | `ouch()` in `story/lostPrincess.ts` (hero takes a hit) |
| `chest-open-and-close.mp3` | part1 | `chest` | `episodeDay1`, `episodeLP1`–`episodeLP5` |
| `door-close.mp3` | part1 | `door_close` | `episodeDay1` |
| `door-open.mp3` | part1 | `door_open` | `episodeDay1`, `episodeLP4`, `episodeLP5` |
| `fire-ball.mp3` | part1 | `bow` (no bow file in the new set) | arrow/shot beats in `episodeDay1`, `episodeLP3`, `episodeLP6` |
| `Unlocked_achievement.mp3` | part2 | `achievement` | `episodeDay1`, `episodeLP1`–`episodeLP6` |
| `eating_food.mp3` | part2 | `nom` | `episodeDay1` |
| `hit_sound.mp3` | part2 | `hit` | sword hit in `fight()` (`lostPrincess.ts`), `episodeDay1`, `episodeLP3`, `episodeLP4`, `episodeLP6` |
| `sheep-sounds.mp3` | part2 | `sheep` | `episodeDay1` (renamed from `sheep sounds.mp3`: no spaces in file names) |
| `skeleton-noise.mp3` | part2 | `skeleton` | `episodeDay1`, `episodeLP2`, `episodeLP4`; also the skeleton cry in `fight(..., 'skeleton-noise')` |
| `sword-swing.mp3` | part2 | `swing` | every `anim ... sfx` attack in `episode1`, `episodeLP1`–`episodeLP4`, `episodeLP6`, `fight()` |
| `tool-break.mp3` | part2 | `wood` (no wood file in the new set) | chopping/placing wood in `episodeDay1`, `episodeLP1` |
| `villager-sound-effect.mp3` | part2 | `villager` | Kiko's wave in `episode1` |
| `walking-on-grass.mp3` | part2 | `grass_walk` | looping footsteps, `AudioManager.setFootsteps()` |
| `zombie-sounds.mp3` | part2 | `zombie` | zombie cry in `episodeDay1`, `episodeLP1`, `episodeLP2`, `episodeLP3`, `episodeLP6`; default cry of `fight()` |

## 3. Files added but not used yet (`src/assets/sounds/library/`, not bundled)

part1: `cave_sounds3.mp3`, `creeper-explosion.mp3`, `dog-bark.mp3`, `end_portal_activation.mp3`, `explosion.mp3`,
`glass-break.mp3`.
part2: `piston_sound.mp3`, `skeleton-death.mp3`, `village_OH.mp3`, `villager-complete-trade.mp3`,
`villager-hurhh.mp3`, `witch-idle.mp3`, `yes1.mp3`, `zombie-death.mp3`, `zombie-sound.mp3`.

To use one: move it to `src/assets/sounds/`, import it in `src/game/Sounds.ts`, then reference its name in a story beat.

## 4. Code changes

- `src/game/Sounds.ts`: imports and `SOUNDS` keys rewritten to the new file names.
- `src/game/AudioManager.ts`: footsteps now load `walking-on-grass` (was `grass_walk`).
- `src/story/episode1.ts`, `episodeDay1.ts`, `episodeLP1.ts`–`episodeLP6.ts`, `lostPrincess.ts`: every `sfx` / `music`
  name and every `fight()` cry argument changed to the new names.
- `src/assets/sounds/library/README.md`: rewritten for the new library.

## 5. Substitutions to know about

- The new set has no title song, bow or wood sound, so: `music_title` → `BG1` (same track as the day music),
  `bow` → `fire-ball`, `wood` → `tool-break`. To change any of these, edit the `name` / `sfx` value in the episode files.
- `cave_sounds3.mp3`, `zombie-sound.mp3` and the other unused files are in `library/` if you prefer a different match.
