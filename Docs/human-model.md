# Realistic human model (City Courier)

`Docs/humans.gltf` is a rigged, textured human ("Jack", exported by Prisma3D Pro). The City Courier map
(`episodeCity.ts`, scene `city`) uses it for the hero **Jay**. Every other map keeps the blocky skins.

## How it is wired

- `ActorDef.kind = 'human_3d'` (new `MobKind`, `types.ts`). `StoryDirector` already builds `isQuadMob(kind)` actors with
  `createMob(kind)`, and `Mobs.ts` now returns `createHumanModel()` for `'human_3d'`. `StoryDirector.ts` itself is untouched.
- `src/story/HumanModel.ts` implements the same `Body` interface as `PlayerCharacter` (walk, idle, wave / cheer / dance emotes,
  attack, defend, facing), so beats like `walk`, `anim`, `face`, `control` and `drive` work without changes.
- Only `episodeCity.ts` sets `kind: 'human_3d'` (on `hero`). A test in `tests/city.test.ts` keeps it that way.
- To give another actor the same body: add `kind: 'human_3d'` to that actor. Note there is a single model (a man), so it
  would look like Jay; the textures are not tinted per actor.

## About the file

- 9 skinned meshes (body, trousers, shirt, 2 shoes, jacket, hair, eyes, eyebrows), 31 bones, 512 x 512 PNG textures, **no animation clips**.
- About 5.4 MB because the buffers and textures are embedded as base64 data URIs. It is imported with `?url`, so Vite copies it
  to `dist/assets` and it is fetched once, the first time a human_3d actor is created.
- The rest pose is an **A-pose** (arms about 57 degrees below horizontal). `HumanModel.ts` lowers the arms a little further
  (`ARM_REST_DROP`) for the standing pose and raises them (`ARM_UP`) for waving / cheering.
- The model faces +Z, its right side is -X, and it is about 1.84 m tall: the same convention and size as the blocky characters.
- Animation is procedural. Poses are written in character space and converted to each bone's local rotation every frame
  (`HumanModel.pose()`), because the bone axes are Blender-style and not aligned with the world axes.

## Behaviour worth knowing

- While the glTF loads (or if it fails to load) a blocky `PlayerCharacter` stands in, so Jay is never missing.
- Materials are made matte (the file ships roughness 0) and alpha-tested (the texture atlas has transparent padding).
- The shared geometry and textures are freed when the last human_3d actor is disposed (leaving the episode).
- `drive` beat: the hero is scaled to ~0 while he rides in the car, exactly like the blocky hero.

## Release note

Check the licence of `humans.gltf` (and of its Jack textures) before publishing to Google Play, the same way the
Minecraft assets are covered by the "Release replacement checklist" in `README.md`.

## Tests

`tests/humanModel.test.ts` parses the real `humans.gltf` (textures dropped, Node has no image decoder) and checks the
rig, height and facing, idle arms, walk cycle, wave / cheer / attack poses and clean disposal.
