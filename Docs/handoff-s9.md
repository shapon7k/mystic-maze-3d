# Handoff S9: nature and set pieces (branch docs/city-map-plan)

Written by the S9 session. The progress table and the task ticks of `Docs/city-map-plan.md` were NOT edited (the whole file would have to be rewritten with
the tools of this session): please add this row and tick the tasks that are done below.

| Session | State |
|---|---|
| S9 | **Mostly done**: hills, forest, radio tower, lighthouse, beach props, buoys, port yards, military base. **Not done: the airport move** (see below). Nothing was run: no `npm`, no vitest, no tsc, no browser in this session. |

## What was added

- `src/world/terrain.ts`: `hillHeight(x, z)` (and `MOUNTAIN_RECT`, `HILL_PEAK` = 48, `HILL_EDGE` = 120, `HILL_ROAD_FLAT` = 12, `HILL_ROAD_BLEND` = 40,
  `HILL_COAST_FLAT` = 24). Only the Mountains district rises; it blends from the district border (120 m), from the coast (24 m flat, 50 m blend) and from
  every road (12 m flat, 40 m blend), so the mountain pass, every road and every lot stay exactly 0. `heightAt` = coast + water hollow + `hillHeight`.
  `terrain.ts` now imports `roadGraph` (no cycle: roadGraph does not import terrain).
- `src/story/islandGround.ts`: ground cells rise with the hills and are coloured by height (`hillColour`: green, olive, grey rock, pale peak); `groundHeight`
  adds `hillHeight`. The only place besides `terrain.heightAt` that knows ground heights (still the rule: keep the two in step).
- `src/world/nature.ts` (pure, deterministic): `treesInCell`, `radioTowerSite`, `lighthouseSite`, `beachProps`, `buoySites` (rules in the file header).
  `src/world/index.ts` also exports it.
- `src/story/islandProps.ts` (`PropBuilder`: boxes, cylinders, cones into one flat-shaded vertex-coloured geometry) and `src/story/IslandNature.ts`: one
  `InstancedMesh` per ground cell for the trees (built and freed with the cell), trunk colliders only within 28 m of the hero (pushed into and spliced out of
  `village.colliders`), the radio tower (blinking beacon), the lighthouse (pulsing lamp), the beach props and 6 bobbing buoys. Map markers: `radio`, `lighthouse`.
- `src/story/islandPortBasePlan.ts` (pure; renamed: it clashed with IslandPortBase.ts by case only) and `src/story/IslandPortBase.ts`: container stacks in every Port yard (clear of the warehouses and the shore, merged into
  collider runs), one static gantry crane per yard near the sea, and the military base (fence with a 10 m gate on the side nearest a road, hangar, barracks,
  watchtower). Map markers: `port`, `base`.
- `IslandBuilder.ts` wires it all in (`nature`, `portBase`: `buildCell` / `freeCell` / `focus` / `update` / `dispose`, `landmarks`).
- Tests: `tests/islandHills.test.ts`, `tests/islandNature.test.ts`, `tests/islandPortBase.test.ts`; the S2 ground-height test in `tests/islandSurface.test.ts` now
  adds `hillHeight` to the coast part. (Another session fixed the two S1 terrain tests for the hills: commit "S9 check".)

## What is NOT done

- **The airport move** (S9 task "AirportBuilder config moved to its place, flat and reserved"): the island still has no airport and the AI planes of the old
  city still fly over the old coordinates. Not started: needs `AirportBuilder.ts`, the AirTraffic code and the `CityDirector` aviation code read first.
- Mountains are not "undrivable": cars and the hero can climb them (`blockedAt` only knows the coast, the river and the lake). If wanted, add a slope rule.
- No LOD of the trees by distance (the whole 7 x 7 window is drawn; about 25 trees per cell at most, one instanced draw call per cell).
- Nothing was looked at on a screen: colours, the size of the crane and the base buildings, the tree line (34 m) and the hill shape are first guesses.

## Traps for the next session

- Each of these tests uses real data and was only written, never run: the thresholds (tree count > 150, umbrellas >= 3, hills top > 8 m, port containers > 20,
  `walls.length === 5`) are guesses from the rules, not from numbers seen. If one fails, look at the number first.
- `islandPortBasePlan.ts` finds the base gate by `nearestRoad` to the middle of each fence side: if the base road comes in elsewhere the gate may be on the wrong side.
- `IslandNature` pushes its permanent colliders (tower, lighthouse, lifeguard hut) into `village.colliders` at build time, so exact collider counts in other
  tests may need `>=`.
- A first version of `IslandPortBase.ts` was pushed truncated (syntax error) and fixed in the next commit; always read the pushed file back.
