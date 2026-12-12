# Block City Rush: "Dead Drop"

**Status:** story proposal for the City (not playable yet; the game is in free roam, see [../Docs/game-mode.md](../Docs/game-mode.md)).
**Genre:** open-world crime caper in the GTA style: jobs, chases, heists, rival crews, choices. Stylised block-world, no gore, no real weapons on screen (fists, bats and vehicles; the combat system is in [../Docs/combat-system.md](../Docs/combat-system.md)).
**Full script (dialogue, camera plan, endings):** [dead-drop-full-story.md](dead-drop-full-story.md).
**Originality rule:** the genre is borrowed, the story is not. No GTA names, characters, places or scenes. Everything below is original, and there are no Minecraft assets.
**Heroes:** **Jay** and **Lena** (the player chooses one in the Lobby; the other is the partner on the phone and in the car).

---

## 1. Premise

Block City is run by three powers: the **Harbor Syndicate** (smuggling), the **Velvet Dogs** (street crew) and **Mayor Corvin Hale** (clean on TV, dirty in the back office). Jay and Lena are couriers for the **Courier Depot**, small people living on tips.

One night a routine delivery goes wrong: the package is not a package. It is a **black ledger** with every payment the Syndicate ever made to the Mayor's office. Both sides now want it, and the city's police captain wants to sell it. Jay and Lena have 48 in-game hours, one car, one friend with a garage and a plan: **get the ledger to the press and get out of the city**.

**Theme:** loyalty between two people against a city where everyone is for sale.
**Tone:** fast, witty, a little cynical, never cruel.

## 2. Cast (all original)

| Character | Role | Place in the map |
|---|---|---|
| **Jay** | Hero, quick talker, bad at plans | Anywhere |
| **Lena** | Hero, driver and planner, calm under pressure | Anywhere |
| **Mia** | Depot dispatcher, gives the jobs | Courier Depot |
| **Malik** | Mechanic, hides and upgrades cars | Car Garage |
| **Teacher Rose** | The one honest adult, hides the copy | School |
| **Vera Okoro** | Harbor Syndicate boss, polite and patient | Harbor / Airport side |
| **"Fang"** | Velvet Dogs leader, loud, fights with fists | Street blocks |
| **Mayor Corvin Hale** | The man the ledger would ruin | Tower, Helipad |
| **Captain Dane Ruiz** | Police captain who sells information | Police patrols |
| **Pilot "Kite"** | Runs the plane that can leave the city | Airport |

## 3. Structure: 3 acts, 12 jobs

Each job is a short episode (`Beat` list in `src/story/`), played on the real map. Between jobs the player is in **free roam**, with the same activities as now (cars, plane, helicopter, houses with stairs).

### Act 1: The Drop (learn the city)

1. **Night Shift** *(Courier Depot)*: Mia hands over a sealed case. Drive to the School gate. *Teaches: walk, enter car, drive.*
2. **Wrong Drop** *(School)*: The contact is not there; a Syndicate car follows. Short chase back. Teacher Rose is dragged in. *Teaches: chase, collision, minimap.*
3. **What's Inside** *(Car Garage)*: Malik opens the case with Lena: the ledger. Malik: "This is not a delivery, this is a bomb." Choose a car to keep. *Teaches: garage, car choice.*
4. **Street Tax** *(street blocks)*: Fang's crew wants a toll on anyone who looks rich. Fight three crew members with fists. *Teaches: combat.*

### Act 2: The Hunt (the city turns)

5. **Borrowed House** *(houses)*: Hide in an empty house with a second floor; the Syndicate sweeps the street. Sneak up the stairs, use the window to check. *Uses: house interior, stairs, doors.*
6. **Bait** *(street)*: Lena calls the police captain, Ruiz, to trade. He asks for a price. Jay delivers the first page as proof, with a Velvet Dogs ambush on the way (chase + fight).
7. **Rooftop Meeting** *(Helipad)*: Mayor Hale's man offers a clean new life for the ledger. Choice (see section 4): take the offer or refuse.
8. **Inside Job** *(Courier Depot)*: Mia is the leak, but only to protect her brother. Confront her; she gives the Syndicate's schedule instead. *Choice: forgive or cut her off.*

### Act 3: The Getaway (end game)

9. **Cargo Run** *(Airport)*: Pilot Kite needs a fuel truck moved to the runway before dawn. Drive across the city with all three powers hunting you. *Uses: long drive, AirTraffic.*
10. **The Switch** *(School)*: Teacher Rose hides a copy of the ledger in the library. Defend the gate for one minute from a crew raid.
11. **Sky Chase** *(Helipad to city)*: The Mayor's helicopter follows the plane. Fly or ride along; shake it off over the harbor. *Uses: aviation.*
12. **Last Delivery** *(Airport or newsroom)*: deliver the ledger. The ending depends on the choices in section 4.

## 4. Choices and endings

Three flags are stored in the save (`src/game/saveGame.ts`):

| Flag | Where | Values |
|---|---|---|
| `deal` | Job 7 | `took-offer` / `refused` |
| `mia` | Job 8 | `forgave` / `cut-off` |
| `copy` | Job 10 | `kept` / `lost` |

| Ending | Condition | Result |
|---|---|---|
| **Front Page** | refused + forgave + copy kept | The ledger is printed, Hale falls, Jay and Lena stay in a calmer city. Free roam continues with all missions marked done. |
| **Clean Exit** | took offer | They fly out rich and wanted; the city stays as it is. |
| **Alone on the Runway** | cut-off + copy lost | One of them leaves, the other stays; a short and sad ending. |
| **Loose Ends** | any other mix | Hale resigns quietly; Fang and Vera split the city. |

(After any ending the game returns to free roam; "New Game" resets the flags.)

## 5. How it maps to the current game

| Story need | Already in the game |
|---|---|
| Cars, chase, garage | Cars, Car Garage landmark, `StoryDirector.beginDrive` |
| Fights | Combat system, fist/bat |
| House hiding | House interior with stairs and doors |
| Plane / helicopter | Plane, Helipad, AirTraffic (`src/story/CityDirector.ts`) |
| Save and continue | `src/game/saveGame.ts`, Continue / New Game |
| Dialogue and subtitles | `Beat` / `say` beats in `src/story/episodes.ts` |

New work needed: mission HUD (objective line + marker), enemy chase cars, the 3 choice flags in the save, Mia, Fang, Vera, Ruiz, Kite as NPC skins (existing human models are enough), and sounds (see [../Docs/audio.md](../Docs/audio.md)).

## 6. Suggested build order

1. Mission HUD and objective markers, then jobs 1 to 4 (Act 1) with existing systems.
2. Chase cars and the house job (5, 6).
3. Choice flags and the save, then jobs 7, 8.
4. Airport and helicopter jobs (9 to 11), then the four endings (12).

## 7. Notes

- Story content must stay family-friendly for the mobile release: threats and fights, no blood.
- The old Minecraft story mode (The Lost Princess, The Garage) lives on branch `minecraft-story`; its Beat/episode system is the model for these jobs.
