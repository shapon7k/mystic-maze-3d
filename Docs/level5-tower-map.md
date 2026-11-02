# Level 5 – Rescue the Princess (Map 5: Malgrath's Tower, interior)

Scene kind `tower`, night. Files: `src/story/towerLayout.ts` (coordinates), `src/story/TowerBuilder.ts`, `src/story/episodeLP5.ts`,
`tests/tower.test.ts`. Level 6 keeps the old interior castle (`CastleBuilder.ts`, scene `castle`). Deterministic, no external URLs.
Axes: x east, z south, bounds ±42. No ceiling, so crane shots can look in.

```
z  41  tower door (gap |x|<2) + porch        spawn (0, 41.5)
  40..28   ENTRANCE HALL: 6 pillars with torches, banners, purple carpet
  27.5     doorway to the corridor (x -5..5)
  27..1    LIBRARY (west)  chest 1 (-26.5, 3)     ARMORY (east)  chest 2 (26.5, 25)
   0       wing dividers
  -1..-21  STOREROOM (west, decoration)           CRYPT (east)   chest 3 (26.5, -18.5)
  -22      doorway to the cell block
  -22..-33 cell block: cell x -4..4 behind an iron door at (0,-27), Lily (0,-30.5), three rune slots on its front wall
```
Doorways: corridor walls have gaps at z 13..16 (Library / Armory) and z -10..-7 (Storeroom / Crypt).

Props: `cellDoor` (collider only while visible), `slot1-3`, `slotLit1-3`, `chest1-3` / `chest1Open-3Open`.
Mission: enter the tower → open chests in the Library, Armory and Crypt (a Magic Rune comes out of each) → place the runes at the cell door → the door opens → Lily is freed → Level Complete.
Lighting: wall torches (stick + flame, merged mesh) in the hall, corridor and every room; 7 warm point lights.
Limits: scripted story (no real combat), rooms are fixed furniture only, primitive shapes + existing tiles.
