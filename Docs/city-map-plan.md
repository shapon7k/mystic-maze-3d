# City Map Plan: from the flat grid to a GTA-style island

> **সারসংক্ষেপ (বাংলায়):** রেফারেন্স ছবির মতো একটা দ্বীপ-শহর বানাতে কাজটা সাত ধাপে ভাগ করা হয়েছে, আপনার ক্রম মেনে:
> **১. সমতল ভূমি (দ্বীপ, সমুদ্র, সৈকত) → ২. রাস্তা → ৩. সেতু → ৪. ভবনের জন্য জায়গা (lot) রাখা → ৫. ভবন বসানো →** ৬. প্রকৃতি ও বিশেষ এলাকা (পাহাড়, বন, বিমানবন্দর, বন্দর) → ৭. পুরো পর্দার 2D মানচিত্র।
> মূল নিয়ম: **একটাই "WorldPlan" তথ্য-ফাইল** থেকে 3D শহর, মিনিম্যাপ আর বড় মানচিত্র তিনটাই আঁকা হবে। তাহলে মানচিত্র আর শহর কখনো আলাদা হয়ে যাবে না। প্রতিটা ধাপ আলাদা branch ও আলাদা test সহ, আর আগের শহর প্রতি ধাপে চালু থাকবে।

> **১০টা session এ ভাগ (নতুন, section 9):** একটা Claude session এ পুরো কাজ হবে না, তাই কাজটা ১০টা আলাদা session (S1 থেকে S10) এ ভাগ করা হয়েছে। প্রতিটা session: নিজের branch, নিজের ফাইল, শেষ হওয়ার শর্ত, আর পরের session এর জন্য "Handoff" নোট। আগে **data** (S1, S3, S7: কোনো ছবি ছাড়া, পুরো test করা যায়), তারপর **আঁকা** (S2, S4, S5, S6, S8, S9), সবশেষে **2D map ও শেষ জোড়া** (S10)। কয়েকটা session একসঙ্গে চালানো যায় (S2 ও S3; S4 ও S7; তারপর S5, S6, S8, S9)। শুরুর prompt, ফাইলের মালিকানা, progress table সব section 9 এ।

Reference: the GTA-style island map, saved in the repo as **`Docs/images/city-map-reference.png`** (supplied by the owner as a layout reference only; it is NOT used in the game and none of its art or labels are copied: the game draws its own map from data). ![reference map](images/city-map-reference.png)

The map shows (island, sea, beaches, mountains and forest, a river, a lake, downtown grid, industrial area, port, airport, military base, ring roads, bridges, a small lighthouse island).

This file is a PLAN. Nothing in it is built yet. Each phase ends with something you can run and look at. **Section 9 splits the work into 10 sessions** (one Claude chat each) with a progress table.

---

## 1. Where we are now (facts from the code)

| Area | Now | File |
| --- | --- | --- |
| Shape | A flat square: 15 x 15 cells, a cell is 40 m, roads 10 m wide, walkable bounds +-288 m, a wall at the edge | `CityBuilder.ts` (`CITY`) |
| Streaming | Only the 7 x 7 cells around the player are built (`viewCells: 3`); far ones are freed | `CityBuilder.ts` (`focus`) |
| Ground height | Roads 0, sidewalks 0.14 m, airport 0.1 m, house floors; no hills, no water | `Village.heightAt` |
| Buildings | One merged mesh per cell from the Low Poly City Kit (`KitCity.ts`), AABB colliders; the sites (school, 4 places, garage, helipad, house, park ...) are fixed cells | `KitCity.ts`, `CITY_SITES`, `cityPlaces.ts` |
| Roads | An orthogonal grid of avenues; the minimap draws road and building rectangles | `Village.map` |
| Traffic / people | A pool of 12 cars that follows the player along the avenues; 12 citizens with a daily script | `CityBuilder.ts`, `npcLife.ts` |
| Cars and height | Cars drive at y = 0 (they do not follow `heightAt`); hero and camera do | `StoryDirector.beginDrive` |
| Blocking | Only axis-aligned boxes (`colliders`); `Village.blockedAt` exists for actors (lakes, cliffs) but cars ignore it | `StoryDirector` |
| Flying | Helicopter, plane, AI planes, airport model on the south edge | `AirportBuilder.ts` |
| Map | A small canvas minimap and a "tap to open the whole city" view inside the HUD; landmarks come from `Village.landmarks` | `StoryHUD.tsx` (`MiniMap`) |

**What this means for the island:**
1. Cars, traffic and citizens assume a grid. Curved ring roads and bridges need a road graph (Phase 2).
2. Cars do not follow the ground height. So: **drivable land stays flat**; hills and mountains are for walking and flying (or cars get a ground-follow change, see "Engine changes").
3. There is no water. The sea needs a water surface, a coast that blocks people AND cars, and a rule for falling in.
4. Colliders are axis-aligned boxes. Buildings stay axis-aligned (`yaw` in 90 degree steps), also on curved blocks.

---

## 2. The big idea: one WorldPlan, everything is drawn from it

A pure-data module (no three.js), built once from a seed and a few hand-drawn shapes:

```
src/world/
  worldPlan.ts     the WorldPlan type + the island definition (all numbers in metres)
  terrain.ts       island mask, coast distance, height at (x, z), zone at (x, z)   [pure]
  roadGraph.ts     nodes, edges (road class, width, bridge flag), nearest road     [pure]
  lots.ts          building lots per zone, no overlaps                              [pure]
  mapCoords.ts     world <-> map conversion (rotation, scale, bounds)               [pure]
```

Everything else reads it:

- the 3D ground, water, roads, bridges and buildings (builders, streamed by cell as now),
- traffic and citizens (they follow the road graph),
- the small minimap and the full-screen 2D map (they draw from the same data, so no hand-made PNG is needed and the map is always right),
- the tests (they check the data without a renderer: every place is on land, roads connect, lots do not overlap).

The old square city keeps working until the island is ready: the new world is a second `Village` builder chosen by a flag, and the old one is deleted at the end.

---

## 3. Size and layout (decision needed, recommended values)

> **Names:** the reference labels two districts "Richman" and "Vinewood". In the game and in the code they are called **Villa District** (zone id `villas`) and **Hilltop** (zone id `hills`), because the project uses original names only. The table below keeps the reference names in brackets.

The reference is far too large for a phone at real scale (its scale bar means about 15 km across). Plan: **keep the 40 m cell and make the island 1600 x 1120 m (40 x 28 cells)**, about 3 times the current city. The same 7 x 7 streaming window keeps the cost per frame the same.

Rough district positions taken from the reference image (x right, y down, 0..1) and the world position they give for 1600 x 1120 (centre of the map = 0, 0; `x = (nx - 0.5) * 1600`, `z = (ny - 0.5) * 1120`):

| District | Image (nx, ny) | World (x, z) m | Zone type |
| --- | --- | --- | --- |
| Downtown City (home, safe house, shops, hospital, police) | 0.50, 0.50 | 0, 0 | grid, high-rise |
| Industrial Area | 0.82, 0.50 | +510, 0 | grid, warehouses |
| Port | 0.25, 0.55 | -400, +56 | peninsula, containers |
| Airport | 0.27, 0.78 | -370, +314 | reserved, flat |
| Military Base | 0.60, 0.80 | +160, +336 | reserved, fenced |
| Villa District (Richman) | 0.33, 0.26 | -270, -270 | villas, curving streets |
| Hilltop (Vinewood) | 0.65, 0.20 | +240, -336 | hills, villas |
| Mountains | 0.52, 0.13 | +30, -414 | not drivable |
| Forest | north and west edge | ring around the hills | not drivable |
| Beach | 0.82, 0.78 | +510, +314 | sand, low |
| Lighthouse island | 0.94, 0.78 | +700, +314 | tiny, reached by boat / helicopter |
| Lake | 0.84, 0.28 | +540, -246 | water |
| River | x about 0.72, north to south | +350 | water, crossed by bridges |

Existing places move by changing their config only (`GARAGE`, `PLACES`, `HELI`, `AIRPORT`): the Player Home, Garage and Safe House go around Downtown west; the school, hospital, police station and clothing store stay in Downtown (they are already near the centre).

---

## 4. The phases (your order)

Every phase: its own branch (`feature/island-phase-N-...`), its own tests, the old city still playable, a screenshot for the PR.

### Phase 0: Foundations (small, 1 day)
- Create `src/world/` with the types and `mapCoords.ts` (the world-to-map formula: `mapX = (x - minX) / (maxX - minX) * W`, `mapY = (z - minZ) / (maxZ - minZ) * H`, plus rotation and zoom. **Convention decided in S1: north is -z** (as in the reference picture and the old city, where the airport is at the south edge, +z), so `mapY` grows with z. The formula in the original 2D-map task text used `maxZ - z`; that would put north at +z and is NOT used) and its tests (round trip, corners, rotation).
- Add `WorldPlan` with the island size only.
- A `?world=island` flag (default off).
- Test: the old city is untouched (all current tests pass).

### Phase 1: Plains surface
Goal: you can walk on a big flat island with a sea around it.
- **Island mask:** a closed polygon (about 40 points, hand-written from the reference shape) plus a few noise bumps for a natural coast. `terrain.ts` gives `isLand(x, z)`, `coastDistance(x, z)` and `zoneAt(x, z)`.
- **Ground:** one flat plane per streamed cell, coloured by zone (grass, sand on the beach band, asphalt/concrete under the city, dark grass in forest zones). Merged geometry, vertex colours, no textures.
- **Sea:** one big water plane around the camera (animated colour or a cheap normal shift), fog matching the horizon. The shallow band uses a lighter colour near the coast.
- **Coast rules:** the hero cannot walk into deep water (`blockedAt` with `coastDistance`), cars and traffic are stopped by coast colliders (boxes along the shore, built from the mask), planes and helicopters are free. If the hero is somehow in water: "You fell in" and a teleport to the nearest land (no swimming in version 1).
- **Height policy:** drivable zones are exactly flat. Gentle heights only in the Beach band (a small slope to the sea). Hills and mountains come in Phase 6.
- **Minimap:** reads `terrain.isLand` to draw the island (the sea is dark blue).
- **Tests:** every existing landmark and place is on land; `coastDistance` is monotonic across the shore; the start position is on land; no collider lies in the sea.

### Phase 2: Roads
Goal: the ring roads and avenues of the reference, and traffic that uses them.
- **Road graph:** nodes (intersections) and edges with a class: `avenue` (10 m, the downtown grid), `highway` (14 m, the ring road around Downtown and the coastal road), `street` (8 m, villas), `service` (6 m, port, airport, base). Each edge is a polyline with a few control points (curves are sampled every 4 m).
- **Hand layout, in this order:** (1) the Downtown grid, which is today's grid in the middle (kept on the 40 m cell so every existing site stays valid); (2) the Industrial grid (a smaller 40 m grid); (3) the big ring road around both; (4) the coastal road; (5) roads to the Port, Airport and Military Base; (6) winding streets for the Villa District and Hilltop; (7) mountain pass road.
- **Mesh:** one ribbon per edge, a lane marking strip, intersection patches, crosswalks at grid intersections only (as now). Merged per cell for streaming.
- **Traffic:** the pool of cars follows the road graph (random walk at intersections) instead of the "nearest avenue" trick; the braking rules for the hero and for other cars stay as they are.
- **Citizens:** their script positions (`npcLife.ts`) stay on sidewalks along the graph (offset from the edge); homes and workplaces get new coordinates from the lots (Phase 4).
- **Minimap and map:** draw the graph (class decides the width and colour).
- **Tests:** the graph is connected; no road is in the sea; no two roads cross without a node or a bridge; every place's entry ring is within 20 m of a road; the car pool never leaves the graph.

