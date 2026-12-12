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

**New in the engine** (`src/story/StoryDirector.ts`, `types.ts`): a `drive` beat can have `chasers` (dark cars that follow and slow the hero's car on a touch), `lines` (the passenger's hints every N seconds), `again` (take the car the last drive left parked) and a `line` on each goal (toast when reached).

**Not done yet:** the grey car choice in the garage (Job 3), Lena blocking an enemy with the car (Job 4), a pursuit meter and a failure state for the chase, resuming in the middle of the act (Continue goes to free roam), and the later acts.
