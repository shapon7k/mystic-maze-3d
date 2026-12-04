# Low Poly City Kit in the City (old + new map merged)

The old City had **one** building of each type and every other block was empty pavement. The collected **Low Poly City Kit** (CC0, see `collected-assets/low-poly-city-kit/SOURCE.md`) now fills those blocks, so the old landmarks and the new buildings share one map.

**What stays as it was:** the School, the walk-in UK house, the tower, the shop, the park, the plaza, the helipad, the Car Garage, the Airport and its runway row (kept clear: the plane takes off along it), roads, traffic, police, missions.

**What is new** (`src/story/KitCity.ts`, hooked into `CityBuilder.buildChunk`):
- Every other block gets either **four small (1x1 lot) buildings**, one in each corner facing its road, or **one big (2x2 lot) building**. Downtown blocks (near the middle) get towers, offices, hotels, the mall, hospital, city hall; the outskirts get houses, workshops, a factory, recycling co-op. The choice is a pure function of the block coordinates (`kitBlockPlan`), so the city is always the same.
- Scale 5.5 (`KIT_SCALE`): a 1x1 lot building is 11 m wide, a 2x2 is 22 m. Each building is solid (collider) and drawn on the minimap.
- **Draw calls:** each model has one material per colour, so it is baked into one vertex-coloured geometry (`bakeKitModel`) and all kit buildings of a chunk are merged into ONE mesh (`kitChunkGeometry`). They appear a moment after the chunk when the models have loaded; chunks are freed as before.
- Only the 25 models used are in `src/assets/city/kit/` (1.5 MB) and in the build; the whole kit stays in `collected-assets/`. To use another model: copy it to `src/assets/city/kit/` and add its name to a list in `KitCity.ts`.

Not used yet: the kit's modular road / terrain tiles, vehicles, trees and street furniture. Test: `tests/kitCity.test.ts`.
