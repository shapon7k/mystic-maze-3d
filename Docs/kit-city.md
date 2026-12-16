# Low Poly City Kit in the City (old + new map merged)

The old City had **one** building of each type and every other block was empty pavement. The collected **Low Poly City Kit** (CC0, see `collected-assets/low-poly-city-kit/SOURCE.md`) now fills those blocks, so the old landmarks and the new buildings share one map.

**What stays as it was:** the School, the walk-in UK house, the tower, the shop, the park, the plaza, the helipad, the Car Garage, the Airport and its runway row (kept clear: the plane takes off along it), roads, traffic, police, missions.

**What is new** (`src/story/KitCity.ts`, hooked into `CityBuilder.buildChunk`):
- Every other block gets either **four small (1x1 lot) buildings**, one in each corner facing its road, or **one big (2x2 lot) building**. Downtown blocks (near the middle) get towers, offices, hotels, the mall, hospital, city hall; the outskirts get houses, workshops, a factory, recycling co-op. The choice is a pure function of the block coordinates (`kitBlockPlan`), so the city is always the same.
- Scale 5.5 (`KIT_SCALE`): a 1x1 lot building is 11 m wide, a 2x2 is 22 m. Each building is drawn on the minimap as its whole lot, but it is solid only where its model really is.

## Colliders: no invisible walls
`kitColliders` (`KitCity.ts`) does not use the whole lot (11 x 11 or 22 x 22 m) as one box any more. Every model has its **real solid footprint**
in `src/story/kitFootprints.ts` (generated, do not edit by hand): a few rectangles for the walls, counters, pillars and the monument.
`node tools/kit-footprints.mjs` makes the file from the .glb models: every triangle is sampled, and what stands between **0.9 m and 2 m** above the
ground counts as solid (a floor slab does not, a roof above the hero's head does not), on a 1 m grid merged into rectangles. At run time the
rectangles are turned by the building's yaw and scaled by `KIT_SCALE`. So the hero can walk into the open recycling shed and the market, across the
plaza of the monument and under roofs, and the free ground of a lot has no invisible wall. Buildings with closed walls (and no model of a room inside)
stay closed: there is nothing inside to enter. A model with no footprint falls back to the whole lot. Run the tool again after changing a model.
Tests: `tests/kitCity.test.ts` (inside the lot, the plaza is open, a walkable way into the shed, the market and the monument plaza).
- **Draw calls:** each model has one material per colour, so it is baked into one vertex-coloured geometry (`bakeKitModel`) and all kit buildings of a chunk are merged into ONE mesh (`kitChunkGeometry`). They appear a moment after the chunk when the models have loaded; chunks are freed as before.
- Only the 25 models used are in `src/assets/city/kit/` (1.5 MB) and in the build; the whole kit stays in `collected-assets/`. To use another model: copy it to `src/assets/city/kit/` and add its name to a list in `KitCity.ts`.

Not used yet: the kit's modular road / terrain tiles, vehicles, trees and street furniture. Test: `tests/kitCity.test.ts`.
