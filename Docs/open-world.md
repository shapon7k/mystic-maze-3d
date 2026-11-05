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
