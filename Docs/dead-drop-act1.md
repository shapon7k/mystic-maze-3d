> **CANCELLED (December 2026).** The Story mode idea is cancelled; the plan is Free Roam + Missions, GTA style: `Docs/game-plan.md`.
> This document and its code (`episodeDeadDrop.ts`, the menu button **Story: Dead Drop**) are kept as history until the owner decides to remove them or
> keep the four jobs as plain missions (open decision in `Docs/game-plan.md`, section 6). Do not extend it.

# Dead Drop, Act 1 (playable)

The first four jobs of [Story/dead-drop-full-story.md](../Story/dead-drop-full-story.md) are in the game: the main menu button **Story: Dead Drop** starts them (episode `dead-drop-1`, file `src/story/episodeDeadDrop.ts`). After the act the game goes on in free roam. Play / Continue / New Game stay the open-world game.

| Job | Where | What the player does | Beats used |
| --- | --- | --- | --- |
| 1 Night Shift | yard in front of the Car Garage (no separate Depot building on the map) | Mia gives the case, walk to the blue car, drive to the School gate | `say`, `control`, `drive` |
| 2 Wrong Drop | School gate to the Car Garage | Two black cars chase the courier car; the passenger shouts hints | `drive` with `chasers`, `lines`, `again` |
| 3 What's Inside | inside the Car Garage | Malik opens the case: the ledger | `control`, `say` |
| 4 Street Tax | street in front of the garage | Fang and three crew block the road: two fist fights | `battle` x 2 |

**Hero and partner.** The player's character (Jay or Lena) is `hero`; the other is `partner` (passenger in the car, then in the garage). Lines have no gendered words.

**Camera.** The doc's shots map to the existing shot kinds: Establishing = `crane` / `orbit`, Two-shot = `two`, Close-up = `close`, Over-shoulder = `two` from the other side, Chase = `action`, Follow / Drive = `follow`. Passenger lines in the car keep the camera on the hero.

**New in the engine** (`src/story/StoryDirector.ts`, `types.ts`, `StoryHUD.tsx`):
- `drive` can have `chasers` (dark cars that follow and slow the hero's car on a touch), `pursuit` (a meter: it fills while a chaser is within 14 m, drains beyond 25 m; full = "They caught you!" and the chase restarts; all chasers 45 m away for 5 s = "You lost them!"), `lines` (the passenger's hints every N seconds), `again` (take the car the last drive left parked) and a `line` on each goal.
- `choice` beat: a question with buttons. An option can set a story flag (`StoryDirector.flags`) and the car the next drives use (Job 3: blue sports car for speed or grey sedan). Act 2 uses it for the `deal` and `mia` flags.
- Night lights (all night scenes, `StoryDirector.updateNightLights`): a warm spotlight over the hero (his own light and a soft shadow) and four point lights that hop to the nearest street lamps (`Village.lamps`); they fade in with the darkness and are off by day. Five lights, so on a weak phone lower the numbers there first.
- Episode `minLight`: the lowest ambient light, so the night story stays readable.

**Tests:** `tests/deadDrop.test.ts` (data) and `tests/deadDropPlay.test.ts` (headless play: Job 1 drive, the choice, pursuit caught / lost, passenger hints, Jobs 3 and 4 with Lena as hero).

**Save and Continue.** The save (`src/game/saveGame.ts`, `story: { job, flags }`) keeps the NEXT job of the story and the choices (for example `car = grey`). `checkpoint` beats set it after each job. Continue in the middle of the act starts again at that job (`deadDropAct1(model, { fromJob, flags })`): the hero stands at the job's start spot, the clock is the job's hour, the car choice is restored. Job 5 means Act 1 is done: Continue is plain free roam. Starting **Story: Dead Drop** from the menu replaces the free-roam save with the story save.

**Job 4, the car:** the partner drives in and knocks the third crew member down (`carBlock` beat), so the hero fights two crew, then Fang.

**Tests:** headless play of Job 4 to the end (both fights, the car, free roam, checkpoint 5).

**Not done yet:** a failure state when the hero is beaten in Job 4 (the fight restarts, as in every battle), and the later acts. It has not been played on a real phone: chase speed and camera are only checked in tests and renders.
