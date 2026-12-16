# City Map Plan: from the flat grid to a GTA-style island

> **সারসংক্ষেপ (বাংলায়):** রেফারেন্স ছবির মতো একটা দ্বীপ-শহর বানাতে কাজটা সাত ধাপে ভাগ করা হয়েছে, আপনার ক্রম মেনে:
> **১. সমতল ভূমি (দ্বীপ, সমুদ্র, সৈকত) → ২. রাস্তা → ৩. সেতু → ৪. ভবনের জন্য জায়গা (lot) রাখা → ৫. ভবন বসানো →** ৬. প্রকৃতি ও বিশেষ এলাকা (পাহাড়, বন, বিমানবন্দর, বন্দর) → ৭. পুরো পর্দার 2D মানচিত্র।
> মূল নিয়ম: **একটাই "WorldPlan" তথ্য-ফাইল** থেকে 3D শহর, মিনিম্যাপ আর বড় মানচিত্র তিনটাই আঁকা হবে। তাহলে মানচিত্র আর শহর কখনো আলাদা হয়ে যাবে না। প্রতিটা ধাপ আলাদা branch ও আলাদা test সহ, আর আগের শহর প্রতি ধাপে চালু থাকবে।

Reference: the GTA-style island map (island, sea, beaches, mountains and forest, a river, a lake, downtown grid, industrial area, port, airport, military base, ring roads, bridges, a small lighthouse island).

This file is a PLAN. Nothing in it is built yet. Each phase ends with something you can run and look at.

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

The reference is far too large for a phone at real scale (its scale bar means about 15 km across). Plan: **keep the 40 m cell and make the island 1600 x 1120 m (40 x 28 cells)**, about 3 times the current city. The same 7 x 7 streaming window keeps the cost per frame the same.

Rough district positions taken from the reference image (x right, y down, 0..1) and the world position they give for 1600 x 1120 (centre of the map = 0, 0; `x = (nx - 0.5) * 1600`, `z = (ny - 0.5) * 1120`):

| District | Image (nx, ny) | World (x, z) m | Zone type |
| --- | --- | --- | --- |
| Downtown City (home, safe house, shops, hospital, police) | 0.50, 0.50 | 0, 0 | grid, high-rise |
| Industrial Area | 0.82, 0.50 | +510, 0 | grid, warehouses |
| Port | 0.25, 0.55 | -400, +56 | peninsula, containers |
| Airport | 0.27, 0.78 | -370, +314 | reserved, flat |
| Military Base | 0.60, 0.80 | +160, +336 | reserved, fenced |
| Richman | 0.33, 0.26 | -270, -270 | villas, curving streets |
| Vinewood | 0.65, 0.20 | +240, -336 | hills, villas |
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
- Create `src/world/` with the types and `mapCoords.ts` (the world-to-map formula from the 2D map task: `mapX = (x - minX) / (maxX - minX) * W`, `mapY = (maxZ - z) / (maxZ - minZ) * H`, plus rotation and zoom) and its tests (round trip, corners, rotation).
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
- **Hand layout, in this order:** (1) the Downtown grid, which is today's grid in the middle (kept on the 40 m cell so every existing site stays valid); (2) the Industrial grid (a smaller 40 m grid); (3) the big ring road around both; (4) the coastal road; (5) roads to the Port, Airport and Military Base; (6) winding streets for Richman and Vinewood; (7) mountain pass road.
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
  - Richman / Vinewood: small lots with a garden, facing the street.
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
- **Hills and mountains:** a height function with a smooth blend from the flat plains; the hero and camera follow it (they already can); the zone is non-drivable (the road to Vinewood stays flat or has a graded ramp).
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
2. **Downtown stays on the 40 m grid:** **yes** (all current sites, traffic and tests stay valid); the curved roads only appear in Richman, Vinewood and the ring roads.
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
