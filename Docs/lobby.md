# Lobby (profile screen)

Main menu > **Lobby** opens a profile screen like the one of a battle-royale game: the player's character stands on a lit podium
(3D, live) and the panel on the right changes it. Every change is shown at once and saved in the browser; **PLAY** starts the City
(`city-free`) with it. Drag on the podium side to turn the model; left alone the character turns back to face the camera and the car
keeps turning like in a showroom.

| Tab | What it does |
| --- | --- |
| CHARACTER | Who is played: Jay, Lena, Lena (beach outfit). Same choice as the CHARACTER button of the HUD (`heroChoice.ts`). The picked character waves. |
| OUTFIT | Colours of the **top** (shirt + jacket, Lena: T-shirt), **bottom** (trousers / pants / belt) and **hair** (also eyebrows / eyelashes), per character. The crossed swatch is the model's own colour; ORIGINAL OUTFIT resets all three. |
| CAR | **Style** (Sedan, Sports, SUV, Pickup) and **paint** (12 colours) of the player's own car in the garage. Other cars keep their paint. |

## Files

- `src/story/profile.ts`: the stored profile (`mystic-maze.profile` in localStorage): the dress of each character (`looks`) and the car
  (`car`). Damaged or invalid values are ignored (the default: no dress change, the blue sedan). The colour palettes are here too.
- `src/story/LobbyStage.ts`: the podium scene (lights, rings, `setCharacter`, `setLook`, `setCar`, `setView`, `drag`). Pure three.js, no DOM.
  The glTF car replaces the blocky one as soon as it has loaded.
- `src/components/Lobby.tsx`: the screen (React + Tailwind, compact on phones in landscape).
- `GameEngine.startLobby()` / `endLobby()`: the LOBBY game state renders the stage instead of the title scene; `startStory` closes it.
- `MenuFlow.tsx` (Lobby button), `App.tsx` (opens / closes the Lobby, PLAY).

## How the profile is used in the game

- **Dress**: `StoryDirector` creates the hero with `createMob(kind, getHeroLook(model))`, and `setHeroModel` (CHARACTER button) dresses the new
  body with the look saved for that body. `HumanBody.setLook(look)` re-tints a live person (each person owns copies of the clothes
  materials; a part without a colour goes back to the colour of its texture).
- **Car**: `CityBuilder` builds the garage car in the chosen style and paint; `StoryDirector.beginDrive` drives that style (its own speed
  and handling, `CAR_STATS`); `CityDirector` restores the parked car of a saved game with it. The driven car is marked
  `userData.carStyle`.
- **Memory**: a human body stays loaded for 5 s after its last user is gone, so Lobby > PLAY reuses the loaded model.

## Notes

- Colours are multiplied into the textures, so light, saturated colours show best; a nearly black texture (Jay's hair) stays dark.
- Adding a character: add it to `HERO_MODELS` / `HERO_ORDER` (`heroChoice.ts`), the Lobby lists it automatically.

## Tests

`tests/profile.test.ts` (storage, validation, palettes) and `tests/lobby.test.ts` (the podium with the real Jack rig: view switch, live
re-dressing, drag and return, camera; the dress and the car reaching the game).
