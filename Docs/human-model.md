# Realistic animated human (City Courier)

`src/assets/models/character/character_animated_pack/character_animated.glb` is a rigged, textured, **animated** human
("Jack"). The City Courier map (`episodeCityFree.ts`, scene `city`) uses it for the hero **Jay**. Every other map keeps the
blocky skins. The pack came in as `model-uploads/character/character_animated_pack.zip` and was unzipped by the "Unzip models"
workflow (see `model-uploads/README.md`); the `.gltf` next to the `.glb` is the same data, used by the tests.

## How it is wired

- `ActorDef.kind = 'human_3d'` (`MobKind`, `types.ts`). `StoryDirector` builds `isQuadMob(kind)` actors with `createMob(kind)`,
  and `Mobs.ts` returns `createHumanModel()` for `'human_3d'`. `StoryDirector.ts` itself is untouched.
- `src/story/HumanModel.ts` implements the same `Body` interface as `PlayerCharacter`, so beats like `walk`, `anim`, `face`,
  `control` and `drive` work without changes. It adds `clip`, `play(name)` and `revive()` (type `HumanBody`).
- `createHumanModel({ model, look, standIn })`: `model` = `'male'` (default, Jack) or `'female'` (Lena, see below); `look` = `{ top, bottom, hair }`
  colours multiplied into the shirt + jacket (Lena: T-shirt), trousers (Lena: pants + belt) and hair (Lena: also eyebrows + eyelashes) textures
  (each actor gets its own material copies; skin, eyes and shoes never change). `standIn: false` hides the blocky stand-in while the glTF
  loads, for crowd NPCs.

## Animation (THREE.AnimationMixer, one per actor)