### Phase 3: Bridges
Goal: the river and the Port causeway can be crossed, and the ring road has an overpass.
- **Rivers and lake as data:** a river polyline with a width (a water ribbon below ground level) and a lake polygon.
- **Bridge edges:** a road edge flagged `bridge: { height, rampLength }`. The deck is a raised box with side rails (blocks the sides, not the road); ramps rise smoothly over 24 m.
- **Height under the player:** use the same mechanism the walk-in houses already use (`floors`: rectangles with a height) for walkers, plus the ground-follow change for cars (see "Engine changes"). Under a bridge the ground stays at 0 (the river or a road below).
- **Traffic on bridges:** the car pool follows the graph, so bridges work once cars follow the height.
- **Minimap:** bridges drawn lighter with an outline.
- **Tests:** a path exists across each river using only roads; the deck height at the ends equals the ground; walking and driving over the bridge keep y continuous (no jumps larger than 0.3 m per metre).

### Phase 4: Space for buildings (lots)
Goal: every place a building may stand is reserved BEFORE any building is placed.
- **Blocks:** the area between roads, minus a setback (sidewalk 5 m from the road edge). `lots.ts` cuts each block into lots by zone rules:
  - Downtown: 1 to 4 lots per block, high-rise.
  - Industrial: large lots, warehouses and a yard.
  - Villa District / Hilltop: small lots with a garden, facing the street.
  - Port: container yard and crane lots.
  - Airport and Military Base: ONE reserved lot each (their own builders fill it).
  - Parks, plazas and the school: named lots.
- **Lot data:** rectangle (axis-aligned), facing (0, 90, 180, 270 degrees), zone, optional `site` name, height range.
- **Debug view:** a toggle that draws every lot as a coloured rectangle on the ground and on the 2D map (so you can see the empty city before any building is placed).
- **Tests:** lots do not overlap each other, roads, bridges or the sea; every named site and every place has its lot; lot count and area per zone are inside the expected range.

### Phase 5: Place the buildings
- **Kit buildings** go into lots by zone and size (`KitCity.ts` already has `kitBlockPlan`; the new planner takes lots instead of cells). Colliders and minimap rectangles come from the lots.
- **Special buildings** keep their own builders: the school, the 4 places (`PlacesBuilder.ts`), the garage, the walk-in house, the airport, the port cranes, the military base.
- **Budget:** per streamed cell one merged mesh for buildings; windows by one shared texture; far cells are simpler (no props).
- **Tests:** no collider outside its lot; every lot is either filled or marked "park / empty"; per-cell triangle count under the budget (see section 5).

### Phase 6: Nature and set pieces
- **Hills and mountains:** a height function with a smooth blend from the flat plains; the hero and camera follow it (they already can); the zone is non-drivable (the road to Hilltop stays flat or has a graded ramp).
- **Forest:** instanced trees (one `InstancedMesh` per cell), thinned by distance; trunks have small colliders only near the player.
- **Beach, lighthouse island, port cranes, military fence, airport:** each is a small builder using the data from Phase 1 to 4.
- **Weather and sky:** already exist (rain, day and night).

### Phase 7: The full-screen 2D map (the UI task)
This is the task text you pasted, done after Phase 2 (roads exist) and updated when Phase 3 to 5 land.
- **Draw from the data:** a canvas renders sea, land, zone colours, roads (by class), bridges, buildings from the lots, and zone labels. It is drawn once into an offscreen canvas and re-used while panning (no per-frame redraw of the whole map).
- **Interface:** dark translucent overlay, pan (mouse and touch), zoom (wheel and pinch), compass N, legend, scale bar, close button and ESC, selected-place panel, waypoint set and remove.
- **Markers:** the player (arrow, live from the hero or the vehicle), places (`PLACES`), landmarks (`Village.landmarks`), mission points, helipad, waypoint. Icon categories as in the legend.
- **Integration:** open from the HUD map button (the minimap already opens a city view: replace it), waypoint shown on the minimap and as a beam in the world, missions from the mission system.
- **Branch:** `feature/threejs-gta-2d-world-map` as in your task; no push without permission.
- **Files (adapted to this project, no duplicates):** `src/map/` (`WorldMap.tsx` the React overlay, `mapController.ts` pan, zoom, waypoint state, `mapMarkers.ts` marker data from the game, `mapRender.ts` canvas drawing) and the pure `src/world/mapCoords.ts` from Phase 0. The current `MiniMap` in `StoryHUD.tsx` becomes a thin user of `mapRender.ts`.

---

## 5. Performance budget (phones)

| Item | Budget |
| --- | --- |
| Draw calls | under 120 in a normal view (merged meshes per cell: ground, roads, buildings, props) |
| Triangles on screen | under 400 000 |
| Streaming | 7 x 7 cells, at most 2 cells built per frame (as now); the road and lot data are precomputed once |
| Trees | instanced, only within 120 m |
| Water | one plane, no reflection |
| Map | the full map is a canvas drawn once; markers are DOM or canvas sprites updated at 10 Hz; the live player arrow only |
| Memory | no textures larger than 1024; the 2D map offscreen canvas at most 2048 x 1434 |

---

## 6. Engine changes the island needs (outside the world builders)

1. **Cars follow the ground height** (`StoryDirector.beginDrive`: `car.position.y = groundAt(cx, cz)`). Needed for bridges and for any gentle slope. Small change.
2. **Cars respect `blockedAt` and the coast** (the same hook the hero uses), so a car cannot drive into the sea. Small change.
3. **Traffic and citizens read the road graph** instead of the grid (`CityBuilder.placeCars`, `movePeds`, `npcLife.ts`). Medium change, done in Phase 2.
4. **A second `Village` builder** (`buildIsland`) chosen by the flag, with the same `Village` interface. No change to the interface is needed except an optional `groundAt` for vehicles.
5. **Save game:** positions are world coordinates, so saves from the old city may put the hero in the sea; when the island is switched on, old saves are reset to the start.

---

## 7. Decisions needed (recommended in bold)

1. **World size:** **1600 x 1120 m (40 x 28 cells)**, or 1000 x 700 (smaller, faster to finish), or 2400 x 1600 (bigger, heavier).
2. **Downtown stays on the 40 m grid:** **yes** (all current sites, traffic and tests stay valid); the curved roads only appear in the Villa District, Hilltop and the ring roads.
3. **Mountains:** **walk and fly only, not drivable** (cars stay on flat land); or full drivable hills (needs more engine work).
4. **Water:** **no swimming in version 1** (a splash and a teleport to the shore); swimming later.
5. **Port and military base:** **decoration plus the two big lots first**, gameplay later.
6. **Start of work:** **Phase 0 and Phase 1 together on one branch**, then a PR for you to try on the phone before Phase 2.

---

## 8. Order of work and branches

| # | Branch | Result you can see |
| --- | --- | --- |
| 0 + 1 | `feature/island-plains` | An island with a sea, a beach and flat grass; the hero walks, cars stop at the coast; the minimap shows the island |
| 2 | `feature/island-roads` | The ring road, avenues, traffic on the graph |
| 3 | `feature/island-bridges` | The river and a bridge you can drive over |
| 4 | `feature/island-lots` | A debug view with empty lots (no buildings yet) |
| 5 | `feature/island-buildings` | The buildings in the lots; the city looks full |
| 6 | `feature/island-nature` | Mountains, forest, beach, port, airport and base |
| 7 | `feature/threejs-gta-2d-world-map` | The full-screen map from the reference |

Each branch: tests first for the data, then the builder, then a short doc update (`README.md`, `AI_CONTEXT.md`, this file ticked off). Nothing is pushed to `main` without your OK.

(The seven phases above are re-cut into 10 sessions in section 9; the branch names there replace this table.)

---

## 9. Work split: 10 sessions (Claude "seasons")

One Claude session cannot finish the whole island, so the plan above is cut into **10 sessions**. Each session is a separate chat that starts with an empty
head: it reads this file and `AI_CONTEXT.md`, does ONE job, leaves the game green (old city still playable, `tsc`, `vitest`, `vite build` pass), and writes a
"Handoff" note for the next one. The cuts follow one rule: **data first, drawing second.** Pure-data sessions (S1, S3, S7) need no renderer, so they are cheap,
fully testable and can run in parallel with drawing sessions.

### 9.1 The 10 sessions at a glance

| # | Session | Phase | Size | Needs | Branch | You can see / run |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | Contracts + island data (pure) | 0 + 1a | M | none | `feature/island-s1-data` | A text/SVG plot of the island mask, zones, coast; all contracts typed |
| S2 | The island you can stand on (3D) | 1b | L | S1 | `feature/island-s2-surface` | `?world=island`: flat island, sea, beach; walk; cars stop at the coast |
| S3 | Road graph (pure data) | 2a | M | S1 | `feature/island-s3-roadgraph` | An SVG plot of every road; connectivity tests green |
| S4 | Roads in 3D + minimap | 2b | L | S2, S3 | `feature/island-s4-roads` | Ring road, avenues, curves, markings; minimap shows roads |
| S5 | Traffic and citizens on the graph | 2c | M | S4 | `feature/island-s5-traffic` | Cars follow the graph; cars follow height and respect the coast |
| S6 | River, lake, bridges | 3 | L | S4 | `feature/island-s6-bridges` | Water ribbon, a bridge you can walk and drive over |
| S7 | Building lots (pure data + debug view) | 4 | M | S3 (S1) | `feature/island-s7-lots` | Debug view of empty coloured lots; overlap tests green |
| S8 | Buildings in lots + special buildings moved | 5 | L | S4, S7 | `feature/island-s8-buildings` | The city looks full; school, places, garage, house on their lots |
| S9 | Nature and set pieces | 6 | L | S2, S4, S7 | `feature/island-s9-nature` | Mountains, forest, beach, port, airport, base, lighthouse island |
| S10 | Full-screen 2D map + final integration | 7 + end | L | S1, S3 (final: all) | `feature/threejs-gta-2d-world-map` | The map from the reference; old grid city removed; perf pass |

Size: S = under half a session, M = about one session, L = a full session that may need its "cut list" (9.4). Wave order and what may run in parallel:

```
wave A:  S1
wave B:  S2   S3                (parallel: S2 draws the ground, S3 only data)
wave C:  S4   S7                (parallel: S4 needs S2+S3, S7 needs S3 only)
wave D:  S5   S6   S8   S9      (parallel after S4 (+S7 for S8/S9); they touch different files, see 9.5)
wave E:  S10                    (can START after S4 with roads only, and adds layers as S6/S8/S9 land; finishes last)
```

### 9.2 Rules for EVERY session (copy into the start prompt)

1. Read `AI_CONTEXT.md`, this file (sections 1 to 8 and your session in 9.3), the Handoff notes of the sessions you depend on (9.6), and the latest `main`
   (`git fetch`; branch from `origin/main`, or from the branch of the session you depend on if it is not merged yet; say which in your Handoff).
2. Work only on your session's files (the "Owns" list). A change outside it needs a one-line reason in your Handoff.
3. **Leave it green:** `npx tsc --noEmit`, `npx vitest run`, `npx vite build` pass; with the flag off the old city plays exactly as before (all old tests unchanged).
4. **Write the data tests first** (pure functions need no renderer). A drawing session also takes one headless screenshot and looks at it.
5. Commit in checkpoints (a green commit after each task), so a session that runs out of room still leaves something usable. Tick the tasks in 9.3 and fill the
   progress table 9.7 in the same commit.
