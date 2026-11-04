# Secret of the Desert Temple — map and story (Minecraft Basics, episode 13)

Scene `temple` (dusk, desert). Builder `src/story/TempleBuilder.ts`, coordinates `src/story/templeLayout.ts`, story `src/story/episodeTemple.ts`, tests `tests/temple.test.ts`.
x east, z south, bounds ±42. Sandstone pyramid (stepped roof, two front towers, chiseled bands), orange/blue terracotta floor, cacti and red sandstone rocks outside, 5 warm lights, wall torches.

| Zone | Where | Contents |
|---|---|---|
| Dune trail | (0,41) → (0,8) | spawn (0,39), cacti, rocks |
| Entrance | z 4 | doorway ±1.75, 2 Husks outside |
| Hall | x ±4, z 3..-10 | pillars with torches, terracotta runner |
| West room | x -10..-4.6 | chest1 (-9.4,-1): Temple Key |
| East room | x 4.6..10 | 2 Husks, chest2 (9.4,-1): Health Potion |
| Vault door | z -10.3 | props `vaultDoor` / `vaultDoorOpen` (collider only while visible) |
| Treasure chamber | x ±6, z -11..-18 | pressure plate (0,-14), chest3 Diamond, chest4 Golden Apple, chest5 Ender Pearl |

## Story
Kiko warns about pressure plates. Husks at the door → west chest (key) → east room ambush → vault door → three treasure chests → Kiko steps on the plate (TNT props appear and tremble) → the hero runs to the exit → scripted blast (`blast` prop, fire-ball sounds) → ending. Every pickup comes out of a chest; fights and the explosion are scripted (nothing is destroyed, the temple stays as it is).
New mob kind `husk` (Minecraft husk skin, zombie rig). Replace Minecraft assets before any public release (Docs/assets-pack/README.md).
