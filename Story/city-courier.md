# City Courier (GTA-style open world)

An open-world blocky city, but still light: a finite 576 m map (perimeter wall) built from 15 x 15 road cells, and only the 7 x 7 cells around the player are alive (chunk streaming). Every cell is generated from its coordinates, so the city is always the same.

- **Scene:** `city` (`src/story/CityBuilder.ts`): avenues every 40 m, towers (taller downtown), shops, parks with fountains, plazas, street lamps, crosswalks.
- **Traffic and people:** a pool of 12 cars and 12 pedestrians follows the player along the nearest avenues. All scripted.
- **Driving:** the `drive` beat. Joystick up/down (or W/S) = gas / brake and reverse, left/right (A/D) = steer. The car bumps into buildings and traffic. `ordered: false` lets the player do the markers in any order.
- **Mission markers:** yellow beams in the world and a round minimap (top right) that rotates with the car, shows the nearest marker, its distance and the speed.

## Episode: The Courier Run (`src/story/episodeCity.ts`)

Mia gives Jay a delivery job. He walks to his blue car, then drives anywhere to four markers in any order: Bakery (north-west), City Bank (north-east), Grand Hotel (south-east), Harbour (south-west). Nothing violent.

## City as its own game (open world)

The main menu has a **City · Open World** button (episode `city-free`, `standalone`, hidden from the Story list). No story or missions: jog around the whole city, get into the blue car near the start with **Get in car** (or E / F), drive anywhere, **Get out** to walk again. The minimap works on foot and in the car. The `roam` beat in `StoryDirector.ts` never ends; use Exit to leave.
