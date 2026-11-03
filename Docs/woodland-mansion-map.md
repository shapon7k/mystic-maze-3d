# Raid on Woodland Mansion! — map (Minecraft Basics, episode 10)

Scene `mansion` (night, moon full). Builder: `src/story/MansionBuilder.ts`, coordinates: `src/story/mansionLayout.ts`, story: `src/story/episodeMansion.ts`, tests: `tests/mansion.test.ts`.
x east, z south, bounds ±42. One bounded chunk: dark-oak forest ring, a dirt trail, the mansion (x -21..21, z -25..12), one storey with a stepped dark-oak roof.

## Layout
| Zone | Where | Contents |
|---|---|---|
| Spawn / trail | (0,40) → (0,14) | dirt trail through dark oak trees, Kiko at (3.4,37) |
| Porch + front door | z 12.5 | lantern posts, double door prop `frontDoor` / `frontDoorOpen` |
| Great Hall | x ±6, z -12..12 | red carpet, log pillars with torches, Vindicators v1 (-3,-3), v2 (3,-3) |
| Library (west front) | x -21..-7, z 0..12 | shelves, table, **chest1** (-19.4,10.5): Iron Key |
| Dining room (east front) | x 7..21, z 0..12 | long table, **chest2** (19.4,10.5): Golden Apple |
| Armory / Kitchen | z -12..0 | racks, anvil / furnaces, barrels (decoration) |
| Barracks / Treasure room | z -25..-13 | beds / gold blocks (decoration) |
| Evoker's chamber | x ±6, z -25..-13 | iron door prop `evokerDoor` / `evokerDoorOpen`, Vindicator v3 (4,-17), Evoker (0,-20), **chest3** (-4,-23.6): Totem of Undying |

## Mission
Trail → front door → clear the hall (2 Vindicators) → library chest (Iron Key) → dining chest (Golden Apple) → unlock the Evoker's door → Vindicator + Evoker → Totem chest → end.
Every pickup comes out of a chest (closed prop hidden, open prop shown, toast "From the chest: …").

## Rules kept
Story mode only, everything scripted, no infinite world, no block breaking. Cheat blocks off (`noCheats`). 6 warm point lights + merged torch flames; torches on pillars and walls.

## Assets
Real Minecraft tiles: cobblestone, dark_oak_planks/log/leaves, birch_planks, red_wool, bookshelf, gold_block, furnace_front. Illager skins `src/assets/mobs/vindicator.png` and `evoker.png` are remaps of the player skin layout made by `tools/remap-illager-skin.py` (nose approximated, no arms-crossed pose). Replace Minecraft assets before any public release (see Docs/assets-pack/README.md).
