# GTA-style systems (free roam, mission 4 onward)

`src/story/OpenWorld.ts`, created by the `roam` beat in `StoryDirector.ts`; HUD at the top right (cash, stars, delivery timer, rain).

| System | How it works |
| --- | --- |
| Wanted stars (1-5) | Hitting a pedestrian (car or sword), carjacking, ramming traffic at speed or ramming a police car raises the level. More hits in 20 s = more stars. |
| Police | One cop car per star (max 5) spawns about 75 m away on a street and chases. 10 s out of reach = one star less. A cop next to a slow or standing hero for 1.3 s = BUSTED: fine of $100 + $50 per star, back to the start. |
| Carjack | Walk next to a moving traffic car and tap Get in car. Traffic has 4 body styles (sedan, SUV, sports, pickup) with different top speed and acceleration (`CAR_STATS`). Every car the hero leaves stays parked and can be entered again. |
| Cash | Green bills on the corner sidewalks (+$50 / +$100, back after 90 s), pedestrian hits +$20, delivery pay. |
| Street race | Drive a car into the red ring at (60, 120): the Downtown Circuit, 2 laps, 11 gates a lap, 3 rival cars, $500 / $250 / $100 for the first three places. Details: `Docs/race.md`. |
| Delivery job | Drive or walk into the orange ring at the Courier Depot (0, 0), then reach the yellow marker in time. Pay by distance, +50% if more than half the time is left. |
| Day and night | A full day is 15 minutes in free roam. |
| Rain | Dry 2-4 min, rain 1-2 min; fog thickens and the light dims. |

Tests: `tests/openworld.test.ts`. Next ideas: shops / ATM, bikes and helicopters, a bigger city with districts.

## City models (src/assets/city, from the owner's models pack)
- **UK house** (`house/uk_house.glb`, 18 x 19 m): outer blocks (about 60% beyond ~140 m from the centre) become lawns with one house each, turned 0/90/180/270 degrees, with a collider and a minimap rectangle. Loaded in the background by `CityModels.ts`; chunks that were built before the file arrived get their houses when it loads.
- **Helicopter** (`helicopter/helicopter.glb`): stands on the Helipad (cell 0,-1, pad at 20,-20, marked on the minimap). Walk up and tap Get in. Forward = take off, faster = higher (up to 46 m), stop = land; you can only get out when landed. Above 8 m it flies over the rooftops. In the air police cannot bust you and you cannot hit pedestrians. Rotors spin by speed.
- The Minecraft-skin character that was in the pack has been deleted (no Minecraft designs).
- **Cars** (`cars/bmw_style_sedan.glb`, `cars/lambo_style_supercar.glb`, light versions of the pack): the sedan style is the BMW-style car, the sports style the Lamborghini-style one. `createVehicle(color, style)` in `CityModels.ts` returns the model (shared geometry, own paint material, wheels spin with speed) once it has loaded, else the blocky car. Traffic, jacked cars and the courier's own car use it. The `_hq` versions (about 45k triangles per car) are in the zip but not bundled: too heavy for many cars on a phone.
