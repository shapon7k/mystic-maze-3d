> **Legacy design note.** This describes the Minecraft-style `realm` of the old story mode (branch `minecraft-story`). `main` has no Minecraft assets or Minecraft-themed vehicles; only the general rules (free roam, optional side activities, no gore) still apply.

# Open world: The Emerald Realm (episode `realm`, scene `realm`)

Minecraft-style generated terrain, still ONE bounded map (no infinite world, no block breaking).

- **Generator** `src/story/worldgen.ts` (pure, seeded): 6 x 6 chunks of 16 x 16 blocks (96 x 96 m). Value-noise hills, a lake, sand shores, stone and snow peaks, trees,
  flat building sites for the landmarks. Neighbouring columns differ by at most 1 block, so everything is walkable by auto-stepping.
- **Chunk border**: a one-block ring of tall bedrock (26 m) closes the world, with a yellow pole at every chunk corner and a glowing rim. It cannot be crossed.
- **Layout** `src/story/realmLayout.ts` (seed, sites, goals, mobs). Change the seed for a different world; sites and tests keep it valid.
- **Builder** `src/story/RealmBuilder.ts`: one merged mesh per texture with only the visible faces; trees, spawn campfire, lookout banner, lake camp, ruined tower.
  `Village.blockedAt` stops actors at lake / border / a step over 1 block; the camera stays above the terrain.
- **Story**: beat `explore` ({objective, goals, foes, aggro}) - the player roams, goals can be done in any order, a mob that notices the hero starts a real-time fight
  (Combat.ts), then the player is back in the open world. ATTACK / DODGE / weapon buttons are on screen all the time; health regenerates slowly while roaming.
- Tests: `tests/realm.test.ts` (determinism, border, slopes, reachability of every goal and mob).

---

# Open world RULES: free play, GTA 6 style

Design rules for the Emerald Realm and any future open-world episode. Status: **rules only, not implemented yet** (the current `explore` beat covers
free roaming and goals in any order). Keep the Minecraft look and a family-friendly tone: no real-world crime, no gore. "GTA style" here means freedom of play, not content.

## 1. Free roam (core rule)
1. The player may go anywhere inside the border from the first second. No invisible walls, no forced path, no timer pushing the story.
2. Goals (main story) are never locked in order. Any goal can be done first, skipped, or left for later.
3. The story never ends the session by itself: after the last main goal the world stays open ("post-game"), side activities keep working.
4. Death is never a hard fail: the hero wakes at the last campfire (respawn point) with full health and keeps all progress and items. Optional small coin loss, never story loss.
5. A map / compass always shows the border, discovered sites, active goals and the hero. Unvisited sites show as "?" until found.
6. Save is automatic (position, health, items, goals, threat level, vehicle, time of day). No manual "game over" screen.

## 2. Side activities (always optional)
1. Each site (lake camp, ruined tower, lookout, spawn campfire) may offer 1 to 2 side activities, e.g. treasure chest hunt, mob camp clearing, fishing at the lake, race checkpoints, escort a villager, collect rare blocks.
2. Side activities give small rewards only (coins, items, health, a new vehicle skin). They never block a main goal and never gate the ending.
3. Every side activity is repeatable or clearly marked "done"; a done activity must not respawn a reward.
4. A new side activity needs: id, site, objective text, reward, repeat rule, and a reachability test (see Tests).

## 3. Threat level (the "wanted level", Minecraft version)
1. Threat level is 0 to 5 stars. It rises when the hero attacks peaceful villagers' property or animals, or starts fights with neutral mobs. Fighting hostile mobs never raises it.
2. Each star sends a stronger hostile patrol after the hero (1 star: a single pillager; 3: a group with a vindicator; 5: a raid with an evoker). Reuse existing mob kinds (`pillager`, `vindicator`, `evoker`); do not add gore or real police.
3. Patrols use the real-time fight system (`Combat.ts`) and the normal `aggro` rules, but they keep hunting the hero until the threat is lost.
4. Lose the threat by: leaving the patrol's sight for about 20 s, hiding in the lake, entering a safe site (campfire or village), or defeating the patrol.
5. Threat level decays by 1 star per minute out of sight. It resets to 0 on respawn.
6. The current stars are always visible on the HUD; the screen edge pulses red when a patrol is near.

