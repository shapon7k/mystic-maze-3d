# The island (the default world since S10)

The game now starts on a 1600 x 1120 m island (40 x 28 cells of 40 m, north = -z). The old square city is still in the code as a **legacy world**: add `?world=city` (or `?world=legacy`) to the address to play it. `?world=island` still works and means the island. The flag is `islandRequested()` in `src/world/flag.ts`.

## Saves
The island never writes a save (`App.tsx` `saveNow` returns early for the island episode), so an old city save is neither used nor deleted: it comes back with `?world=city`. The menu offers Continue only for the old city.

## How it is built: one data plan, everything is drawn from it
`src/world/` is pure data (no three.js), tested without a renderer:
- `worldPlan.ts`, `terrain.ts` (coast, zones, `heightAt` with the hills), `mapCoords.ts`, `flag.ts`, `hillAccess.ts` (S11: where the mountain is too high to go)
- `roadLayout.ts`, `roadGraph.ts` (213 nodes, 360 edges: avenue / highway / street / service, 5 bridges)
- `water.ts` (river, lake, bridge decks), `lots.ts` (401 building lots), `nature.ts` (trees, radio tower, lighthouse, beach props, buoys)

`src/story/IslandBuilder.ts` (`buildIsland`) streams it in 40 m cells around the hero and calls the parts: `islandGround.ts` (ground), `IslandRoads.ts`, `IslandBridges.ts`, `IslandBuildings.ts` (+ `islandBuildingPlan.ts`: kit buildings and the 4 service places), `IslandSpecials.ts` (school, walk-in house, park, plaza, tower, shop, helipad), `IslandNature.ts`, `IslandPortBase.ts` (port yards, cranes, military base), `IslandTraffic.ts` / `IslandLife.ts` (14 cars and 6 citizens on the road graph; pure parts `islandTrafficSim.ts`, `islandLifeSim.ts`), `IslandWaypoint.ts`, `IslandDebugLots.ts` (S11, only with `?debug=lots`).

The minimap (`islandMiniMap.ts`) and the full-screen map (`src/map/`: `WorldMap.tsx`, `mapController.ts`, `mapMarkers.ts`, `mapRender.ts`) draw from the same data, so they always match the 3D world. A waypoint set on the big map shows on the minimap and as a beam in the world.

## Districts
Downtown (the old 40 m grid, ring highway), Industrial Area, Port, Airport (reserved, empty), Military Base, Villa District and Hilltop (winding streets), Mountains (hills up to 48 m, the high slopes are blocked, see below), Forest, Beach, Lighthouse Island; river with 5 bridges, a lake.

## Debug views
- `?debug=lots`: every building lot is drawn as a coloured, half-transparent rectangle on the ground (colour = district, a named site such as the school is lighter). One merged mesh, built once (`IslandDebugLots.ts`). Example: `index.html?debug=lots`.

## Mountains (S11)
The hills of the Mountains district rise up to 48 m. The foothills are open; above `HILL_WALK_MAX` (10 m of `hillHeight`, `src/world/hillAccess.ts`) the ground is blocked: `blockedAt` of the island returns true there, so neither the hero nor the cars can go up (helicopters and planes are free). Roads and lots are exactly level, so nothing a player needs is behind that line. `blockedAt` is ONE rule for the hero and for cars (the director calls it for both), so the hero is stopped too; to let him walk the whole mountain, `StoryDirector` would have to ask for the hero and for vehicles separately.

## Known gaps
- **No airport on the island**: the airport model and the AI planes still use the old city's coordinates; the Airport and Military lots are reserved (the base itself is built).
- **Part of the old city's gameplay is not on the island**: corner cash and the Courier Depot are off (`cityLayout: false`); they only exist with `?world=city`. The Downtown Circuit street race is on the island (S5).
- **Old city code is NOT deleted** (`CityBuilder.ts` and its tests stay, behind the flag); removing it is a separate, bigger step.
- The old Car Garage has no lot on the island (it overlapped the Villa main street).
- Citizens have no homes and workplaces yet (they just walk the sidewalks).
- The SVG plot of the lots (`tools/plot-world.ts`) is not done (the in-game `?debug=lots` view is).
- **Performance pass (S10 B2) not done**: draw calls, triangles and memory were never measured against the budget in `Docs/city-map-plan.md` section 5; nothing was tried on a phone.

## Tests
`npx vitest run` (island tests: `roadGraph`, `lots`, `islandSurface`, `islandWater`, `islandRoads*`, `islandBuildings*`, `islandTraffic`, `islandHills`, `islandNature`, `islandPortBase`, `islandPolish`, map tests); `npx tsx tools/plot-world.ts` draws `Docs/images/world-plot.svg`. More: `Docs/city-map-plan.md` (plan, Handoff notes of every session).
