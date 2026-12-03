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
- `createHumanModel({ look, standIn })`: `look` = `{ top, bottom, hair }` colours multiplied into the shirt + jacket, trousers
  and hair textures (each actor gets its own material copies; skin, eyes and shoes never change). `standIn: false` hides the
  blocky stand-in while the glTF loads, for crowd NPCs.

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
