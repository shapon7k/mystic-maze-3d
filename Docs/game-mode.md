# Game mode

The app has ONE mode: **Game mode**, the open city: free roam from the first second, with GTA-style missions (the plan: `Docs/game-plan.md`).
There is no story mode (cancelled). Today the open city has the delivery job; the general missions system (map markers, reward, fail and retry) is planned.
The old Story mode (episode list, "Next episode") is gone. Internally the scripted scenes are still run by the `StoryDirector` /
`CityDirector` classes (the names are historical); the app's screen state is `GameState = 'TITLE' | 'GAME' | 'LOBBY'` (`src/types/game.ts`).

## Menu
- first time: **Play**
- when a saved game exists: **Continue** (puts the player back where he stopped) and **New Game** (asks twice, because it deletes the save)
- **Lobby** (character, outfit, car: `Docs/lobby.md`), Settings, About
- the Lobby's **Play** works like the menu: it continues the saved game, with the character, outfit and car just chosen, or starts a new one

## The game keeps itself (`src/game/saveGame.ts`, `App.tsx`, `CityDirector.captureSave`)
Wherever the game stops (Exit button, home button, phone call, the app is closed or killed) **Continue** brings the player back there.
- written to `localStorage` key `mm3d-save-v1`: every 2 seconds while playing, when the page is hidden (`visibilitychange`), on `pagehide` / `beforeunload`,
  and when the player leaves to the menu;
- kept: hero position (in a car or aircraft: the spot of the vehicle, on the ground), camera heading, time of day, cash, wanted stars, and the
  player's own car (the garage car, in the style and paint chosen in the Lobby) if he took it out of the garage;
- not kept: cars taken from the traffic, the helicopter and the planes (they are back at their places);
- no save during a cut-scene (`captureSave()` returns null while the player is not in control) and none outside the city;
- Continue starts the free-roam episode (`cityRoamEpisode`) at the saved spot and hour (`resumeEpisode`), then `queueSave` puts cash, stars, heading and the car back as
  soon as the free-roam world exists (`CityDirector.update`);
- damaged data (bad JSON, wrong version, a position outside the map) is ignored; small damage (hour, cash, stars) is repaired;
- no storage (private mode): the game just works without saving.

Tests: `tests/saveGame.test.ts`.
