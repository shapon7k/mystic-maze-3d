# Level 6 — The Crystal Cavern (The Lost Princess, episode `lp6`)

Scene `crystal`. Builder `src/story/CrystalBuilder.ts`, coordinates `src/story/crystalLayout.ts`, story `src/story/episodeLP6.ts`, tests `tests/crystal.test.ts`.
x east, z south, bounds ±42. Level 6 used to share the old interior castle map; it now has its own map. The old `castle` scene is still in the code (CastleBuilder.ts) but no episode uses it.

| Zone | Where | Contents |
|---|---|---|
| Plaza (surface, open sky) | z 25..41 | stone-brick paving, broken pillars, gate (z 41.2) with props `gate` / `gateOpen`; the Ending is played here |
| Cave mouth + tunnel | z 25..11 | deepslate tunnel, soul torches; hero (0,13), Lily (-1.6,14) |
| Crystal Cavern | x ±11, z 10..-28 | obsidian pillars with soul torches, lava moats along both walls (blocked), Crystal dais |
| Magic Crystal | (0,-14) | prop `crystal` (floats and turns), purple light |
| Magic Seals | radius 5.2 around the crystal | `bseal1` front (0,-8.8), `bseal2` (-4.5,-16.6), `bseal3` (4.5,-16.6) |
| Barrier | ±3.5 around the crystal | prop `barrier`, collider only while visible |

Mission: enter the cavern → Phase 1 dodge the bolts (east / west) → Phase 2 destroy the 3 Seals → Phase 3 final strike → Malgrath falls → time moves to dawn → the Ending on the plaza (gate opens, the King and villagers arrive).
Lights: 1 purple (crystal), 4 cold blue, 2 lava orange. No Cheat Blocks (`noCheats`). Fights are scripted. Replace Minecraft assets before any public release (Docs/assets-pack/README.md).