6. Obey the standing rules: no Minecraft assets (`tests/noMinecraft.test.ts`), family-friendly, original names, no new story. Phone budget: section 5.
7. Finish with a **Handoff note** (template in 9.6) appended at the end of this file. Do not push to `main` unless the owner says so; push your branch.
8. Reply to the owner in Bangla, short; say what was NOT checked (for example "not run on a real phone").

### 9.3 The sessions

Shared names used below are fixed by the contracts in 9.8, so parallel sessions agree without talking to each other.

#### S1: Contracts + island data (pure, no renderer)
- **Goal:** every later session can import typed, tested, pure data: the world size, the island shape, the zones, the world-to-map formula.
- **Owns:** `src/world/worldPlan.ts`, `src/world/terrain.ts`, `src/world/mapCoords.ts`, `src/world/index.ts`, `tests/world*.test.ts`, `tools/plot-world.ts`, the `?world=island` flag (`src/world/flag.ts`, `islandRequested()`; default off; **S2 wires it into the app**, S1 only provides and tests it), `tools/plot-world.ts` (was `.mjs`; run with `npx tsx`).
- **Tasks:**
  - [x] `worldPlan.ts`: ALL shared types of 9.8 (`Zone`, `RoadClass`, `RoadNode`, `RoadEdge`, `Lot`, `WaterBody`, `WORLD`), with `WORLD` = 1600 x 1120 m, 40 m cell, 40 x 28 cells, centre (0, 0).
  - [x] `terrain.ts`: island polygon (about 40 points from the reference, section 3 table), plus the lighthouse island polygon; `isLand`, `coastDistance` (positive on land, negative in the sea, in metres), `zoneAt`, `heightAt` (flat = 0 for now; the Beach band slopes gently into the sea), `districtCentre(zone)`.
  - [x] `mapCoords.ts`: `worldToMap`, `mapToWorld`, rotation and zoom (section Phase 0 formula) + round-trip tests.
  - [x] Zone layout: Downtown, Industrial, Port, Airport, Military, Villa District, Hilltop, Mountains, Forest, Beach, Lighthouse, Lake, River (rectangles/polygons from section 3), no overlaps, each district centre on land.
  - [x] `tools/plot-world.ts`: writes `world-plot.svg` (mask, zones, grid) so the shape can be judged by eye with no game running.
- **Done when:** tests prove: the start position (Player Home, Downtown) is on land; `coastDistance` is continuous across the shore (sample lines); every zone centre is on land (Lighthouse on its own islet); zones do not overlap; `worldToMap(mapToWorld(p)) = p`; the old city tests are untouched and green. The SVG is attached to the PR.
- **Cut list if short:** skip the lighthouse islet, skip rotation in `mapCoords`.
- **Handoff:** the exact exports of `src/world` and the zone table with numbers.

#### S2: The island you can stand on (3D surface)
- **Goal:** `?world=island` starts a second `Village` (`buildIsland`) with flat ground, a sea, a beach, fog and sky; the hero walks, nothing else is there yet.
- **Owns:** `src/story/IslandBuilder.ts` (new `Village` with the same interface as `CityBuilder`), `src/story/islandGround.ts`, `src/story/seaPlane.ts`, small edits in `GameEngine.ts` / `CityDirector.ts` (choose the builder by the flag), tests `tests/island*.test.ts`.
- **Tasks:**
  - [x] `buildIsland()`: same streaming idea as `CityBuilder.focus` (7 x 7 cells, at most 2 cells per frame), ground per cell by zone colour (grass, sand, concrete, dark grass), merged vertex-colour geometry.
  - [x] Sea plane following the camera, shallow-water colour near the coast, horizon fog.
  - [x] Coast rules ("You fell in" teleport cut: just block, see cut list): `Village.blockedAt` from `coastDistance`; "You fell in" and teleport to the nearest land; engine change 2 of section 6 (cars respect `blockedAt`).
  - [x] Start the hero at Player Home; keep the HUD, time of day, rain and the sky working.
  - [x] Minimap: draw land and sea from `terrain.isLand` (a simple version; S4 adds roads).
- **Done when:** a headless run of the island: the hero walks 200 m in each direction and is stopped at the coast; a car (spawned by a test) cannot enter the sea; `isLand` and `blockedAt` agree on 1000 random points; with the flag off nothing changed; one screenshot of the coast attached.
- **Cut list:** no minimap island (S4 does it), no "fell in" teleport (just block).
- **Handoff:** how `buildIsland` is chosen, how a new builder part hooks into a cell, the ground heights policy.

#### S3: Road graph (pure data)
- **Goal:** all roads as one connected graph with classes and curves, and the helpers every other session needs. No drawing.
- **Owns:** `src/world/roadGraph.ts`, `src/world/roadLayout.ts` (the hand layout), `tests/roadGraph.test.ts`, extends `tools/plot-world.ts` (roads in the SVG).
- **Tasks:**
  - [x] Types are in S1; here: `buildRoadGraph()`, `nearestRoad(x, z)`, `edgePolyline(edge, step)`, `roadsInCell(cx, cz)`, `neighbours(node)`, `randomWalkNext(node, from, rnd)`.
  - [x] Hand layout in the order of Phase 2: Downtown grid on the 40 m cell (keep every old site valid), Industrial grid, the ring road, the coastal road, roads to Port, Airport, Military Base, winding streets for the Villa District and Hilltop, the mountain pass. Every river crossing is an edge with `bridge` set (S6 draws it).
  - [x] Intersections: nodes where roads meet; no crossing without a node or a bridge.
- **Done when:** the graph is connected; no road point is in the sea (use `terrain`); no unmarked crossing; every place/site entry (old `PLACES`, `GARAGE`, `HELI`, `AIRPORT`, school) is within 20 m of a road; the road length per class is in a sane range; the SVG shows the ring road, avenues, bridges.
- **Cut list:** Hilltop and the mountain pass can be a single curved street each.
- **Handoff:** the API list and the edge ids of the bridges (S6 needs them).

#### S4: Roads in 3D + minimap
- **Goal:** the roads of S3 exist as meshes, streamed per cell, and the minimap draws them.
- **Owns:** `src/story/IslandRoads.ts` (ribbons, intersection patches, lane markings, crosswalks at grid intersections, kerbs), the minimap drawing function in `StoryHUD.tsx` (draw from the graph; keep the old city path), tests.
- **Tasks:** (state of branch `feature/island-s4-roads`, written WITHOUT S2 and S3, against the contracts of 9.8; see Handoff S4)
  - [x] One ribbon mesh per edge per cell (merged), widths by class (10 / 14 / 8 / 6 m), curves sampled every 4 m, drawn 0.02 m above ground (no z-fighting; polygonOffset). Pure geometry: `src/story/islandRoadGeometry.ts`; the mesh: `src/story/IslandRoads.ts` (`buildRoadCell`). NOT yet called by a builder: S2's `IslandBuilder` does not exist yet.
  - [x] Intersection patches (round, at every road end) and dashed centre lines (white dashes on avenues and streets, a solid yellow line on highways, none on service roads). **Cut: crosswalks and kerbs.**
  - [~] Lamps along avenues: the sites are computed (`roadLampSites`, every 24 m, alternating sides); putting them into `village.lamps` is a line in S2's builder.
  - [~] Minimap: the drawing function is done and tested (`src/story/islandMiniMap.ts`, `drawRoadsOnMap`, roads by class, bridges lighter with an outline); it is NOT yet called from `StoryHUD.tsx` (the island minimap is S2's, the final map is S10's).
- **Done when:** a screenshot of Downtown, a curve of the ring road and an intersection; draw calls stay under the budget (count them in a test with a fake renderer or a counter); every road point of the graph is covered by a ribbon in the cell tests; the old city is unchanged.
- **Cut list:** crosswalks and kerbs.
- **Handoff:** the road surface height constant, how bridges are skipped (S6 draws them), the ribbon API.

#### S5: Traffic and citizens on the graph
- **Goal:** cars and people use the graph, not the grid; cars follow the ground height.
- **Owns:** changes in `CityBuilder`-style traffic code copied into `src/story/IslandTraffic.ts`, `StoryDirector.beginDrive` (ground follow, engine change 1), `npcLife.ts` coordinates for the island (a second table, `PLACES_ISLAND`), tests.
- **Tasks:**
  - [ ] Car pool: spawn on edges near the player, random walk at nodes, lane offset, braking rules as now, despawn far away; never leaves the graph.
  - [ ] Cars follow `groundAt` (engine change 1); keep the old city identical (`groundAt` = 0 there).
  - [ ] Citizens: sidewalks along edges (offset from the edge), the daily script re-targeted to the island's homes/work places (temporary coordinates are fine until S8 gives real lots; S8 updates them).
  - [ ] Race track `DOWNTOWN_CIRCUIT` moved onto the new Downtown roads (check `Docs/race.md` quiet zone).
- **Done when:** a 10-minute simulated run (fast ticks) has no car outside the graph, none in the sea, no pile-up on one node; all old traffic tests pass with the flag off; the race still starts and finishes in a headless test.
- **Cut list:** citizens on the island can stay few (6).
- **Handoff:** the traffic API, where NPC coordinates for the island live.

