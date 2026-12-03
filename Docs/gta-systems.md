# GTA-style systems (free roam, mission 4 onward)

`src/story/OpenWorld.ts`, created by the `roam` beat in `StoryDirector.ts`; HUD at the top right (cash, stars, delivery timer, rain).

| System | How it works |
| --- | --- |
| Wanted stars (1-5) | Hitting a pedestrian (car or sword), carjacking, ramming traffic at speed or ramming a police car raises the level. More hits in 20 s = more stars. |
| Police | One cop car per star (max 5) spawns about 75 m away on a street and chases. 10 s out of reach = one star less. A cop next to a slow or standing hero for 1.3 s = BUSTED: fine of $100 + $50 per star, back to the start. |
| Carjack | Walk next to a moving traffic car and tap Get in car. Traffic has 4 body styles (sedan, SUV, sports, pickup) with different top speed and acceleration (`CAR_STATS`). Every car the hero leaves stays parked and can be entered again. |
| Cash | Green bills on the corner sidewalks (+$50 / +$100, back after 90 s), pedestrian hits +$20, delivery pay. |
| Delivery job | Drive or walk into the orange ring at the Courier Depot (0, 0), then reach the yellow marker in time. Pay by distance, +50% if more than half the time is left. |
| Day and night | A full day is 15 minutes in free roam. |
| Rain | Dry 2-4 min, rain 1-2 min; fog thickens and the light dims. |

Tests: `tests/openworld.test.ts`. Next ideas: shops / ATM, bikes and helicopters, a bigger city with districts.