Clips in the pack: Idle, Walk, Run, Jump, Crouch_Idle, Sit, Attack_Punch_Combo, Attack_Kick, Attack_Heavy_Swing, Hit_React,
Death, Wave (see the pack's `ANIMATIONS.md`). Walk matches about 1.5 m/s, Run about 4.5 m/s.

| Game state (`Body` call) | Clip |
| --- | --- |
| not moving | Idle |
| moving, speed < 2.6 m/s | Walk (playback speed = speed / 1.5) |
| moving, speed >= 2.6 m/s or sprinting | Run (playback speed = speed / 4.5) |
| `setDefending(true)` | Crouch_Idle |
| `triggerAttack()` | fists: Attack_Punch_Combo and Attack_Kick alternate; weapon in hand (`setWeapon(w)` with `w`): Attack_Heavy_Swing |
| `triggerEmote(0)` / `(1)` | Wave / Jump (a cheer hop); walking away cancels it |
| the director lifts `root.position.y` more than 0.22 m above the ground | Jump (a 0.14 m kerb step does not count) |
| `play('Death')` / `revive()` | Death stays on the last frame / gets up |
| `play('Hit_React')`, `play('Sit')` | one-shot over the base clip |

The base clip crossfades (0.2 s); one-shot clips blend in and out (0.1 s) and return to the base clip when they end.
Nothing in `StoryDirector` calls `play(...)` yet, so Hit_React, Death and Sit are ready but unused.

## About the file

- 9 skinned meshes (Body, Trousers, Shirt, RightShoe, LeftShoe, Jacket, Hair, Eyes, Eyebrows), 31 bones, 12 clips, 512 x 512 PNG
  textures. GLTFLoader names the meshes `Shirt_1`, `Hair_1` ... (the file has each name twice); `HumanModel.ts` strips that suffix.
- Imported with `?url`, so Vite copies it to `dist/assets`; it is fetched once, the first time a human_3d actor is created.
- The model faces +Z, its right side is -X, and it is about 1.84 m tall: the same convention and size as the blocky characters.
- The clips have no root motion (the hip only moves up / down), so `HumanModel` places the actor at the director's x / z.

## Behaviour worth knowing

- While the glTF loads (or if it fails to load) a blocky `PlayerCharacter` stands in, so Jay is never missing.
- Materials are made matte and alpha-tested (the texture atlas has transparent padding).
- The shared geometry and textures are freed when the last human_3d actor is disposed (leaving the episode).
- `drive` beat: the hero is scaled to ~0 while he rides in the car, exactly like the blocky hero.
- `Docs/humans.gltf` (the old static model) is no longer used by the code.

## The female character (Lena)

`src/assets/models/character/female_pack/running.gltf` is a second rigged human, **Lena** (Prisma3D Pro, 1.79 m tall, 9 skinned meshes: Body,
Tshirt, Sneakers, Pants, Hair, Eyes, Eyelash, Eyebrow, Belt; 31 bones with the **same names as Jack's rig**). The file holds only one
animation (a run), and her rest pose is a stride about 10 m away from the origin, so she is not used as it is:

- **Clips.** She plays Jack's clips (Idle, Walk, Run, Jump, ... Wave), retargeted by `src/story/humanRetarget.ts`: the quaternion tracks are
  copied (the same bone names mean the same limb directions, whatever pose the mesh was exported in), the hip height track is scaled by the
  leg length ratio (1.09) so her shoes stay on the ground, other position tracks are dropped (they would give her Jack's bone lengths), and
  bones without a track keep Jack's rest rotation. The Walk and Run clips were cut from a Lena file, so their hip height is kept as it is.
  The hip track also pulls her from the 10 m offset to the actor's position. Idle starts at full weight on the first frame (no fade from the
  file's own pose).
- **Where the file is found.** `HumanModel.ts` bundles any file called `running`, `female` or `lena` (`.glb` preferred over `.gltf`) in any
  folder under `src/assets/models/character/` (`import.meta.glob`, nothing else in that folder is bundled). Upload a new female model with
  `model-uploads/character/<name>.zip`, or replace the file; keep one of those file names.
- **Fallback.** If the file is missing or fails to load, a female actor is the male model: nothing breaks, tests skip the female tests.
- **Kinds.** `kind: 'human_3d_f'` = Lena as she is (Mia); `'human_3d_f2'` = Lena in a plum blouse and navy trousers (Teacher Rose). Both are
  built by `createMob` (`Mobs.ts`), so `StoryDirector.ts` is untouched. The odd pedestrians of the City are women too (`CityBuilder.ts`:
  `createHumanModel({ model: 'female', look: { top } })`, a different top each).
- **Memory.** Lena's Body texture is 2048 x 2048, the others 1024 or 512. Every woman shares one copy; the male and the female models are
  freed separately when their last actor goes.

## Release note

Check the licence of the model (and of its Jack textures) before publishing to Google Play, the same way the
Minecraft assets are covered by the "Release replacement checklist" in `README.md`.

## Tests

`tests/humanModel.test.ts` parses the real `character_animated.gltf` (textures dropped, Node has no image decoder) and checks
the rig, the 12 clips, height and facing, Idle / Walk / Run selection, the walk cycle, wave, the three attacks, defend, jump vs
kerb, Death / revive, the per-actor colour look and clean disposal.

## Extra locomotion clips (Prisma 3D, `New_Project_3`)

`character_animated.glb` also carries 5 clips cut from the Prisma timeline and retargeted onto Jack (in place, one gait cycle each):
Stroll (~0.7 m/s), Walk_Natural (~1.4), Jog (~2.4), Run_InPlace (0 m/s, not used by the code yet) and Sprint (~5.5).
While moving, `pickBase` plays the clip whose authored speed is closest to the real one: Stroll 0.7, Walk 1.5, Jog 2.4, Run 4.5 m/s
(playback speed scaled to the ground speed); sprinting plays Sprint. Files without these clips fall back to Walk / Run.

## Walking and running in the City (gameplay)

The joystick strength is the speed (`StoryDirector.moveHero`: 3.6 m/s x `walkMul` x stick, free roam `walkMul` = 1.25, so a full stick = 4.5 m/s). `HumanModel.pickBase` picks the clip closest to the real speed: a light push = **Stroll** (0.7 m/s), then **Walk** (1.5), **Jog** (2.4), full stick = **Run** (4.5), with the playback speed matched so the feet do not slide.
The **RUN** button (bottom right, next to JUMP; keyboard R) toggles sprinting (`CityDirector.setSprint`): 1.6x speed (7.2 m/s) and the **Sprint** clip. The director passes `sprintActive()` to the body each frame (before this it always passed `false`, so the Sprint clip never played). RUN has no effect in a car or helicopter or during a fight.

## Character switch (Jay / Lena / Lena beach)

The player has three looks: the male **Jay**, the female **Lena**, and **Lena (beach)** (a floral bikini; model `src/assets/models/character/female_bikini_pack/waiting_bikini.gltf`, same rig as Lena, found by file name `waiting_bikini` / `bikini`, `.gltf` or `.glb`). The button under the clock (City, on foot) cycles Jay -> Lena -> Lena (beach) -> Jay: the hero's body is swapped in place (`StoryDirector.setHeroModel`, same position, facing and size). The choice is saved in the browser (`src/story/heroChoice.ts`, key `mystic-maze.hero-model`) and used when the next game starts. Her walk / run clips are Jack's, retargeted. Mob kind: `human_3d_f3`. If a female file is missing the body falls back (beach -> Lena -> Jack). Test: `tests/heroChoice.test.ts`.
