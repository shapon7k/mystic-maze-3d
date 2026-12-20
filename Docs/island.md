# The island (the default world since S10)

The game now starts on a 1600 x 1120 m island (40 x 28 cells of 40 m, north = -z). The old square city and its flag (`?world=city`, `src/world/flag.ts`) were **removed** (S10 B1 finished): the island is the only world. `?world=...` in the address is ignored.

## Saves
The island never writes a save (`App.tsx` `saveNow` returns early for the island episode), so the menu has no Continue; an old city save in localStorage is simply ignored. `src/game/saveGame.ts` stays for the Dead Drop resume and its tests.

## How it is built: one data plan, everything is drawn from it
`src/world/` is pure data (no three.js), tested without a renderer:
- `worldPlan.ts`, `terrain.ts` (coast, zones, `heightAt` with the hills), `mapCoords.ts`, `flag.ts`
- `roadLayout.ts`, `roadGraph.ts` (213 nodes, 360 edges: avenue / highway / street / service, 5 bridges)
- `water.ts` (river, lake, bridge decks), `lots.ts` (401 building lots), `nature.ts` (trees, radio tower, lighthouse, beach props, buoys)

`src/story/IslandBuilder.ts` (`buildIsland`) streams it in 40 m cells around the hero and calls the parts: `islandGround.ts` (ground), `IslandRoads.ts`, `IslandBridges.ts`, `IslandBuildings.ts` (+ `islandBuildingPlan.ts`: kit buildings and the 4 service places), `IslandSpecials.ts` (school, walk-in house, park, plaza, tower, shop, helipad), `IslandNature.ts`, `IslandPortBase.ts` (port yards, cranes, military base), `IslandTraffic.ts` / `IslandLife.ts` (14 cars and 6 citizens on the road graph; pure parts `islandTrafficSim.ts`, `islandLifeSim.ts`), `IslandWaypoint.ts`.

The minimap (`islandMiniMap.ts`) and the full-screen map (`src/map/`: `WorldMap.tsx`, `mapController.ts`, `mapMarkers.ts`, `mapRender.ts`) draw from the same data, so they always match the 3D world. A waypoint set on the big map shows on the minimap and as a beam in the world.

## Districts
Downtown (the old 40 m grid, ring highway), Industrial Area, Port, Airport (model on its lot, parked propeller plane, AI planes circle it), Military Base, Villa District and Hilltop (winding streets), Mountains (hills up to 48 m; hero and ground cars are stopped where the hill is over 6 m, `MOUNTAIN_BLOCK`; the helicopter and the plane fly over), Forest, Beach, Lighthouse Island; river with 5 bridges, a lake.

## Known gaps (end of S10)
- **Airport (S9 finish)**: the old Airport model sits on the island's `airport` lot (`islandAirportPlan.ts`, `IslandAirport.ts`); the AI planes' circuit is shifted by `Village.airport` (`airOffset`). The Military lot is built by S9.
- **Gone with the old city**: corner cash, the Courier Depot, the Car Garage, the old airport with the propeller plane and its AI planes' tests, the old missions test. The Downtown Circuit street race is on the island (S5). `garageLayout.ts`, `AirportBuilder.ts` and `cityPlaces.ts` are still in the code (used by CityDirector / Dead Drop / the island places) but no longer built by a city.
- **Old city removed (S10 B1 done):** `CityBuilder.ts`, `src/world/flag.ts`, the old square big-map in `StoryHUD.tsx`, and the tests `city`, `cityBounds`, `garage`, `airport` are deleted; `openworld`, `lobby`, `cityPlaces`, `school`, `missions` now run on `buildIsland()`. Shared numbers (`CITY`, `CITY_SITES`, `HELI`, `PLANE`) moved to `src/story/cityConstants.ts`. The map markers now include the four service places (Hospital, Police Station, Clothing Store, Safe House).
- The old Car Garage has no lot on the island (it overlapped the Villa main street).
- Citizens have no homes and workplaces yet (they just walk the sidewalks).
- `?debug=lots` overlay and the SVG plot of lots are not done.
- **Performance pass (S10 B2) done, but only measured in headless Chromium (software GL), never on a phone.** `renderer.info` at 12 spots: triangles 24k..165k (budget 400k, OK); draw calls 42..158 (budget 120 "in a normal view"): over it in the Villa District (158), at the start (152), at the radio tower (136) and at downtown_high (128), under it in the other 8. What costs calls now (start view): 19 ground cells + 19 road cells (the road keeps its own mesh because of its polygon offset), the player's car 18 meshes, 6 citizens ~6 each (skinned, one mesh per material), the house glTF 17, traffic cars 2..8 each, buildings 1 per cell. Done in B2: `mergeModel.ts` (merge a model's meshes per material: the Airport model 51 -> 16 meshes, parked and AI planes), far traffic cars lose wheels (55 m) and lights/trim (90 m), citizens lose eyes/brows/belt (30 m) and are shown to 75 m (was 95). Next steps if it is still slow on a phone: bake flat-colour models (house, helicopter, cars) into one vertex-coloured mesh, drop `ISLAND_VIEW` corner cells, fewer citizens.

## Tests
`npx vitest run` (island tests: `roadGraph`, `lots`, `islandSurface`, `islandWater`, `islandRoads*`, `islandBuildings*`, `islandTraffic`, `islandHills`, `islandNature`, `islandPortBase`, map tests); `npx tsx tools/plot-world.ts` draws `Docs/images/world-plot.svg`. More: `Docs/city-map-plan.md` (plan, Handoff notes of every session).
