# The Airport (south edge of the map)

`src/assets/city/airport/GLB/airport_full.glb` (the other GLB / OBJ files in that folder are the same parts one by one and are not used) is placed
at the **south edge of the City map**. Code: `src/story/AirportBuilder.ts` + hooks in `CityBuilder.ts` (marked "airport"). Tests: `tests/airport.test.ts`.

## The model (measured from the file)
13 parts, 9254 triangles, flat colours (no textures, no animation), 260 x 180 m, x -130..130, z -90..90, y -1..36.9.

| Part | Where (model space) |
| --- | --- |
| ground (grass box) | whole area, y -1..0 |
| runway (with edge lights) | x +-125, z 38.7..71.3 (the air side, south) |
| taxiway / apron | x +-75, z -28..50 |
| parking road | x +-125, z -78..-51 (the land side, north) |
| terminal | x -42..32, z -52..-12.5, 14.8 m high |
| control tower | x -60.6..-49.4, z -43.6..-32.4, 36.9 m high |
| hangar | x 80..116, z -32..-4, 13 m high |
| 3 planes (blue, red, on the runway), fuel truck, baggage truck | parked on the apron |
| 25 trees | rows at z -84 (16) and z -60 (9) |

## Placement
- **Scale 0.4**: 104 x 72 m (a plane about 11 m, the tower 15 m; a car is 4.2 m). Model origin at world (0, 241), so the airport covers
  **x -52..52, z 205..277** (`AIRPORT.rect`): between the avenue z = 200 and the south wall (z 289), land side (terminal, parking) toward the city.
- The model stands 10 cm above the road (`AIRPORT.y`): its grass hides the avenues x -40 / 0 / 40 and z 240 inside the area, and the hero walks at that height
  (`heightAt`).
- The 8 city blocks under it (cells i -2..1, j 5..6) are not built: a lawn takes their place (`airportCovers`). No lamp posts there.
- Scripted traffic and pedestrians are not shown inside the area (they would drive through the buildings).
- Colliders (permanent, 2D boxes): terminal, tower, hangar, 2 trucks, 3 planes (fuselage + wings), 25 tree trunks. The minimap shows the three buildings.
  `tests/city.test.ts` lets these colliders lie over the roads (they replace them there).

## Change it
- Move or resize: edit `AIRPORT` (scale, center, rect = model size x scale). Keep it inside the map and on whole city blocks if you can.
- A different model: re-measure it (see `Docs/house-model-report.md` for how) and update the part boxes in `AirportBuilder.ts`.
