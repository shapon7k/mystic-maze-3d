# Street race: the Downtown Circuit

A GTA-style **race mission** of the free-roam City (see `Docs/game-plan.md`, mission type "race checkpoints"). It follows the mission defaults:
a marker on the map starts it, one clear objective, a short briefing, cash as the reward, fail and try again, and the player is always back in free roam.

Code: `src/story/race.ts` (rules, pure logic), `src/story/raceTrack.ts` (the look), `src/story/OpenWorld.ts` (`updateRace`, HUD data, minimap),
`src/components/StoryHUD.tsx` (the race chip and the big countdown text). Tests: `tests/race.test.ts` (the rules, whole races headless) and
`tests/openworld.test.ts` (the race inside the City).

## The track

A closed loop of **880 m on the normal avenues** (no new roads), east of the City centre, clear of the airport, the Courier Depot and the walls:

```
start (60,120) -> (120,120) -> (120,40) -> (40,40) -> (40,-40) -> (120,-40) -> (120,-120) -> (0,-120) -> (0,120) -> start
```

- **Start / finish line:** a chequered strip across the avenue under a black-and-white gantry. While no race runs, a **red ring** (radius 8 m) with a
  beam marks it, and the minimap shows a flag landmark "Downtown Circuit".
- **11 checkpoint gates**, 80 m apart (the 11th is the finish line): orange-and-white arches over the avenue. The **next gate** gets a green
  beam and ring and is shown on the minimap as "Checkpoint". The gates must be passed in order (the hero must be within 8 m of the gate).
- **Kerbs:** red-and-white stripes on the inside of each of the 8 corners.
- Nothing on the track is solid: no barriers, so the hero can cut across the empty blocks, but he still has to pass every gate in order.
- **Traffic is switched off** in the rectangle around the circuit while a race runs (`Village.setQuietZone`), and comes back when it ends.

## The race

1. **Start:** drive a car into the red ring (on foot: "Take a car to start the race." Helicopter and plane do not count).
   Toast: "Downtown Circuit: 2 laps, 3 rivals. First place pays $500."
2. **Countdown** 3, 2, 1, GO! (big text in the middle). The three rivals wait on the grid just ahead of the line.
3. **Race:** 2 laps = 22 gates. The HUD chip shows `Lap 1/2 · 2nd of 4 · 0:42 (3:18 left)`. A toast tells the lap time at the end of lap 1.
4. **Finish:** the place decides the prize.

| Place | Prize |
| --- | --- |
| 1st | $500 |
| 2nd | $250 |
| 3rd | $100 |
| 4th | nothing ("Try again.") |

## Rivals

Three AI cars on the right-hand lane of the centre line, with their own pace (top speed on a straight): **Red Fox** (sports, 17.5 m/s),
**Blue Moon** (sedan, 16.2) and **Green Bolt** (SUV, 15). They slow to 60% in the corners and have a **rubber band**: up to +12% when the hero is
ahead of them, up to -14% when they are far ahead. Alone on the track (the hero standing still) a lap takes them 66 to 76 s and the whole race 2:12 to 2:33. They never collide with the hero or each other (they are ghosts
for the physics, so nobody can be pushed off the track), and they cannot be carjacked.

## Fail rules (the race is called off, no punishment except the usual busted fine)

| Reason | Rule |
| --- | --- |
| Time | 240 s after GO |
| Busted | the police catch the hero (the wanted system keeps running during a race) |
| Left the track | more than 70 m from the circuit for 10 s |
| Dropped | out of the car for 8 s |

After a finish or a fail the race can be started again from the ring after 6 s. The best winning time of the session is kept in `OpenWorld.bestRace`
(not saved yet).

## Changing it

Everything is data in `DOWNTOWN_CIRCUIT` (`race.ts`): the corners, laps, gates per lap, rivals, prizes, time limit and ring radius. Another circuit is a new
`RaceDef` (its corners must lie on avenue centre lines, `tests/race.test.ts` checks that). Ideas not done: a best-time record in the save, more circuits,
night races under the street lamps, rivals that bump, a countdown engine sound, a result card with the lap times.
