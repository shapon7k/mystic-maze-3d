# City Missions

The open-world City (`episodeCityFree.ts`, id `city-free`, main-menu button "Play City") is played like the story mode: cut-scenes, dialogue and four missions, then free roaming.

| Mission | What | Beats |
| --- | --- | --- |
| 1 Drive to the School | walk to the blue car, drive to the School gate | `control`, `drive` |
| 2 School Tour | meet Teacher Rose in Class 1, visit Library + Computer Lab | `control`, `say`, `explore` |
| 3 Street Trouble | get the Diamond Sword, run to the gate, beat two zombies | `give`, `control`, `battle` |
| 4 Free roam | walk, jump, fight and drive anywhere; the car stays where it was parked | `roam` |

## Controls (while walking)
- **ATTACK** (J): sword swing; a real hit in a fight. **JUMP** (Space): ~1.1 m leap. **DODGE** (K / Shift): fights only.
- Jump onto low obstacles: a collider with `top` (metres) can be stood on (`AabbCollider.top` in VillageBuilder.ts; the school's desks 0.78, bench 0.52, hedge 0.9). Colliders without `top` are walls. Physics: `StoryDirector.updateHeroMotion` (`JUMP_SPEED`, `GRAVITY`), `Actor.y` = feet above the ground.

## Minimap
- Square, top-left, above the joystick (`MiniMap` in `StoryHUD.tsx`). Tap it to open the whole city (north up), tap again to close.
- Shows roads, buildings, the mission target (yellow) and the **landmarks** (`Village.landmarks`, set in `CityBuilder.ts`): School and Car Garage. Add a place by adding an entry there.
- While walking `StoryDirector.updateMapUi` sends the map; the `drive` beat sends its own (with `inCar: true`, which hides ATTACK / JUMP).

Tests: `tests/missions.test.ts` (headless play-through of all four missions, jump + desk climb, landmarks on the map).
