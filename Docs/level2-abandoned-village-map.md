# Level 2 – The Abandoned Village (Map 2)

Scene kind `abandoned`, dusk. Files: `src/story/abandonedLayout.ts` (all coordinates), `src/story/AbandonedVillageBuilder.ts`
(geometry, props, colliders), `src/story/episodeLP2.ts` (mission script), `tests/abandoned.test.ts` (reachability tests).
Map code and mission code share only `abandonedLayout.ts`. Deterministic (seeded `rng`), no external URLs.
Axes: x east, z south, walkable bounds ±42 (one bounded 84 m chunk).

```
z  42 ┌────────────────────────────────────────────┐
      │      spawn (0,40), dead trees, broken fence│
  27  │        crooked entrance arch (0,27)        │
  18  │  houses W (-18..-10)    houses E (10..18)  │
   4  │         plaza + dry well (4,3), monsters   │
  -3  │  soldier (-12,-2.8)       market shed 11..17│
      │  + camp-fire              chest (11.6,-3)  │
 -20  │  chapel ruin (-24,-24)    graveyard (24,-20)│
 -26  │       MAP SQUARE (0,-26), watchtower (-9,-27)│
 -29  │       chest: secret Map + Steel Sword      │
 -36  │   NORTH GATE + tall lantern pole (exit)    │
 -42  └────────────────────────────────────────────┘
```

| What | Position (x, z) |
|---|---|
| Spawn | (0, 40) |
| Entrance objective | (0, 22) |
| Wounded soldier / target | (-12, -2.8) / (-9.6, -1.8) |
| Monster spawns | z1 (5, 9), z2 (-6, 6), sk1 (-3, -2) |
| Potion chest / target | (11.6, -3) / (9.5, -3) |
| Map chest / target | (0, -29.4) / (0, -26.8) |
| North gate exit | (0, -35), beyond (0, -38.5) |

Props: `chest1`/`chest1Open` (Health Potion), `chest2`/`chest2Open` (Map + Steel Sword). Every pickup comes out of a chest (it opens, sound, toast).

Mission: enter village → find the soldier → defeat 2 zombies + skeleton (scripted) → open the potion chest → open the Map chest (Map, Steel Sword) → leave through the north gate → Level Complete.

Lighting: ruined, withered colours; torches (stick + flame, merged mesh) on lamp posts at the entrance, arch, street and gate; 5 warm point lights in total. Decoration never grows on the street, plaza, map square, houses, shed or gate zones.

Limits: no real combat system (fights are scripted beats); houses are walk-around ruins (doorways open, tables are solid), not enterable rooms with objectives; only primitive shapes and existing tiles.
