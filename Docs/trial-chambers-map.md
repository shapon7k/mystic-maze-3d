# Trial Chambers — map and story (Minecraft Basics, episode 12)

Scene `trial` (underground, ceiling 6, one bounded block of rooms). Builder `src/story/TrialBuilder.ts`, coordinates `src/story/trialLayout.ts`, story `src/story/episodeTrial.ts`, tests `tests/trial.test.ts`.
x east, z south, bounds ±42. Tuff brick walls with oxidized copper bands, copper pillars, copper bulbs, real trial spawner and vault tiles.

| Zone | z range | Contents |
|---|---|---|
| C1 entry corridor | 41..26 | spawn (0,39), Kiko (1.6,37) |
| door1 | 25.5 | copper door prop `door1` / `door1Open` |
| Room A (zombie trial) | 25..7 | Trial Spawner (0,16), Vault 1 (9.3,16) in the east wall |
| door2 | 6.5 | `door2` / `door2Open` |
| C2 corridor | 6..-5 | open doorway into Room B |
| Room B (ominous trial) | -6..-24 | Ominous Trial Spawner (0,-15), lights turn blue |
| door3 | -24.5 | `door3` / `door3Open` |
| Vault chamber | -25..-38 | Ominous Vault (0,-36.6) |

Props: `spawnerA|B` (idle) / `…On` (active) / `…Eject` (key floating), `vault1|2` / `…Open`. Door colliders exist only while the door is visible.

## Story
Kiko and the hero find the Chambers. Trial A: 2 waves of zombies (2 + 3) → Trial Key → Vault 1 → Golden Apple. Trial B (ominous): Bogged skeletons (shoot from range) + zombies → Ominous Trial Key → Ominous Vault → Heavy Core. Keys come from the spawners, rewards from the vaults (no plain chests here).
Fights are scripted (hit/defend animations, arrows from skeleton-type ids starting `sk`). The Breeze is not in the game yet (it needs its own model), so the ominous trial uses Bogged.
Bogged skin: `src/assets/mobs/bogged.png` = Minecraft bogged + overlay on a 64x64 layout. Replace Minecraft assets before any public release (Docs/assets-pack/README.md).
