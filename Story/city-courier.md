# City Courier (GTA-style map)

A small, bounded, blocky city: one 120 m map (not an open world), with scripted traffic and pedestrians.

- **Scene:** `city` (`src/story/CityBuilder.ts`): three avenues each way, towers with lit windows, a park with a fountain, a plaza, street lamps, crosswalks, a perimeter wall.
- **Traffic and people:** 10 cars circle the avenues and 16 pedestrians stroll the sidewalks. All scripted, nothing is simulated.
- **Driving:** the `drive` beat. The hero sits in a blocky car; joystick up/down (or W/S) = gas / brake and reverse, left/right (A/D) = steer. The car bumps into buildings and traffic.
- **Mission markers:** yellow beams in the world plus a round minimap (top right) that rotates with the car and shows the distance to the next marker.

## Episode: The Courier Run (`src/story/episodeCity.ts`)

Mia gives Jay a delivery job. He walks to his blue car, then drives to four markers in order:
Bakery (pick up) -> City Bank -> Grand Hotel -> back to the Garage. Nothing violent.
