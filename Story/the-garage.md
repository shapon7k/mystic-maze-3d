# The Garage (Episode 17)

An indoor car showroom (scene `garage`). Jay and Mia step in through the roll-up door. Four blocky cars (sedan, sports, SUV, pickup from `CarModels.ts`) turn on lit turntables under a neon sign. A workbench, tool wall, tyres, oil drums and lift posts fill the rest of the room.

**Play:** walk up to a car (within about 5 m). A panel shows its name, nine paint colours and **Choose this car**. Painting rebuilds that car in the new colour. Choosing saves the car and colour (`GarageStore.ts`, localStorage); the City Courier `drive` beat then uses it.

Code: `GarageBuilder.ts` (scene, `Village.garage` API), `garage` beat + `onGarage` callback in `StoryDirector.ts`, panel in `StoryHUD.tsx`, `episodeGarage.ts`, tests in `tests/garage.test.ts`.
