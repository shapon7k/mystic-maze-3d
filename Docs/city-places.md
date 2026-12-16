# City places: Hospital, Police Station, Clothing Store, Safe House

Four places of the City that DO something. Walk into the glowing ring in front of a door and the **USE** button appears at the bottom of the screen.

| Place | Block (cell) | What the button does |
| --- | --- | --- |
| Hospital | 1, 1 | Fills the hero's health for **$30** (does nothing when healthy or poor) |
| Police Station | -1, 1 | Pays the fine and clears the wanted stars, **$100 per star**. A hero who was **busted** wakes up in front of it |
| Clothing Store | 1, -1 | A new top for **$20**: each visit gives the next colour of the Lobby list (`TOP_COLORS`); it is saved in the profile, so the Lobby shows it too |
| My Apartment | -1, -1 (one block from the start) | Free: opens the **Lobby** (character, outfit, animations, car). The game is paused and goes on where it was when the Lobby is closed (`Docs/lobby.md`) |
| Safe House | -6, -7 (next to the Car Garage) | Free: fills the health and sleeps until **8:00 AM** (the sky, the clock and the citizens' script follow) |

The game itself keeps itself all the time (`src/game/saveGame.ts`), so the Safe House does not need a save of its own.

All five are marked on the minimap (🏥 🚓 👕 🏠 🛋).

## Files

- `src/story/cityPlaces.ts` data and rules, pure (no three.js): `PLACES`, `placeEntry`, `nearestPlace`, `placeOffer`, `usePlace`. Prices are constants there.
- `src/story/PlacesBuilder.ts` the five blocky buildings (one merged mesh) and the entry rings with their beams; solid colliders and minimap rectangles.
- `src/story/CityBuilder.ts` builds them (always, not streamed), adds their colliders to the permanent list, leaves their blocks free of random buildings, adds the minimap landmarks.
- `src/story/OpenWorld.ts` `spend(n)` and `clearWanted()`.
- `src/story/CityDirector.ts` `updatePlaces()` tells the UI which place the hero stands at (`onPlace`), `usePlace()` applies the result; it also replaces `afterBusted` so a busted hero wakes up at the Police Station (an own property on the director, StoryDirector.ts is not changed).
- `src/components/PlaceButton.tsx` the USE button (grey with the reason when the action would do nothing).
- `src/App.tsx` keeps the `place` state and passes `onPlace` (`CityCallbacks`) to the director.
- Tests: `tests/cityPlaces.test.ts`; `tests/missions.test.ts` checks the minimap marks.

## To add a place

Add it to `PLACES` (a free cell, a colour, a size), a case in `placeOffer` and `usePlace`, and in `CityDirector.usePlace` the effect of the new result field. Check the cell is not a site of the City (`CITY_SITES`, school, garage, helipad, airport rows): the test does.

## Not done yet (ideas)

- There is no health in free roam (health only matters in fights), so the Hospital is a heal for the next fight. A "wasted" death with a respawn at the Hospital would need a damage system.
- The Clothing Store changes the top only; bottom and hair could be added the same way.
- The places cannot be entered (no interior yet).