#### S6: River, lake, bridges
- **Goal:** water you cannot cross except on bridges, and bridges you can walk and drive over.
- **Owns:** `src/world/water.ts` (river polyline + width, lake polygon, pure), `src/story/IslandWater.ts` (water ribbon below ground), `src/story/IslandBridges.ts` (deck, rails, ramps), tests.
- **Tasks:**
  - [x] River (north to south near x = +350) and lake (+540, -246) as data; the ground is lowered under the water; `blockedAt` for water (walk and cars).
  - [x] Bridge edges from S3: deck box with side rails, ramps rising over 24 m; the road ribbon of S4 is skipped under the deck.
  - [x] Height (walkers: `heightAt` returns the deck height on a deck, no `floors` needed; cars: the ground follow was added here, S5 not merged yet): walkers use the `floors` mechanism of the walk-in houses (rectangles with a height), cars use the ground follow from S5 (if S5 is not merged yet, add the same one-line change and say so in the Handoff); under a bridge the ground stays at 0.
  - [ ] Port causeway and the ring-road overpass. (CUT: the plan's cut list; the ring-road bridges over the river are done)
  - [x] Minimap: bridges drawn lighter with an outline; water in blue.
- **Done when:** a path exists across every river using only roads; deck height at both ends equals the ground; walking and driving across keeps y continuous (no step above 0.3 m per metre); the hero cannot enter deep water from the side; a screenshot from the bridge.
- **Cut list:** the overpass; the lake can be decoration only.
- **Handoff:** the water and bridge data API (S10 draws them, S9 places the beach next to the river mouth).

#### S7: Building lots (pure data + debug view)
- **Goal:** every place a building may stand is reserved before any building is placed.
- **Owns:** `src/world/lots.ts`, `tests/lots.test.ts`, a debug overlay (`?debug=lots`, drawn on the ground and written into the SVG tool).
- **Tasks:**
  - [ ] `buildLots()`: blocks between roads minus a 5 m setback; zone rules of Phase 4 (Downtown 1 to 4 lots, Industrial big lots, Villa District and Hilltop small lots with a garden facing the street, Port yards, one reserved lot each for Airport and Military Base, named lots for park, plaza, school).
  - [ ] Lot data: rectangle, facing (0/90/180/270), zone, optional `site`, height range; named lots for every old place (`PLACES`, garage, house, school, helipad, race track area).
  - [ ] `lotsInCell(cx, cz)` for streaming.
- **Done when:** lots do not overlap each other, roads, bridges, water or the sea; every site and place has its lot; the counts and areas per zone are inside ranges written in the test; the SVG shows coloured lots.
- **Cut list:** Villa District/Hilltop can use one simple lot pattern.
- **Handoff:** the `Lot` API and the lot ids of all named sites.

#### S8: Buildings in lots + special buildings moved
- **Goal:** the city looks full: kit buildings in the lots, special buildings on their named lots.
- **Owns:** `src/story/IslandBuildings.ts` (planner taking lots instead of cells; reuse `KitCity.ts`: `kitBlockPlan` logic, `kitColliders`, `KIT_FOOTPRINTS`), changes to `PlacesBuilder.ts` / the school / garage / house builders only to take a position from a lot, tests.
- **Tasks:**
  - [x] Planner: for each lot choose a model by zone and size (tall in Downtown, warehouses in Industrial, houses in the Villa District), `yaw` in 90 degree steps facing the street; deterministic from the seed.
  - [x] Colliders from `kitColliders`; minimap rectangles from the lots; one merged mesh per cell.
  - [x] Move the special buildings: the school, the 5 places of `cityPlaces.ts` (config only), walk-in house, helipad, park, plaza, tower, shop (done). **Garage: NOT on the island** (no lot; the island has no Car Garage, its start car is parked on the street; `garageLayout.ts` stays for the old city). The lobby (My Apartment), airport and military lots are still empty (S9/S10).
  - [ ] Update the citizen home/work coordinates (from S5) to real lots. (NOT done: citizens still walk the sidewalks; no homes.)
- **Done when:** no collider outside its lot; every lot is filled or marked park/empty; triangle count per streamed cell is under the budget (test); a screenshot of Downtown and of the Villa District; all place tests (`tests/cityPlaces.test.ts`) pass for the island too.
- **Cut list:** Industrial uses the same models as Downtown low-rise.
- **Handoff:** which lot ids hold which special buildings; the model-by-zone table.

#### S9: Nature and set pieces
- **Goal:** the reference's mountains, forest, beach, port, airport, military base and lighthouse island.
- **Owns:** `src/story/IslandNature.ts` (hills, forest), `src/story/IslandPort.ts`, `src/story/IslandBase.ts`, `AirportBuilder.ts` config move, `src/world/terrain.ts` (`heightAt` for hills only; flat everywhere drivable), tests.
- **Tasks:**
  - [ ] Hills and mountains: `heightAt` with a smooth blend from the plains; hero and camera follow it; zone not drivable; the Hilltop road stays flat or graded.
  - [ ] Forest: one `InstancedMesh` per cell, thinned by distance, trunk colliders only near the player; the Hilltop landmark (a radio tower).
  - [ ] Beach props, the lighthouse island (reach by helicopter), a sea buoy or two.
  - [ ] Port: container stacks and cranes in the Port lots; Military Base: fence and a few low buildings in its reserved lot.
  - [ ] Airport moved to its place (config of `AIRPORT`), flat and reserved.
- **Done when:** height tests (continuous, 0 on every road and lot, hills only in the mountain zone); trees within the instance budget; the hero can climb and descend a hill; the airport planes and the helicopter still work (old airport tests pass); screenshots of mountains, port and airport.
- **Cut list:** military base = fence + 3 boxes; Port cranes = static.
- **Handoff:** the hill height function, instancing counts, set-piece ids.

#### S10: Full-screen 2D map + final integration
- **Goal:** the reference map in the game, drawn from the data; then switch the island on and remove the old grid city.
- **Owns:** `src/map/` (`WorldMap.tsx`, `mapController.ts`, `mapMarkers.ts`, `mapRender.ts`), the HUD map button, `MiniMap` made a thin user of `mapRender.ts`, final flag switch, delete of the old square city builder, old-save reset, docs.
- **Tasks (two halves; half A can start right after S4):**
  - [x] A1. `mapRender.ts`: sea, land, zone colours, roads by class (from S3), later bridges and water (S6), buildings from lots (S7/S8), zone labels, drawn once into an offscreen canvas (at most 2048 x 1434) and reused while panning.
  - [x] A2. UI: dark overlay, pan (mouse, touch), zoom (wheel, pinch), compass N, legend, scale bar, close button and ESC, selected-place panel, waypoint set/remove, live player arrow; markers for places, landmarks, missions, helipad, waypoint (legend of the reference).
  - [x] A3. Waypoint on the minimap and a beam in the world; opens from the HUD button.
  - [x] B1. Integration: the island is the only world (default, then the flag and the old `CityBuilder` grid city, old big map, Continue and the legacy-only tests removed, 2026-12-20); no old save is read.
  - [x] B2. Performance pass against section 5 on the island (draw calls, triangles, memory); fix the worst offenders. Measured in headless Chromium only: triangles under the budget everywhere (max 165k); draw calls 42..158 (budget 120: still over in 4 busy spots). Details and next steps in `Docs/island.md`.
  - [x] B3. Docs: README, `AI_CONTEXT.md`, `Docs/game-plan.md`, this file ticked, a new `Docs/island.md` describing the final world.
- **Done when:** map tests (coordinate round trip, marker placement, waypoint toggle, pan and zoom limits); a screenshot of the map matching the reference layout; the full test suite, `tsc` and `vite build` green with the island as the default; the owner has tried it on the phone (say clearly if not).
- **Cut list:** pinch zoom (buttons instead), selected-place panel.
- **Handoff:** the final state and the list of known gaps.

### 9.4 If a session runs out of room

1. Stop at the last green commit. Do not start a half task.
2. In the Handoff say exactly: what is done, what is left (the tasks still unticked), and what the next session would hit.
3. The leftover goes to the **top of the next session of the same kind**, or into a short "S-extra" session at the end (add it to 9.7). The cut lists above say what may be dropped without hurting later sessions.

### 9.5 Who may touch which file (to keep parallel sessions from colliding)

| File | Owner session | Others |
| --- | --- | --- |
| `src/world/worldPlan.ts`, `mapCoords.ts` | S1 | read only; add a field only with a note in your Handoff |
| `src/world/terrain.ts` | S1 | S9 adds hills in `heightAt` (own function `hillHeight`), S6 adds water bodies via `water.ts` |
| `src/world/roadGraph.ts`, `roadLayout.ts` | S3 | read only |
| `src/world/lots.ts` | S7 | read only |
| `src/story/IslandBuilder.ts` (`buildIsland`) | S2 | S4, S6, S8, S9 each add ONE line (a hook call for their builder part) |
| `src/story/StoryDirector.ts` | nobody by default | S5 only for ground follow / `blockedAt` for cars; keep it small |
| `StoryHUD.tsx` minimap | S2 (island), S4 (roads), S10 (final) | one drawing function each, in order |
| `tests/` | each session adds its own files | never edit another session's test to make it pass |

Merge order when sessions run in parallel: S1, S2, S3, S4, S7, then S5, S6, S8, S9 in any order (rebase on the latest, rerun the tests), S10 last.

### 9.6 Handoff note template (append to the end of this file, one block per session)

```
#### Handoff S<n> (<date>, branch <name>, based on <branch/commit>)
- Done: <tasks ticked>
- Left: <tasks not done, and why>
- API you can rely on: <exports with signatures>
- Numbers fixed in this session: <sizes, heights, ids>
- Tests added: <files> ; full suite: <n> passed ; tsc and build: OK/not run
- Checked by eye: <screenshots>; NOT checked: <real phone, ...>
- Traps for the next session: <1 to 3 lines>
```

Start prompt for a session (the owner pastes this, with the number):

> Work on **S<n>** of `Docs/city-map-plan.md` section 9 in the repo `shapon7k/mystic-maze-3d`. Read `AI_CONTEXT.md`, the plan (sections 1 to 8 and your session in 9.3), the
> Handoff notes of the sessions you need, and the latest code. Follow the rules in 9.2. Branch: `<branch from the table>`. Reply in Bangla.

### 9.7 Progress table (update in every session's commit)

| # | Session | State | Branch / PR | Handoff written |
| --- | --- | --- | --- | --- |
| S1 | Contracts + island data | **done** | `feature/island-s1-data` | yes |
| S2 | Island surface (3D) | **done** | `feature/island-s2-surface` | yes |
| S3 | Road graph | **done** | `feature/island-s3-roadgraph` | yes |
| S4 | Roads in 3D + minimap | **done** (pure parts first, wired into the island builder and the HUD 2026-12-18) | `feature/island-s4-roads`, wired on `docs/city-map-plan` | yes |
| S5 | Traffic and citizens | **done** (14 traffic cars + 6 citizens on the road graph; no handoff was written, see "Check 2026-12-18") | `docs/city-map-plan` | yes |
| S6 | River, lake, bridges | **done** | `docs/city-map-plan` (merged there) | yes |
| S7 | Building lots | **done** (pure data; the `?debug=lots` overlay and the SVG plot of lots are NOT done) | `docs/city-map-plan` | yes |
| S8 | Buildings in lots | **done** (kit buildings, the 4 service places, school, walk-in house, helipad + helicopter, park, plaza, tower, shop; garage dropped on the island; citizen homes not done) | `docs/city-map-plan` | partly |
| S9 | Nature and set pieces | **done** (hills and mountains, forest, radio tower, lighthouse, beach props, buoys, port yards with containers and cranes, military base, **Airport** on its lot with the parked plane and the AI planes circling it, **mountain wall** for the hero and ground cars). Details: `Docs/handoff-s9.md` | `docs/city-map-plan` | no |
| S10 | 2D map + integration | **half A done** (full-screen map, waypoint); half B **done** (island default, old city removed, performance pass B2, docs B3); only the phone test and the PR into `main` are left | `docs/city-map-plan` | no |

### 9.8 Shared contracts (fixed now, so parallel sessions agree)

Units are metres; x right, z down on the map (north is -z); the centre of the island is (0, 0). Created in S1 (`src/world/worldPlan.ts`); change a name only with a note in a Handoff.

```ts
export const WORLD = { width: 1600, depth: 1120, cell: 40, cellsX: 40, cellsZ: 28, minX: -800, maxX: 800, minZ: -560, maxZ: 560 };
export type Zone =
  | 'downtown' | 'industrial' | 'port' | 'airport' | 'military' | 'villas' | 'hills'
  | 'mountain' | 'forest' | 'beach' | 'lighthouse' | 'sea';
export type RoadClass = 'avenue' | 'highway' | 'street' | 'service';          // widths 10 / 14 / 8 / 6 m
export interface RoadNode { id: number; x: number; z: number }
export interface RoadEdge { id: number; a: number; b: number; cls: RoadClass; points: [number, number][];   // polyline between the nodes, curves included
                            bridge?: { height: number; rampLength: number } }
export interface WaterBody { id: string; kind: 'river' | 'lake' | 'sea'; polygon: [number, number][]; depth: number }
export interface Lot { id: string; x0: number; z0: number; x1: number; z1: number; facing: 0 | 90 | 180 | 270;
                       zone: Zone; site?: string; minH: number; maxH: number }
// terrain.ts (pure):  isLand(x,z): boolean   coastDistance(x,z): number (+land / -sea)   zoneAt(x,z): Zone   heightAt(x,z): number
// mapCoords.ts (pure): worldToMap(x,z,view): [mx,my]   mapToWorld(mx,my,view): [x,z]   (view = size, zoom, centre, rotation)
// roadGraph.ts (pure): nearestRoad(x,z): {edge, t, dist}   roadsInCell(cx,cz): RoadEdge[]   randomWalkNext(...)
// lots.ts (pure):      lotsInCell(cx,cz): Lot[]   lotById(id): Lot | undefined
// Village (existing interface) gets ONE optional new member in S2: groundAt?(x,z): number  (vehicles follow it; default 0)
```

Decisions of section 7 are taken as the recommended values unless the owner changes them before S1 starts (size 1600 x 1120, Downtown on the 40 m grid, mountains not
drivable, no swimming, Port and Base as decoration first).

---

## Handoffs

#### Handoff S1 (2026-12-17, branch `feature/island-s1-data`, based on `docs/city-map-plan`)
- **Done:** all five S1 tasks. `src/world/` = `worldPlan.ts` (types and data), `terrain.ts`, `mapCoords.ts`, `flag.ts`, `index.ts` (import everything from `'../world'`); `tests/worldTerrain.test.ts` (20 tests), `tests/worldMapCoords.test.ts` (7 tests); `tools/plot-world.ts` writes `Docs/images/world-plot.svg` (`npx tsx tools/plot-world.ts`). Nothing in the old city was touched.
- **Left:** nothing of S1. The flag is only a helper: **S2 must call `islandRequested()` and start `buildIsland`**.
- **API you can rely on** (all pure, metres, north is -z):
  - `WORLD` (1600 x 1120, cell 40, 40 x 28 cells, min/max -800/800 and -560/560), `START` = (0, 0) (Player Home, in Downtown), `BEACH_BAND` = 14.
  - Types: `Zone`, `RoadClass`, `RoadNode`, `RoadEdge`, `WaterBody`, `Lot`, `Rect`; `ZONES`, `ZONE_NAMES`, `ROAD_WIDTH` (avenue 10, highway 14, street 8, service 6).
  - Data: `ISLAND` and `LIGHTHOUSE_ISLET` (polygons, 45 m sides with seeded bumps), `ZONE_RECTS` (9 district rectangles), `DISTRICT_CENTRE`.
  - Functions: `isLand(x,z)`, `coastDistance(x,z)` (+land / -sea, exact, about 300 segment tests per call), `coastField(step=8)` (baked grid, `.at(x,z)`, error under 2 m; **use this for any per-vertex or per-frame work**), `zoneAt(x,z)`, `heightAt(x,z)`, `districtCentre(zone)`.
  - Map: `MapView`, `fitView(w,h)`, `worldToMap`, `mapToWorld`, `mapScale`, `worldToUnit`, `unitToWorld`, `clampView`.
  - Helpers: `seeded(seed)` (random numbers), `fromPicture(px,py)` (reference picture pixels to metres).
- **Numbers fixed in this session:** the island is about 66 % of the world rectangle; Downtown = x -230..330, z -170..190 (560 x 360 m = 14 x 9 cells; **not** the old 15 x 15 grid: places far from the centre, such as the old Safe House cell [-6,-7], the garage and the depot, get new positions in S8); Port x -455..-285; Airport x -600..-155, z 200..385; Military x 0..330, z 205..380; Industrial x 400..650; Villa District x -420..-135, z -385..-195; Hilltop x 160..440, z -400..-200; Mountains x -130..155, z -520..-300; Beach rectangle x 335..560, z 150..370 plus a 14 m sand band along the whole coast (not in the port and the airport); the sea inlet between the port and the airport reaches x about -250; the lighthouse islet is at about (705, 288). Default land is `forest`. `heightAt` is 0 on land >= 14 m from the sea, -0.4 at the shore, down to -8 in the sea (hills: S9).
- **Tests added:** the two files above; full suite and `tsc`, `vite build` green (see the commit). A fingerprint test pins the coast; if a later session changes the island on purpose, update `FINGERPRINT` in `tests/worldTerrain.test.ts` in the same commit.
- **Checked by eye:** `Docs/images/world-plot.svg` (island, districts, start, 200 m grid) against the reference picture. NOT checked: anything in the game (S1 has no 3D part), a real phone.
- **Traps for the next session:**
  1. Coast distance is signed and exact only up to the polygon: the lighthouse islet is a second polygon, `coastDistance` already handles both.
  2. `coastDistance` is slow per call; bake with `coastField()` once (about 40 ms) and read it.
  3. The map convention is **north = -z** (the formula in the original 2D-map task text, `maxZ - z`, is NOT used).
  4. The old city is a 600 m square around (0, 0) and the island's Downtown is smaller; S2 does not need the old sites, S8 moves them.
  5. S3: a road must stay >= 14 m inland (`coastDistance >= BEACH_BAND`) so it is on flat ground; the coastal road needs that margin.

#### Handoff S3 (2026-12-17, branch `feature/island-s3-roadgraph`, based on `main` fd37744)
- **Done:** all three S3 tasks. New files: `src/world/roadLayout.ts` (the hand layout, raw polylines), `src/world/roadGraph.ts` (cuts the raw roads into nodes and edges, plus the helpers), `tests/roadGraph.test.ts` (30 tests); `tools/plot-world.ts` now also draws the river axis, the lake hint, every road by class, the bridges (yellow outline), the nodes and the gates. `src/world/index.ts` exports both new files. Nothing outside `src/world`, `tests/roadGraph.test.ts` and `tools/plot-world.ts` was touched (the old city is untouched).
- **Left:** nothing of S3. The SVG `Docs/images/world-plot.svg` in the repo is the S1 picture until someone runs `npx tsx tools/plot-world.ts` (the S3 picture was drawn and checked by eye, but was not pushed because of its size).
- **API you can rely on** (import from `'../world'`; all pure):
  - `buildRoadGraph(): {nodes: RoadNode[], edges: RoadEdge[]}` (cached; do not change the arrays). Ids are the array positions. **Ids can change when the layout changes: find things by coordinates, class or `edge.bridge`, never by a hard-coded id.**
  - `nearestRoad(x, z): {edge, t, dist}` (t = 0..1 along the edge from node a; dist = metres to the centre line; exact, ring search over the cells, also works far out at sea). `nearestNode(x, z)` (linear, for set-up only).
  - `roadsInCell(cx, cz): RoadEdge[]`: edges whose centre line is within 8 m of the cell (so a 14 m ribbon that reaches into the cell is included). `cellOf(v)` = `Math.floor(v / 40)`; cell (i, j) covers x 40 i .. 40 i + 40, z 40 j .. 40 j + 40 (the same lattice as the old city).
  - `edgePolyline(edge, step = 4)`: points at most `step` m apart, the original curve points kept. `edgeLength(edge)`, `pointOnEdge(edge, t): {x, z, dx, dz}` (position and unit direction from a to b), `roadLengthByClass()`.
  - `neighbours(node): {edge, node}[]`; `randomWalkNext(node, fromEdgeId | null, rnd): {edge, to} | null` (no U-turn except at a dead end; wider roads are chosen more often).
  - Layout data: `RAW_ROADS`, `ROAD_GATES` (port, airport, military, villas, hills, downtown: exact nodes), `RIVER_AXIS`, `RIVER_HALF_WIDTH` (10), `LAKE_HINT` {x 540, z -246, radius 36}, `BRIDGE` {height 5, rampLength 24}, and `curve(pts, step)` (Catmull-Rom that keeps the given points).
- **Numbers fixed in this session:**
  - 213 nodes, 360 edges, 11 dead ends (all in the port yard, the airport, the base yard and the road stubs). Length: avenue 12.3 km, highway 3.5 km, street 2.2 km, service 1.0 km.
  - **Downtown grid:** avenues on every multiple of 40 for x -200..320 and z -160..160 (14 x 9 lines). Every old site is on it (school, hospital, police, clothes, apartment, helipad, tower, shop, house, park, plaza: each within 20 m of a road).
  - **Industrial grid:** x 440..600, z -120..80 (40 m), its avenues run on to the ring road at x about 650..690.
  - **Ring road** (highway, 14 m): west leg x = -258 (curving into the grid corner at (-200, 160)), north leg z = -190, east leg through (680, -190) .. (540, 195), south leg z = 195. **Coastal road:** from (540, 195) over the beach headland and along the south coast (z about 380..395) back to (-200, 195). Port spine, airport road, base road, the villa and hill streets and the mountain pass as in the plan; the old Car Garage and the old Safe House stand on the Villa main street (z about -252).
  - **The river:** its axis is exactly x = 360 for z -230..230 and leans to x = 373 near z = 380 (`RIVER_AXIS`; the water is 20 m wide). **S6 must make the water follow `RIVER_AXIS`** (or move the bridges and the axis together; the tests tie them).
  - **Bridge edges (5):** avenue z = -80 (x 320..400), avenue z = 80, ring north z = -190, ring south z = 195, coastal road z = 380 (x 333..413). Each is 80 m, straight (2 points), centred on the axis (40 m each side), `bridge: {height: 5, rampLength: 24}`; the deck is 20 m over the water and the ramps 24 m each, with 6 m flat at each end. A bridge meets other roads only at its two ends. Find them with `buildRoadGraph().edges.filter(e => e.bridge)`.
  - **Minimum distance from the coast:** every road point is at least 14 m inland (the closest is the east ring, about 22 m); no road comes within 50 m of the lake hint; the sandy Beach district rectangle does have a road through it (flat and inland), the coastal road.
- **Tests added:** `tests/roadGraph.test.ts` (30). I ran them (together with the 27 S1 tests, 57 in all) with my own small runner on the compiled code and a stand-in for `vitest`; all passed, and 4 of them fail when I break the layout on purpose (a road into the sea, a bridge without its flag). I did NOT run the real `npx vitest run`, `npx tsc --noEmit` (only the new files were type-checked, with a bare `tsc`) or `npx vite build`: GitHub Actions does that. The test imports `CITY_SITES`, `HELI` (CityBuilder) and `SCHOOL` (SchoolBuilder) like `cityPlaces.test.ts` does.
- **Checked by eye:** the SVG (island, districts, roads, bridges, gates, river, lake). NOT checked: anything in the game (S3 has no 3D part), a real phone.
- **Traps for the next session:**
  1. The old city's Safe House (cell -6,-7) and Car Garage (cell -7,-7) are in the Villa District, not Downtown; S8 may move them, then the roads must follow (the test `the Villa District street passes the old Car Garage and Safe House` will say so).
  2. `roadsInCell` and `nearestRoad` use a 40 m cell index with an 8 m reach; S4 should draw every edge of `roadsInCell` into its cell and clip the ribbon at the cell border.
  3. The Beach district is a sandy rectangle (zone `beach`) and the ring/coastal road cross it; S4 must not tint a road ribbon by `zoneAt`.
  4. The Airport, Port and Military Base roads end at their gates only as a simple spine (service 6 m); S9 can add roads in their lots but must keep the gates as nodes.
#### Handoff S2 (2026-12-17, branch `feature/island-s2-surface`, based on `feature/island-s1-data` + latest `main`)
- **Done:** all S2 tasks (the "You fell in" teleport is cut: the coast just blocks). `?world=island` + **Play** (or Continue) starts the island; without the flag nothing changed (the old city is the default, tested).
- **How it is chosen:** `Episode.world?: 'island'` (types.ts); `StoryDirector` constructor does `episode.world === 'island' ? buildIsland() : buildCity()`. The island episode is `islandEpisode()` / id `ISLAND_EPISODE_ID = 'city-island'` (episodeCityFree.ts, looked up by `getEpisode`, NOT in the menu list). `App.tsx`: `handleNewGame` / `handleContinue` start it when `islandRequested()`; **autosave is off for the island** (`saveNow` returns early) and the saved city game is never cleared or overwritten.
- **New files:** `src/story/IslandBuilder.ts` (`buildIsland()`, `ISLAND_VIEW = 3` = 7 x 7 cells, `COAST_MARGIN = 1.2`), `islandGround.ts` (`buildGroundCell(cx,cz,material)`, `ZONE_COLOUR`, `heightFromCoast(d)`, `zoneFast`, `cellOf`, `cellOrigin`, `WATER_Y = -0.5`, `landPolygons()`), `seaPlane.ts` (`createSea()`), `islandPlan.ts` (`ISLAND_CAR`, the parked car beside the start), `tests/islandSurface.test.ts` (11 tests).
- **How a new builder part hooks in (S4, S5, S6, S8, S9):** `IslandBuilder.ts` -> `focus(x, z)` decides which 40 m cells exist (`cells` map, key `"cx,cz"`, mesh in `groundGroup`). Add ONE call there for your part, for example `roads.buildCell(cx, cz)` when the ground cell is created and `roads.freeCell(key)` where the far cells are freed; put your meshes in your own group under `group`. The cell grid is `WORLD.cell = 40`, cell (0,0) starts at (minX, minZ) = (-800, -560) (`cellOrigin`).
- **Ground heights policy:** one ground mesh per cell, vertices every 4 m (`GROUND_STEP`), height from the baked coast grid: 0 inland, slope to -0.4 at the shore, sea floor down to -8. `Village.heightAt` is `heightFromCoast(coastField().at(x,z))`; the existing `heightAt` member is used, **no new `groundAt` member was added** (the contract in 9.8 said one would be; S5/S9 simply use `heightAt`). Hills/mountains (S9) change `heightFromCoast` into a function of (x, z) in ONE place and keep the coast slope. Water surface is `WATER_Y = -0.5` (shore line = where the ground crosses it).
- **Sea:** two planes following the hero (`seaPlane.ts`): deep opaque at -8.2 and a 62 % turquoise one at -0.5, so the sea floor colour (sand to deep blue by depth) shows as shallows. No waves yet (only a 4 cm bob). Fog and sky are the director's own (unchanged).
- **Coast rules:** `blockedAt(x, z)` = outside the world rectangle or `coastField.at(x,z) < 1.2`. Used by the hero (`terrainMove`) and now also by **cars on the ground** (`StoryDirector` drive loop: a step into the sea is undone and the speed drops); helicopter and plane fly over. Note: giving a village `blockedAt` also switches on `keepCameraAboveTerrain` (camera stays above `heightAt`).
- **Other engine changes:** `Village.cityLayout?: boolean` (false on the island: OpenWorld skips corner cash, Courier Depot, race track and their landmarks / jobs); `Village.map.land` + `MapUi.land` (minimap and big map paint the sea and the island outline; legend says "Island").
- **Screenshot:** `Docs/images/island-s2-coast.png` (hero on the beach, shallows, minimap with the coast).
- **Checked:** `tsc`, 44 test files / 324 tests, `vite build` green. Headless Chromium (swiftshader): hero at the start on grey Downtown ground; hero walked east from x 500 and stopped at x 553 on the beach (coast block 554); the car drove east and stopped at x 725 (coast 727); coast screenshot with shallows; big map shows the island. **NOT checked:** a real phone, frame rate on a phone (swiftshader is slow), driving the car in every direction, the Lobby on the island (it works on the city path; the island episode is `standalone`), rain/night look on the island.
- **Traps for the next session:**
  1. `GameEngine`/`App` still show the old menu texts; the island is reachable only with `?world=island` (not from the menu).
  2. The big map is a square of `bounds = 800` m but the island is 1120 m deep, so there is empty sea above and below; S10 makes the real 2D map.
  3. `zoneFast` (ground colours) is a few metres off `terrain.zoneAt` at district borders because it reads the baked grid; use `zoneAt` for game logic.
  4. Hero start (0, 0) is in Downtown on flat ground; the parked car is at (9, 2).
  5. The old city's sites (School, Garage, Hospital ...) do not exist on the island yet; the island has no colliders, traffic or pedestrians (`traffic?`/`peds?` are absent and the director copes).


#### Handoff S4 (2026-12-17, branch `feature/island-s4-roads`, based on `feature/island-s1-data` (S1 is not merged yet))
- **Why only part of S4:** the plan says S4 needs S2 (the island builder) and S3 (the road graph). Neither was on GitHub when S4 was started (no `feature/island-s2-*` / `s3-*` branch). So the pure and the mesh parts were written against the contracts of 9.8 (`RoadEdge`, `ROAD_WIDTH`, `WORLD`, `roadsInCell(cx, cz)`), with hand-made edges in the tests. Nothing was connected to a builder, a graph or the HUD.
- **Done:**
  - `src/story/islandRoadGeometry.ts` (pure): `roadCellData(cx, cz, edges)` gives the triangles of one cell (ribbons, round patches at the road ends, lane markings; bridge edges skipped), `roadLamps(cx, cz, edges)` gives lamp sites, plus `samplePolyline`, `ribbonSides`, `cellBounds`, `inCell`, `cellOf`, the constants below.
  - `src/story/IslandRoads.ts` (three.js): `buildRoadCell(cx, cz, source)` returns ONE merged `THREE.Mesh` per cell (or null), `disposeRoadCell(mesh)`, `roadLampSites(cx, cz, source)`, `ROAD_MATERIAL` (shared, vertex colours, polygon offset), `roadGeometry(data)`. `source` is anything with `roadsInCell(cx, cz)`.
  - `src/story/islandMiniMap.ts` (pure canvas drawing): `drawRoadsOnMap(ctx, edges, view)`, one stroke per class (smallest first), bridges as a dark outline under a light deck, culling by `view.bounds`.
  - `tests/islandRoads.test.ts` (geometry, mesh, minimap).
- **Left (the unticked parts of S4):**
  1. S2's `IslandBuilder`: when a cell is built call `buildRoadCell(cx, cz, graph)` and add the mesh to the cell; when it is freed `disposeRoadCell(mesh)`; feed `roadLampSites(cx, cz, graph)` into `village.lamps`. (ONE line each, see the comment at the top of `IslandRoads.ts`.)
  2. S3's real graph: pass it as `source` (its `roadsInCell` must return every edge that has a point INSIDE the cell, also a long edge with only two far-apart vertices; the code resamples every edge, so it does not matter how few points an edge has).
  3. `StoryHUD.tsx`: call `drawRoadsOnMap` from the island minimap (S2 draws land and sea, S10 replaces it by the big map).
  4. A headless screenshot and a real draw-call count (not possible in this session: no renderer, no network). By construction it is 1 draw call per cell.
  5. Cut (cut list of S4): kerbs / sidewalk strips and crosswalks. If they are added later they need `heightAt` of the island to return the kerb height (0.14 m) on them, which is S2's file.
- **API / numbers you can rely on:**
  - Cell convention: cell (cx, cz) is x in [-800 + 40 cx, +40), z in [-560 + 40 cz, +40); cx 0..39, cz 0..27 (`WORLD.cellsX/cellsZ`). **S3's `roadsInCell` and S2's streaming must use the same convention** (`cellOf(x, z)` in `islandRoadGeometry.ts`).
  - `ROAD_Y = 0.02` (road surface above the ground), `PATCH_Y = 0.026`, `MARK_Y = 0.032`, `SAMPLE_STEP = 4`, dashes 3 m paint + 3 m gap, lamps every 24 m (avenues and highways only), 1.5 m outside the road edge.
  - A piece of road (4 m ribbon piece, a dash, a patch) belongs to exactly ONE cell (the one with its middle / centre), so neighbouring cells never draw the same road twice.
  - Colours: asphalt avenue 0x2b2e34, highway 0x24272c, street 0x353840, service 0x4b4e54; paint white 0xe8e8e0 and yellow 0xe3c04a (sRGB; `roadGeometry` converts them to the renderer's colour space).
  - Bridges: any edge with `bridge` set is skipped by `roadCellData` and `roadLamps`; S6 draws the deck, and must also hide the road under the deck (nothing to do: the road is simply not drawn).
- **Tests and what was run:** `tests/islandRoads.test.ts` was written for vitest. In the sandbox there is no npm network (no vitest, no three.js), so the full suite, `vite build` and `IslandRoads.ts` (the only file that imports three) were **NOT run**. What WAS run, with real Node (`tsx`), on copies of the pure files: every geometry and minimap assertion of the test file (ribbon width by class, all faces up in both directions, mitred curve within 0.1 m of the true width, one piece in one cell, centre line fully covered across cells, patches, dashes and the solid yellow line, lamps, a crowded cell at 418 triangles, determinism, minimap strokes and culling), and `tsc --strict` on `islandRoadGeometry.ts` and `islandMiniMap.ts` (clean). Run `npx tsc --noEmit && npx vitest run` before merging.
- **NOT checked:** the mesh in a real scene (lighting, polygon offset against S2's ground), a real phone.
- **Traps for the next session:**
  1. Branch base: this branch contains S1 (it needs `src/world/worldPlan.ts`). When S1 is merged to `main`, rebase this branch on `main`.
  2. The ground of S2 must be BELOW `ROAD_Y = 0.02` (flat 0 in drivable zones, as planned); a ground that is higher than 2 cm hides the roads.
  3. `roadCellData` skips a patch at an end of an edge that lies outside the cell, and draws it in the cell that contains the end: the end of an edge must be at the node coordinates exactly (S3), or two roads of one junction get two patches.

#### Merge note (2026-12-17, branch `docs/city-map-plan`)
S1, S2 and S4 are merged here (S1 was already in `main`). After the merge: `tsc` clean, 45 test files / 350 tests green (S4's 26 tests ran for the first time in this merge and passed), `vite build` OK. Still open for S4: the three hook lines in `IslandBuilder.focus` (`buildRoadCell` / `disposeRoadCell` / `roadLampSites`) and the minimap call (`drawRoadsOnMap` in `StoryHUD.tsx`): both need the real graph of **S3** (`roadsInCell`), so whoever merges S3 adds them (see Handoff S4, "Left" 1 to 4). Not merged into `main` yet: the rule is one merge of everything at the end (AI_CONTEXT.md), unless the owner says otherwise.

#### Merge note 2 (2026-12-17, branch `docs/city-map-plan`)
S3 (road graph, `src/world/roadGraph.ts`, `roadLayout.ts`) is merged here too, with S1, S2 and S4. Checks after the merge: `tsc` clean, 46 test files / 380 tests green, `vite build` OK. S4 is now unblocked: what is left is only the hook lines (`buildRoadCell` / `disposeRoadCell` / `roadLampSites` in `IslandBuilder.focus`, `drawRoadsOnMap` in `StoryHUD.tsx`) using `roadsInCell` from `roadGraph.ts`. NOT checked: roads in the running game (not connected yet), a real phone.

#### Handoff S4 addendum: wired (2026-12-18, branch `docs/city-map-plan`)
- **Done:** `IslandBuilder` builds one road mesh per streamed cell (`roadGroup` named `Roads`, mesh name `roads_<cx>_<cz>`), frees it with the ground cell, and answers `village.lamps(x, z, r)` from the lamp sites of the built cells (the night code in `StoryDirector` then puts its lights on them). The minimap and the big map draw every road edge with `drawRoadsOnMap` (`Village.map.roadEdges` -> `MapUi.roadEdges` -> `StoryHUD.tsx`).
- **Trap (cell numbers):** the road graph numbers its cells from x = 0, z = 0 (`cellOf(v) = floor(v / 40)`), the island from (minX, minZ) = (-800, -560). `ROAD_SOURCE` in `IslandBuilder.ts` shifts by -20 (x) and -14 (z); use it, not `roadsInCell` directly, with island cell numbers. A test (`tests/islandRoadsWired.test.ts`) checks that each mesh lies in its cell.
- **Trap (lamps):** there are lamp SITES and night light spots, but no lamp post model on the island yet (S5/S9 or a later session can add posts at `roadLampSites`).
- **Checked:** `tsc`, 47 test files / 384 tests, `vite build` green; headless Chromium: highway with centre line at (-258, -100), avenue with dashes at (-200, -120), small map with the cross streets, big map with the ring highway, the grid, the avenue bridges and the country roads (`Docs/images/island-s4-highway.png`, `island-s4-map.png`). **NOT checked:** a real phone and frame rate, driving a car along the roads, the look at night / in rain, bridges seen from the water, whether the roads follow the terrain once S9 adds hills (they are flat at 2 cm).

#### Handoff S6 (2026-12-18, branch `docs/city-map-plan`, on top of S1 to S4)
- **Done:** river, lake, 5 bridges you can walk and drive over, rails, piers, minimap water. Cut: the port causeway and the ring-road overpass (cut list); the lake is a real blocked hollow (not only decoration).
- **Pure data (`src/world/water.ts`, exported from `src/world/index.ts`):** `riverDistance`, `lakeDistance`, `waterBedDepth(x, z)` (metres the ground is hollowed: river 2.5 m bed, shore 0.5 m, bank out to 16 m from the axis; lake 3 m, circle radius 36 at (540, -246)), `waterAt`, `nearWater`, `blockedByWater` (false on a deck), `WATER_LEVEL = -0.5`, `WATER_MARGIN = 1.2`, `bridgeSpans()` (from the road graph: 5 bridges, all along x, 80 m, 5 m deck, 24 m ramps), `deckProfile`, `deckHeightAt(x, z)` (null when not on a deck), `bridgeCoords`, `bridgePoint`, `waterBodies()` (the river and the lake as `WaterBody` polygons for S7/S10).
- **`terrain.heightAt` now includes the water hollows** (`min(coast height, -waterBedDepth)`); it does NOT include bridge decks (a deck is not ground). The island's `Village.heightAt` = deck height on a deck, else ground (`groundHeight(x, z, coastDistance)` in `islandGround.ts`).
- **Water is the sea's shallow plane**: the one at -0.5 already covers the whole world, so the river and the lake need no mesh of their own: only the ground is hollowed (`buildGroundCell` lowers the vertices and colours the bed sand to blue). So `IslandWater.ts` from the plan does not exist.
- **Bridges (`src/story/IslandBridges.ts`):** pure `bridgeMeshData(span)` (slab, asphalt, yellow centre line on highways / white dashes on avenues, 1 m rails, 2 piers standing in the river banks) + `buildBridges()` (a group with 5 meshes and `colliders`: 2 rail walls per bridge, 10 in all, in `village.colliders`). The S4 road meshes skip bridge edges (they were already skipped), so nothing lies in the river. Rail colliders exist only for bridges along the x axis (a test checks that all are).
- **Coast/water rules:** `Village.blockedAt` = world rectangle or coast margin or `blockedByWater`; the hero is stopped at the river bank (checked: z = 20 walking east stops at x 348) and crosses on bridge roads; a step off a deck into the river is blocked.
- **Engine change:** ground vehicles follow `Village.heightAt` (and pitch with the slope) in the drive loop of `StoryDirector` (the old city has no `heightAt`, so nothing changes there). **S5 note:** this is the "ground follow" that S5 was to add; S5 can reuse it and must not add a second one. Parked cars / NPC cars of S5 must set their own y from `heightAt`.
- **Minimap:** `Village.map.water` -> `MapUi.water` -> `StoryHUD.tsx` paints the river (20 m wide line) and the lake (circle) before the roads; bridges are drawn lighter by S4's `drawRoadsOnMap`.
- **Checked:** `tsc`, 48 test files / 398 tests (new `tests/islandWater.test.ts`, 14 tests: depth profile, 5 bridges, deck 0 at both ends, slope <= 0.3 per metre on every bridge, blocked beside the deck, rails, mesh is a valid triangle list, roads cross the river only over bridges (removing the bridge edges disconnects east from west), ground cell dips below -2.4 m), `vite build`. Headless Chromium: the hero walked over the avenue bridge at z = -80 (y 0 -> 5 -> 0), the car drove over it (y 0 -> 5 -> 0, 22 km/h on the deck), the hero stops at the bank at z = 20, big map shows river, lake and bridges. Screenshots: `Docs/images/island-s6-bridge.png`, `island-s6-bridge-car.png`, `island-s6-map.png`. **NOT checked:** a real phone, jumping onto a rail, driving a car off the ramp sideways, helicopter/plane over the river, night and rain, the river mouths at the coast (seen only on the map), whether the camera clips through the deck from below.
- **Traps for the next sessions:** (1) S7 lots must keep out of `waterBodies()` polygons and the bridge footprints (`bridgeSpans`, half width + 0.85 m); (2) S9 changes ground heights in ONE place: `heightFromCoast`/`groundHeight` (ground) and keep `terrain.heightAt` in step; the river hollow uses `min`, so hills do not fill it; (3) a bridge not along the x axis needs a rotated collider (not implemented); (4) the lake has no road around it.

#### Handoff S7 (2026-12-18, branch `docs/city-map-plan`, on top of S1 to S4 and S6)
- **Files:** `src/world/lots.ts` (exported from `src/world/index.ts`), `tests/lots.test.ts` (13 tests). Pure data, no three.js.
- **API:** `buildLots()` (cached, 401 lots), `lotsInCell(cx, cz)`, `lotById`, `lotOfSite(site)`, `lotCentre`, `islandCellOf(x, z)`, `clearOfRoads(rect, setback)`, `segRectDist`, `NAMED_BLOCKS`, `LOT_SETBACK` 1.5, `GARDEN_LOT` 16. `Lot` is the S1 type (`id, x0, z0, x1, z1, facing, zone, site?, minH, maxH`).
- **CELL TRAP:** `lotsInCell` uses the ISLAND cell numbers (0..39 / 0..27 from (minX, minZ)), like `IslandBuilder`/`islandGround`; `roadsInCell` of the road graph starts at x = 0 (see `ROAD_SOURCE`). A lot belongs to the cell of its middle.
- **What the lots are:** Downtown = the old 40 m blocks (cells i -5..7, j -4..3): one 22 m lot or four 11 m lots, same dice as `kitBlockPlan`; Industrial 20 lots (26 m, one per block); Port 4 yards; Airport and Military 1 reserved lot each (`site: 'airport'`, `'military'`); Villa District and Hilltop garden lots 16 x 16 m along the streets (both sides, every 20 m, stepped outward until clear of every road; 43 + 24 lots); no lots in forest, mountains, beach, lighthouse.
- **Named lots (`site`):** school (cell 0,0), hospital (1,1), police (-1,1), clothes (1,-1), lobby (-1,-1), house (-3,-3), park (2,-3), plaza (-1,-3), tower (2,2), shop (-3,2), helipad (3,-1), safehouse (footprint at (-225..-215, -266..-258) on the Villa main street), airport, military. Ids of block lots: `dt_i_j` (big) or `dt_i_j_n` (n 0..3), `in_bx_bz`, `port_0..3`, `vl_n`, `hl_n`, `airport_reserved`, `military_reserved`. A test compares the named cells with `cityPlaces.ts`, `CITY_SITES`, `HELI`, `SCHOOL`.
- **Rules the tests check:** no overlap; clear of every road (Downtown block lots: 0 m, the 25 m inner square; others: half width + 1.5 m); on land, 13 m or more from the coast, off the river (14 m from the axis) and the lake; each lot in its district; bridges (they are roads, so the road test covers them).
- **NOT done / NOT checked:** the debug overlay (`?debug=lots`) and the SVG plot of lots; the real `vitest`/`tsc`/`vite build` (only a shim run of the pure code here: 13 of 13 tests pass); the old Car Garage has NO lot (its footprint overlaps the Villa main street by about 1.6 m): it needs a decision in S8/S10 (move the garage or the street).
- **Water/bridge check is by distance, not by polygon:** `waterBodies()` polygons are not used.

#### Handoff S8 (2026-12-18, branch `docs/city-map-plan`, on top of S7)
- **Files:** `src/story/islandBuildingPlan.ts` (pure planner: `planLot(lot)`, `islandKitPlan()`, `islandBuildingRects()`, `yawOfFacing`, `ISLAND_KIT_KEYS`, `NOT_KIT_SITES`), `src/story/IslandBuildings.ts` (`createIslandBuildings(colliders)`: `buildCell/freeCell/update/dispose`, `places`), one hook in `IslandBuilder.ts` (build with the ground cell, free with it; `map.buildings` = all kit rectangles + the places), `tests/islandBuildings.test.ts` (7, pure), `tests/islandBuildingsWired.test.ts` (3, needs three). Two old tests changed: the collider count of the island is now `>= 10` (the 10 bridge rails come first, then the places, then the buildings of the streamed cells).
- **Model-by-zone table:** Downtown big lot (22 m) -> shopping / hospital / prefeitura / centro_pesquisa; Downtown small lot (11 m): middle (distance from (0,0) < 150 m) -> predio_alto, escritorio, banco, hotel, centro_tecnologia, biblioteca; middle ring -> shops (loja_esquina, mercado, restaurante, banco, hotel) or public (policia, bombeiros, posto_saude, biblioteca); outer -> homes or public; Industrial -> fabrica / cooperativa_reciclagem (big); Port -> galpao rows (14 m apart); Villas and Hilltop -> casa_simples / casa_sobrado / casas_geminadas. Yaw = -facing in radians (north 0, east -90 degrees).
- **Which lots hold special buildings:** `hospital`, `police`, `clothes`, `safehouse` = drawn by `PlacesBuilder` at the OLD coordinates (always built, 4 meshes, colliders + minimap rectangles + entry rings, `buildPlaces(ISLAND_CURB)`); they are on island roads. RESERVED and EMPTY for now (no kit building, `NOT_KIT_SITES`): `school`, `lobby`, `house`, `park`, `plaza`, `helipad`, `tower`, `shop`, `airport`, `military`. The old Car Garage has no lot (it overlaps the Villa main street by about 1.6 m).
- **Colliders:** `kitColliders(plan)` per cell, pushed into the SAME array as the bridge rails (`village.colliders`, identity kept) and spliced out when the cell is freed. The kit models load in the background (`loadKitModels`): colliders exist at once, the merged mesh of every built cell is added when they arrive.
- **NOT checked (be honest):** the real `vitest`, `tsc` and `vite build` were NOT run (only the pure parts through a shim: `lots` 13/13 and `islandBuildings` 7/7 pass; the stub of `KitCity` there lists the keys, the real `KIT_KEYS` check is in the CI test). Everything that uses three.js (`IslandBuildings.ts`, the hook, `islandBuildingsWired.test.ts`, the two changed old tests) was never run, and never looked at on a phone: the look of the city, frame rate and the number of triangles per cell are unchecked (no triangle budget test yet, the plan asked for one). Whether `CityDirector`'s USE button and the mission code find the places on the island (they use `PLACES`) is NOT checked, and the old `tests/cityPlaces.test.ts` was not changed for the island.
- **LEFT for the next session:** school, garage, walk-in house, helipad, park, plaza, tower and shop on their lots (the school and house builders need a position from a lot; the garage needs a decision about the street); triangle budget test; citizen homes (S5); the debug overlay of lots.

#### Handoff S8, part 2 (2026-12-19, branch `docs/city-map-plan`): the hand-built places on their lots
- **Files:** `src/story/blockGeo.ts` (box helpers), `src/story/islandSpecialParts.ts` (PURE per lot: `buildSpecial(lot, base)` -> geometry, colliders, floors, house spot, minimap rect; `SPECIAL_SITES` = school, house, park, plaza, tower, shop, helipad; `specialRects()`; `houseYaw`, `houseSpot`), `src/story/IslandSpecials.ts` (`createIslandSpecials(colliders, base)`: streams them with the 40 m cells, the glTF house + animated door + roof that hides indoors (same logic as CityBuilder), `floorAt(x, z)`, the helicopter group `heli`, `setHero`, `setSfx`), hooks: `IslandBuildings.ts` (`specials`, built/freed with its cells), `IslandBuilder.ts` (`group.add(buildings.specials.group)` as a DIRECT child of the village group because `findHouseAt` looks at grandchildren; `groundAt` adds `floorAt`; `props.heli`; landmarks School and Helipad; `map.buildings` + `specialRects()`; `sfx` setter).
- **Why the old builders fit:** the lots of the island are centred on the old block centres, so the School (`buildSchool`, cell 0,0, lot centre (20, 20)) and the Helipad (140, -20) did not move at all; the House, Park, Plaza, Tower and Shop take their centre from `lotCentre(lot)`. The House turns its door toward the lot's `facing` (`houseYaw`). The Tower is 16 x 16 m and 24 to 38 m high, the Shop 5 to 10 m (both inside the lot's `maxH`).
- **Garage:** NOT on the island (it has no lot and overlapped the Villa street). `GARAGE` / `insideGarage` still use the old coordinates (-260, -260): `CityDirector` would switch to the garage camera there. That point is in the Villa District; nothing stands there, so it only matters if S9/S10 put something there (then guard `insideGarage` by world).
- **Tests:** `tests/islandSpecials.test.ts` (17: seven sites build, colliders inside the lot (+1 m for the School's fence) and clear of roads, house door/yaw/floors, tower height, streaming add/free of colliders, floor height, heli position, island village markers, triangle budget per cell from the real `.glb` files: worst cell < 20000 triangles, the 49 busiest cells < 400000).
- **Checked in headless Chromium (`?world=island`, swiftshader):** school, house (front, inside with stairs and furniture, hero height 0.35 on the floor), helipad with the helicopter, park with trees, paths and fountain, tower and shop. Screenshots `Docs/images/island-s8-house.png`, `island-s8-house-inside.png`, `island-s8-helipad.png`, `island-s8-park.png`.
- **NOT checked:** a real phone and the frame rate; the house door opening animation and sound (code copied from CityBuilder, not seen here); the indoor camera of the house on the island (`findHouseAt` should find it, not seen); walking up the stairs; the School inside; helicopter take-off from the island helipad; the plaza close up. The lobby (My Apartment), airport and military lots are still empty. Citizen homes and the `?debug=lots` overlay are still not done.

#### Handoff S10, half A (2026-12-19, branch `docs/city-map-plan`): the full-screen 2D map and the waypoint
- **Files (`src/map/`):** `mapRender.ts` (`renderWorldMap(ctx, size, data)`: sea + shallows, land, district rectangles clipped to the land, the 14 m sand band, river and lake, roads by class with bridges, the 401 lots, district names; drawn ONCE into an offscreen canvas of at most 2048 x 1434 (`mapCanvasSize`), `worldMapData()` reads the pure world data), `mapMarkers.ts` (`placeMarkers` from the named lots, `buildMarkers(landmarks, goals, waypoint)`: the game's landmarks win over a lot of the same place within 24 m, `markerAt` hit test, `MAP_LEGEND`), `mapController.ts` (pure: `initialView`, `panBy`, `zoomAt`, `pinch`, `centreOn`, `limitView` (zoom 1..8, centre within 120 m of the island), `scaleBar`; the waypoint: `getWaypoint/setWaypoint/subscribeWaypoint/toggleWaypoint`, `WAYPOINT_REACHED` 10 m), `WorldMap.tsx` (React overlay in a portal on `document.body` with z-index 1000: drag / one finger pans, wheel and pinch and + / - zoom, N compass, legend, scale bar, X and ESC close, find-me button, tap a marker or any place -> name, distance, Set / Remove waypoint, live player arrow).
- **Hooks:** `StoryHUD.tsx` opens `WorldMap` instead of the old square big map when the village has `map.land` (the island); the old city keeps the old big map. The small minimap draws the waypoint as a red pin (on the edge when off the map). `src/story/IslandWaypoint.ts` (`createWaypointBeam`, one line each in `IslandBuilder.ts` focus / update / dispose): a red beam 180 m high and a ring over the waypoint; it disappears (and the waypoint is removed) when the hero is within 10 m.
- **Trap:** the HUD has its own look-pad (right half of the screen, `touch-none`) that took the taps of the map: that is why the map is a portal. A new full-screen overlay must do the same.
- **Tests:** `tests/worldMap.test.ts` (17: picture size, draw order with a recording fake context, finite coordinates, lots inside the picture, water fills; pan keeps the point under the finger, zoom keeps the point under the cursor, limits, pinch, centre, scale bar; waypoint toggle and store; markers, dedupe, hit test).
- **Checked in headless Chromium (`?world=island`):** opened from the minimap, zoomed out to the whole island (matches the reference layout: Villa District with winding streets, Mountains, Hilltop, Downtown grid with ring highway, river with 5 bridges, lake, Industrial, Port, Airport, Military Base, Beach, Lighthouse Island), set a waypoint by tapping, the red pin on the minimap, the beam in the world, the waypoint removed when reached. Screenshots `Docs/images/island-s10-map.png`, `island-s10-map-waypoint.png`, `island-s10-beam.png`.
- **NOT checked:** a real phone (touch pan and pinch were only tested as pure functions, not with real fingers), frame rate while panning, the map in the old city (it keeps the old code), mission markers on the island (no island missions yet except the Downtown Circuit), the map after S9 adds the nature, port and base (they draw from the zone rectangles, so they appear as colours only; no trees or cranes on the map), the beam seen at night or in rain. The legend's icon list is fixed text, the road bridges are drawn but not named.
- **Still to do (half B):** island as the default (`?world=island` flag), old save positions reset, the old grid `CityBuilder` world removed or behind a legacy flag, the performance pass, README / AI_CONTEXT / `Docs/game-plan.md` / `Docs/island.md`. This waits for S9 (nature, port, base, airport) to land.

#### Check 2026-12-18 (S5, S7, S8 verified by running everything; branch `docs/city-map-plan`)
- The S7 and S8 sessions had no npm network, so their notes say `vitest`, `tsc` and `vite build` were not run. They were run now on the merged tree: `tsc` clean, **52 test files / 436 tests green**, `vite build` OK.
- One test failed (`tests/islandTraffic.test.ts`, "a car stops in front of the hero standing in its lane"): the test picked a car at the very end of its road; the car braked, reached the junction, turned, and the hero was no longer in its way (correct behaviour, wrong scenario). Fixed in the test: it now picks a car with more than 28 m of road ahead. No game code changed.
- Seen in headless Chromium on `?world=island` (hero teleported to Downtown, Villa District, Industrial, Port): kit buildings stand in the lots (Downtown towers, villa houses with gardens, warehouses), traffic cars (14) and citizens (6) are in the scene, the minimap and the big map show the buildings as dots and the "Downtown Circuit" marker. Screenshots: `Docs/images/island-s8-downtown.png`, `island-s8-villas.png`. **NOT checked:** a real phone, frame rate and triangles per cell (no budget test exists yet), the USE button / missions for the four service places on the island, driving through the traffic, rain and night.
- **Handoff S5 (written by the checker from the code, the S5 session left none):** `src/story/islandTrafficSim.ts` (pure `TrafficSim`: `TRAFFIC_COUNT = 14` cars random-walk on the edges of the road graph, spawn 70 to 170 m from the hero, brake for the hero, a car ahead and crossings, `JACK_TIME` carjack), `islandLifeSim.ts` (pure `LifeSim`: `LIFE_COUNT = 6` citizens walking along the sidewalks of the graph, no homes yet: they do not use the lots), `IslandTraffic.ts` / `IslandLife.ts` (the meshes, hooked into `IslandBuilder`: groups `Traffic` and `Citizens`), OpenWorld on the island: police start on a road and stop at the coast, the Downtown Circuit race runs on the island too. Tests: `tests/islandTraffic.test.ts` (15). Left for later: citizens with homes and workplaces from the lots, more than 14 cars, traffic lights.
- **Left for S8 (still):** the old Car Garage has no lot (it overlaps the Villa main street by about 1.6 m): decide to move the garage or the street. The old lots helper `clearOfRoads` of `src/world/lots.ts` uses a 1.5 m setback for villa lots, not the 5 m of the plan: fine as built, but the plan text says 5.


#### Check of S9 (2026-12-20, by the S10 session)
- The S9 session wrote its code without running anything; the S10 session ran it: `tsc`, `vitest` (57 files / 489 tests) and `vite build` are green after four fixes: (1) `src/story/islandPortBase.ts` and `IslandPortBase.ts` differed only by case (TS error, breaks on macOS / Windows): the pure one is now `islandPortBasePlan.ts`; (2) the Port district lies about 90 m from the sea, so no yard got a crane (rule was "sea within 40 m"): `CRANE_SEA_REACH` 150 m, the boom points toward the sea; (3) `tests/islandNature.test.ts` compared the count of ALL colliders (the kit buildings of the start area leave with the hero): it now looks at the one tree trunk; (4) `tests/islandSpecials.test.ts` expected exactly two landmarks (now has radio, lighthouse, port, base too).
- Looked at in headless Chromium (`?world=island`): the pine forest at the Port, the Lighthouse Island with the red-white tower and the beach, the military base with fence, gate, hangar and barracks, the radio tower area with the river. Screenshots `Docs/images/island-s9-*.png`. NOT looked at: the airport (not built), the buoys, the beach props close up, the container stacks close up, the crane close up, night, a real phone.

#### S9 finish: Airport and mountain wall
- **Airport on the island:** `src/story/islandAirportPlan.ts` (pure: centre = middle of the `airport` lot (-476, 336), model rect x -528..-424, z 300..372, colliders/rects shifted from the old ones, parked plane at centre + (-8, +22) heading -pi/2) and `src/story/IslandAirport.ts` (glTF `airport` at scale 0.4 and the propeller plane, `props.plane`, landmark `plane` = "Airport", colliders join the shared array). `Village.airport` = model origin. `AirportBuilder.airportColliders/airportRects(centre?)` take an optional centre (old city unchanged).
- **AI planes:** `AirTraffic(scene, count, offset)`; the whole circuit shifts by `airOffset(village.airport)` (= centre - (0, 241)); `CityDirector.updateAviation` passes it. Old city: offset (0, 0).
- **Mountain wall:** `MOUNTAIN_BLOCK = 6` m in `src/world/terrain.ts`; island `blockedAt` returns true where `hillHeight > 6`. Roads, the pass and the lots are at 0 so they stay open. Hero and ground cars (the drive loop checks `blockedAt` when not flying) stop at the foot; helicopter and plane fly over. A hero teleported INTO the wall cannot move (nothing does that today).
- **Tests:** `tests/islandAirport.test.ts` (9); `islandSurface` skips steep points; `islandBuildingsWired` counts the 3 airport rects.
- **Screenshots:** `Docs/images/island-s9-airport.png`, `island-s9-airport-ground.png`, `island-s9-mountain-wall.png`.
- **Checked in headless Chromium:** the airport stands on the lot (terminal, tower, jet, parked propeller plane on the runway, minimap icon); the 2 AI planes fly at x -715..-235, z 127..352 (around the island airport); the hero walking north stops at height 5.9 m (z -414) at the wall.
- **NOT checked:** a real phone / frame rate; boarding and flying the island plane; a CAR driving into the mountain in the browser (same `blockedAt` rule, unit-tested only); the AI planes' sound / look over the sea at night.
