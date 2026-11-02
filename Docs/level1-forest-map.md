# Level 1 – The Forgotten Forest (Map 1)

Scene kind `forest`. Files: `src/story/forestLayout.ts` (all coordinates), `src/story/ForestBuilder.ts` (geometry, props, colliders),
`src/story/episodeLP1.ts` (mission script), `tests/forest.test.ts` (reachability tests).
Rule: map code and mission code share only `forestLayout.ts`. Everything is deterministic (seeded `rng`), no external URLs.

Axes: x east, z south. Walkable bounds ±42 (84 m square, one bounded chunk).

## Layout (south → north)

```
z  42 ┌──────────────────────────────────────────┐
      │      SPAWN clearing (0,38)  King (2.6,35)│
  30  │            signpost, lanterns, waystone  │
  26  │              ENTRANCE log arch (0,26)    │
  16  │  Sword clearing (-10,16.5) ── path ──╮   │
      │   └─ trail ─ CAVE (x-35..-23, z10..18)   │
   0  │                 GOBLIN CAMP (6,-2)       │
      │         3 tents, crates, barrels, fire   │
 -15  │ ═══════ RIVER z -15..-21 ═══ bridge x=0 ═│
 -31  │            GUARDIAN ARENA r8 (0,-31)     │
      │  Key altar (-5.6,-35.4)                  │
 -40  │     EXIT gate between two towers + beacon│
 -42  └──────────────────────────────────────────┘
```

## Key locations

| What | Position (x, z) |
|---|---|
| Player spawn | (0, 38) |
| King (intro only) | (2.6, 35) |
| Forest entrance (objective 1) | (0, 24) |
| Wooden Sword (on stump) | pickup (-8.4, 16.6), stump (-11, 17.4) |
| Supply Cave mouth / chest | mouth (-22.5, 14), chest (-31.4, 14) |
| Health Potion | pickup (-29.4, 14) |
| Goblin spawns | g1 (9.5, 2.5), g2 (9, -6.5), g3 (0, -6.5) |
| Fight spots | g1 (7, 3.4), g2 (7.2, -5.6), g3 (2.4, -6.8) |
| River / bridge | z -21..-15, bridge column x ±1.8, gap z -19.8..-16.2 |
| Guardian spawn (fixed) | (0, -32), arena centre (0, -31) |
| Ancient Key altar | (-5.6, -35.4), pickup (-3.8, -34.4) |
| Exit gate / landmark | gate (0, -40), pickup (0, -38.4), beacon pole 20 m tall, cyan light |

## Props (toggled by `prop` beats; colliders follow visibility)

`woodSword` (shown) · `potion` (shown) · `bridgeBroken` (shown, blocks the gap) · `bridge` (hidden) ·
`key` (hidden until Guardian falls) · `gate` (shown, blocks exit) · `gateOpen` (hidden).

## Mission progression (episodeLP1.ts)

1. Explore: reach the entrance. 2. Wooden Sword. 3. Hidden Supply Cave → Health Potion.
4. Defeat 3 Goblins (scripted fights). 5. Reach the bridge → it is repaired → cross.
6. Enter the arena, defeat the Forest Guardian (4 hits). 7. Collect the Ancient Key from the altar.
8. Reach the exit gate: it opens, `Level Complete!`.
The level ends only after the Key is given and the exit target is reached; reaching the Guardian alone does nothing.

## Performance / safety

- ~60 interior trees (`leafCanopy`) + cheap 3-box ring trees at the edge; static geometry is merged per texture/material.
- Only 3 point lights (campfire, arena, beacon); per-frame work: flicker, key/potion bob, gated-collider sync.
- Decoration never grows inside path, clearings, camp, cave yard, bridge approaches, arena or gate zones (`blocked()` in ForestBuilder).
- `dispose()` frees geometries, materials, textures and the key model; no module-level mutable state, so reloads never duplicate.

## Limitations

- The game has no real-time combat/enemy AI: fights, the Guardian "pattern" and the Health Potion are scripted beats (design rule: story mode, everything scripted). The potion is a pickup/toast, not a usable inventory item.
- Wooden Sword/potion/key use primitive shapes or the existing key item model; no new image assets.
