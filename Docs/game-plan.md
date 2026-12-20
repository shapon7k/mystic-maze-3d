# Game plan: Free Roam + Missions, GTA style

Status: **decided by the owner, December 2026.** The Story mode idea is **cancelled**. The game is an open city (free roam) with
GTA-style missions. This file is the single source for the plan; the other docs describe how the parts work.

## 1. What the game is

One open island (1600 x 1120 m: Downtown, Industrial Area, Port, Airport, Military Base, Villa District, Hilltop, Mountains, Forest, Beach, Lighthouse Island; cell streaming, day and night, rain, traffic, pedestrians; see `Docs/island.md`). The player is free from
the first second: walk, drive, fly, earn cash, get chased by the police. **Missions** are optional jobs that start from a marker on the map,
are short, give cash, and always drop the player back into the open city. There is no story arc, no chapters and no plot that forces the
player anywhere.

## 2. Pillar 1: Free roam (what exists)

| Part | Where it is described |
| --- | --- |
| The island, cells, traffic, pedestrians, weather, day and night | `Docs/island.md`, `Docs/open-world.md`, `Docs/gta-systems.md` |
| Wanted stars, police, busted, carjack, cash | `Docs/gta-systems.md` |
| Daily life of the citizens | `Docs/npc-life.md`, `Docs/npc-animations.md` |
| Places that do something (Hospital, Police Station, Clothing Store, Safe House, My Apartment; USE button) | `Docs/city-places.md` |
| Helicopter, plane, airport | `Docs/gta-systems.md`, `Docs/airport.md` |
| Car Garage, walk-in houses, School | `Docs/door-model.md`, `Docs/house-camera.md`, `Docs/city-school-map.md` |
| Lobby (character, outfit, car): opens from the My Apartment building, the game is only paused | `Docs/lobby.md` |
| Main menu (title screen with a live skyline) | `Docs/game-mode.md` |
| Buildings of the Low Poly City Kit, solid only where the model is (no invisible walls) | `Docs/kit-city.md` |
| Car race (Downtown Circuit) | `Docs/race.md` |
| The big map plan (island, districts, roads, bridges; split into 10 work sessions) | `Docs/city-map-plan.md` (branch `docs/city-map-plan`) |
| Save and Continue | `Docs/game-mode.md` |

Rules for free roam: go anywhere from the first second, no invisible walls, death or being busted is never a hard fail (fine and back to
the start), the game saves itself, and the world stays open after every mission.

## 3. Pillar 2: Missions (GTA style)

Defaults for new missions (change them here first, then in the code):

1. **Start:** a marker (ring) on the map and the minimap, like the Courier Depot ring. Walk or drive into it to start. Missions can be done in any
   order and skipped.
2. **One active mission at a time.** One clear objective on screen, with a marker for it. The city keeps running (traffic, wanted stars).
3. **Briefing:** one or two short lines at most, never a long unskippable scene. Control comes back at once.
4. **Reward:** cash when the mission is done.
5. **Fail:** caught, busted, out of time, or the mission car destroyed. The mission ends with a short message and can be started again from its
   marker. No other punishment than the existing busted fine.
6. **Ends in free roam:** the player is never stuck in a mission and nothing is locked behind a mission.
7. **Mission types** (reuse what exists): delivery, drive to a place, chase (cars follow you), street fight, helicopter or plane flight; race
   checkpoints (done: `Docs/race.md`); planned: collect items, escort.
8. **Data first:** a mission is data (id, title, start spot, objectives, reward, fail rules) built from the existing beats (`drive`, `battle`, `roam`,
   `control`, `checkpoint`). Every mission needs a headless play test (see `tests/deadDropPlay.test.ts`, `tests/missions.test.ts`): reachable, completable,
   fails and retries correctly.

## 4. Status

| Item | State |
| --- | --- |
| Free roam, wanted, police, cash, vehicles, weather, NPC life | done |
| Delivery job (Courier Depot ring, yellow marker, timer, pay by distance) | done |
| Chase, ledger visit and street fight jobs (code of Dead Drop jobs 1 to 4) | in the code (see section 6) |
| Save and Continue | done |
| Lobby from the My Apartment building (game paused, then goes on), pro main menu with live skyline | done |
| Kit building colliders from the real model footprint (`tools/kit-footprints.mjs`) | done |
| Big map (GTA-style island, 10 work sessions) | planned: `Docs/city-map-plan.md` |
| Missions on the map (markers, one active mission, reward, fail and retry) as a general system | planned |
| Race mission: Downtown Circuit (start ring, countdown, gates, laps, 3 rivals, prizes, fail and retry) | done (`Docs/race.md`) |
| More mission types (collect, escort), more circuits, shops / ATM, bikes, districts | planned |

## 5. Cancelled

- **Story mode** in every form: chapters, a plot with named villains, long cut-scenes, "Next episode".
- `Docs/city-story-bible.md` (City Signals) and `Docs/dead-drop-act1.md` / `Story/dead-drop-full-story.md` (Dead Drop): kept as history only. Do not
  extend them and do not write new story chapters.
- The old Minecraft story mode already lives in the `minecraft-story` branch.

## 6. Open decision (owner)

The code of the Dead Drop story is still in the game: `src/story/episodeDeadDrop.ts`, the menu button **Story: Dead Drop**, the story job and flags
in the save. Choose one:

- **A. Remove it** (menu button, episode, save fields, tests).
- **B. Keep the four jobs as ordinary missions:** drop the plot (names, ledger scene dialogue, flags), give each job a map marker and a cash reward.

Nothing is removed until this is decided.

## 7. Rules for new work

- New features are part of free roam or of a mission. No new story, chapters or cut-scene plots.
- Assets: no Minecraft/Mojang assets anywhere on `main`, only own or CC0/licensed ones (`AI_CONTEXT.md`, `tests/noMinecraft.test.ts`).
- Family-friendly: "GTA style" means freedom of play and the structure (open city, wanted stars, missions), not the content. No gore, no real brands, no
  realistic weapons.
- It has to run on a phone: cap NPCs and cars, merge meshes, keep the draw calls low.
- Behaviour changes and their tests go in the same commit. Run `npm test` before trusting a result.