## 4. Vehicles
1. Vehicles are Minecraft-themed (minecart on rails, boat on the lake, horse, pig with saddle, later a cart). No real-car branding.
2. Enter and exit with one button (hold to swap seat). Anyone can use any free vehicle.
3. Vehicles obey the same ground rules as the hero: `Village.blockedAt` rules (lake, border, step over 1 block) apply. A boat only moves on water, a minecart only on its rails, a horse over auto-stepping terrain.
4. A vehicle is never required for a main goal; every goal stays reachable on foot (test must prove this).
5. Vehicles have simple health. A wrecked vehicle disappears and respawns at its home spot after a few minutes. Hitting peaceful villagers is blocked or raises the threat level (rule 3.1), never kills them.
6. The camera stays above the terrain and out of walls while driving, same as on foot.

## 5. NPC life (the world lives without the hero)
1. Villagers and animals follow a simple daily routine tied to the world clock (morning: work, noon: wander, evening: go home, night: sleep or stay near campfires).
2. Hostile mobs spawn at night and in dark spots only, and in limited numbers per chunk (cap per chunk, no endless spawning).
3. NPCs react to the hero: greet when near, flee from fights, call a patrol when the threat level rises.
4. Some villagers give small tips or side activities when talked to. Dialogue is short; it never blocks movement for long.
5. Day and night cycle runs continuously; the moon rules in `Moon.ts` still apply (visible 18:00 to 06:00).
6. NPC counts are capped so the game runs smoothly on a phone (Android, Capacitor). Merge meshes, keep draw calls low.

## 6. Technical rules
1. Still deterministic: same seed gives the same world. Randomness for patrols, spawns and side-activity rewards uses a seeded generator so tests can replay it.
2. Keep one bounded map (96 x 96 m) unless a doc update says otherwise. Do not add block breaking or infinite chunks.
3. New code goes next to the existing files (`src/story/`), data-driven like episodes: sites in `realmLayout.ts`, activities and patrol tables as plain data, behaviour in a small builder or director module.
4. Logic that decides rules (threat gain/decay, patrol size, respawn, reward once) must be pure functions so they can be unit tested without three.js.

## 7. Tests (required when implemented)
- `tests/realm.test.ts` (existing): determinism, border, slopes, reachability of every goal and mob.
- Add: every side activity reachable on foot; every main goal reachable without any vehicle; vehicle paths stay inside the border and off water/walls rules;
  threat level gain, decay and reset; patrol size per star; respawn keeps progress; rewards are given once; NPC and mob caps hold.
- Run `bun install && bun run test` on a real machine before trusting results (sandbox has no `node_modules`).

## Propeller plane

`src/assets/city/plane/airplane.glb`: a blue propeller biplane designed in Prisma 3D (`New_Project_4`), optimised for the phone
(about 18k triangles, 512 px textures, 2 MB; the original was 11 MB / 60k triangles), 9.5 m long, 12 m wingspan, nose toward +Z like
the other glTF models, wheels on y = 0, a `Propeller` node that spins about the nose axis. Check the licence of the original model
before publishing to Google Play.

It stands beside the helipad (`PLANE` in CityBuilder.ts, nose toward +X so that it can taxi out onto the avenue at z = 0; the
minimap shows a plane icon). Walk up to it and press the interact button, like the helicopter. It uses the same flying HUD
(joystick + UP / DOWN / LAND) but flies like a plane (`StoryDirector.beginDrive`, `PLANE_*` constants):

- The joystick is the throttle (up = faster, down = brake). On the ground it builds up speed (no reverse) and steers like a car.
- UP climbs only above the take-off speed (24 m/s, "Too slow to take off" toast otherwise). In the air it never drops below the
  stall speed (20 m/s), and below it the plane sinks ("Stall!").
- With no button it holds its height; DOWN descends; LAND glides it down (6 m/s), it rolls out and stops. Getting out needs the plane
  on the ground and stopped. Banking, nose pitch and the propeller follow the controls; the camera follows the height (CityDirector).
- Below 14 m the plane is blocked by buildings (radius 2.2 m), above it flies over the rooftops. Ceiling 90 m.
