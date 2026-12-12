# Dead Drop: full story, dialogue and camera plan

Dec 11, 2026 · @Joynul

## Overview

**Dead Drop is a 12-job crime caper in which two couriers, Jay and Lena, try to get one stolen ledger to the press in 48 hours while three powers hunt them across Block City.** The story is original: it borrows the genre of open-world crime games, not any name, character or scene from them. It uses no Minecraft assets. Fights use fists and bats only, with no blood, so it stays safe for the mobile release.

**Premise.** Block City is run by the **Harbor Syndicate** (smuggling), the **Velvet Dogs** (street crew) and **Mayor Corvin Hale** (clean on TV, dirty in the back office). Jay and Lena deliver parcels for the Courier Depot. One night a routine parcel turns out to hold a **black ledger** of every payment the Syndicate ever made to the Mayor's office. Everyone wants it, and the police captain wants to sell it. The couriers have one car, one mechanic friend and one plan: reach the newspaper and leave the city.

**Heroes.** The player picks Jay or Lena in the Lobby. The other one is the voice on the phone in free roam and sits in the passenger seat during drives. All dialogue below works for either pick; where a line differs, both versions are given.

**Tone.** Fast, witty, a little cynical, never cruel. Two people who trust each other in a city where everyone is for sale.

### Cast

| Character | Role | Voice | Where on the map |
| --- | --- | --- | --- |
| Jay | Hero, quick talker, bad at plans | Light, jokes when scared | Anywhere |
| Lena | Hero, driver and planner | Calm, dry humour | Anywhere |
| Mia | Depot dispatcher, gives the jobs, secretly leaking | Upbeat, hurried | Courier Depot |
| Malik | Mechanic, hides and upgrades cars | Warm, practical | Car Garage |
| Teacher Rose | The one honest adult, keeps a copy of the ledger | Gentle, firm | School |
| Vera Okoro | Harbor Syndicate boss | Polite, patient, never raises her voice | Airport side, harbor |
| Fang | Velvet Dogs leader | Loud, proud, fights with fists | Street blocks |
| Mayor Corvin Hale | The man the ledger would ruin | Smooth, TV voice | Helipad, tower |
| Captain Dane Ruiz | Police captain who sells information | Tired, bored, greedy | Police patrols |
| Pilot Kite | Flies the plane that can leave the city | Cheerful, reckless | Airport |

### Locations used

Courier Depot, School, Car Garage, street blocks, houses with a second floor, Helipad, Airport and its runway, the harbor edge. All of them already exist as landmarks in the City map (see the landmarks list in `tests/missions.test.ts`).

## Camera language

**Every scene uses one of eight named shots, so the camera can be scripted as data: a shot name, a target, and a duration.** Heights and distances are in metres of the block world (1 block = 1 m); the hero is about 1.8 m tall. Angles are pitch (up/down tilt) and yaw is relative to the hero's facing unless noted.

| Shot | Used for | Distance | Height | Pitch | Lens (FOV) | Motion |
| --- | --- | --- | --- | --- | --- | --- |
| **Follow** | Walking, free roam | 5.5 behind | 2.6 | -12° | 60° | Smooth follow, 0.15 s lag |
| **Drive** | Car driving | 8 behind | 3.4 | -10° | 65° (75° at speed) | Swings out when braking, slight roll in turns |
| **Two-shot** | Two people talking | 3.2 | 1.6 | -3° | 45° | Static, 15° off-axis, both faces in frame |
| **Close-up** | Key line, reaction | 1.4 | 1.7 | 0° | 35° | Static or 0.3 m push-in over the line |
| **Over-shoulder** | Dialogue with an NPC | 1.1 behind speaker | 1.75 | -4° | 42° | Static; swaps sides on each speaker |
| **Establishing** | Arriving at a place, time/place title | 30 to 60 | 18 to 40 | -25° | 55° | Slow orbit, 10°/s, or crane up 6 m |
| **Chase** | Chases and fights | 6 | 2.2 | -8° | 70° | Shake 0.04 m on impact, 0.4 s |
| **Aerial** | Plane and helicopter | 22 behind | 8 above | -15° | 75° | Wide sweep; banking tilts the horizon up to 20° |

### Rules

1. **Control is never taken for more than 8 seconds.** A talk scene lasts at most 4 lines, then the camera returns to Follow. Cut-scenes can be skipped with one tap.
2. **180-degree rule.** In a two-shot, the camera stays on one side of the line between the speakers, so Jay stays left and Lena stays right. Over-shoulder swaps sides only on speaker change.
3. **Cuts, not floats, between shots.** Use a 0.2 s fade-through-black only for time jumps (for example "6:12 AM"). Everything else is a hard cut, because a smooth blend through walls shows geometry.
4. **Walls and roofs.** The camera never goes inside a building unless the hero is inside. Use a short ray from the hero to the camera and pull in when it hits a collider.
5. **Houses.** Inside houses use the existing three corner cameras (`houseCam`), raised by `HOUSE_UPPER_RISE` (2.76 m) on the second floor. In a house scene, shot names map to these corners: Two-shot to the corner that sees both people, Close-up to the nearest corner with FOV 35°.
6. **Fights.** Chase shot, pitched down 8°, pulled back 1 m per extra enemy (cap 3). On a knock-down the camera shakes once.
7. **Aircraft.** Aerial shot only after take-off; the horizon tilts with the bank and never more than 20°.
8. **Mobile safe area.** The hero and the speaking face stay in the middle 60% of the screen so touch controls and subtitles do not cover them. Subtitles sit in the lower fifth.

### How a beat is written

Each beat in the script below has this form, so it can be copied into an episode file:

`CAM <shot> -> <target>, <duration> s, [note]` then `LINE <speaker>: <text>`.

Targets are `hero`, `partner`, a named NPC, a landmark, or a world point `(x, z)`. Durations are the whole beat. Subtitle time is about 0.35 s per word, minimum 1.8 s per line.

## Act 1: The Drop

**Act 1 teaches the controls through four jobs, from a night delivery to the first fight, and ends with the couriers knowing the parcel is a ledger.** Lines are written for the pick "Jay"; if the player picks Lena, the speaker labels swap (HERO and PARTNER) and no line needs changing, because the lines avoid gendered words. Objectives show on the HUD as one line.

### Job 1: Night Shift (Courier Depot to School gate)

*Teaches: walk, enter a car, drive. Time: 22:40. Weather: dry, street lamps on.*

**Scene 1.1: The Depot**

`CAM Establishing -> Courier Depot, 5 s, crane up 6 m, title "Block City, 10:40 PM"`

`CAM Over-shoulder -> Mia, 6 s`

- **Mia:** "Last one tonight, I promise. Sealed case, no signature, School gate by eleven."
- **Jay:** "At night? The School is closed."
- **Mia:** "The customer pays triple. Triple, Jay. Don't ask what's in it."
- **Jay:** "I wasn't going to."
- **Mia:** "You were. Go."

`CAM Follow -> hero, control returns`

*Objective: Take the case to the blue car.*

**Scene 1.2: In the car**

`CAM Two-shot -> hero and partner in the car, 5 s, side window`

- **Lena (passenger):** "Triple pay for a closed school. Either it's a gift or it's a trap."
- **Jay:** "You always pick the trap."
- **Lena:** "I'm usually right."

`CAM Drive -> car, control returns`

*Objective: Drive to the School gate. Marker on the map. Completed on arrival.*

**Scene 1.3: The gate**

`CAM Establishing -> School gate, 4 s, slow orbit 10 degrees per second`

The street is empty. A black car sits at the corner with its lights off.

- **Lena:** "Don't look. Black car, left corner, engine running."
- **Jay:** "Of course there is."

*Job complete text: "The contact never showed. Someone else did."*

### Job 2: Wrong Drop (chase from School to Car Garage)

*Teaches: chase, collision, minimap. Time: 23:05.*

**Scene 2.1: The ambush**

`CAM Close-up -> Jay, 2 s, push-in 0.3 m`

- **Jay:** "They're getting out."

`CAM Chase -> car, control returns`

- **Lena:** "Drive. Now. Left on the next street, then follow the lights."

*Objective: Lose the black car. A pursuit meter on the HUD fills as distance grows; at 40 m for 6 seconds the chase ends.*

During the chase (random lines, one every 12 s, not repeated):

- **Lena:** "Stay off the main road, they can't turn that fast."
- **Jay:** "I'm not turning fast either!"
- **Lena:** "Then don't turn, go straight through the alley."

**Scene 2.2: Teacher Rose**

On the way a pursuer clips a street lamp near the School. Teacher Rose, still at her desk with the light on, sees the case through the window.

`CAM Over-shoulder -> Teacher Rose, 5 s`

- **Teacher Rose:** "Jay? Lena? What have you brought to my school at midnight?"
- **Lena:** "Trouble. We're sorry."
- **Teacher Rose:** "Then take it somewhere that isn't a school. Go to Malik's garage. Quickly."

*Objective: Drive to the Car Garage.*

### Job 3: What's Inside (Car Garage)

*Teaches: garage, car choice. Time: 23:30.*

**Scene 3.1: Malik opens the case**

`CAM Establishing -> Car Garage, 4 s`

`CAM Two-shot -> Malik and hero over the workbench, 6 s`

- **Malik:** "This lock is military grade. Who gave you this?"
- **Jay:** "A dispatcher who loves money."
- **Malik:** "Hold the lamp." *(click, the case opens)* "Huh."

`CAM Close-up -> the open case, 3 s, push-in 0.3 m`

A thick black book, a leather strap, and a small silver key.

- **Lena:** "A book. All this for a book?"
- **Malik:** *(flips pages)* "Dates. Amounts. Names. This is not a delivery, this is a bomb."
- **Jay:** "Whose names?"
- **Malik:** "Everyone's. Look. Mayor Hale. Vera Okoro. Captain Ruiz."
- **Lena:** "Then we need to give it to someone who can print it."
- **Malik:** "Or burn it and go back to being couriers."
- **Jay:** "They already chased us. We're not couriers anymore."

**Scene 3.2: Choose a car**

`CAM Establishing -> garage interior, 3 s, slow orbit`

- **Malik:** "Take the blue one for speed or the grey one for staying invisible. I'll keep the other safe."

*Objective: Choose a car. Both are available in the garage; the choice only affects speed and handling.*

*Job complete text: "You know what the case is. Now the whole city does not."*

### Job 4: Street Tax (street blocks, fist fight)

*Teaches: combat. Time: 00:10.*

**Scene 4.1: The toll**

`CAM Establishing -> street block, 4 s`

Four of Fang's crew stand in the road with bats. Fang leans on a lamp post.

`CAM Two-shot -> hero and Fang, 5 s`

- **Fang:** "Street tax. Anyone driving a car like that pays double."
- **Jay:** "We're couriers. We don't have double."
- **Fang:** "Then you have the case. The Dogs hear things."
- **Lena:** "What things?"
- **Fang:** "That you're carrying the Mayor's secrets. Hand it over and I'll let you walk."
- **Jay:** "I'll pass."

`CAM Chase -> hero, 0.4 s shake on first hit, pull back 1 m per extra enemy`

*Objective: Defeat the crew (3 fighters, then Fang). Fists and bats only. Lena stays in the car and drives it up to block one enemy at a time.*

During the fight:

- **Fang:** "Get him!"
- **Lena:** "Left! Behind you!"
- **Jay:** "I see him!"

When Fang is the last one standing:

`CAM Close-up -> Fang, 2 s`

- **Fang:** *(panting)* "The Dogs don't forget this. Take your book. The Syndicate won't be as polite."

`CAM Follow -> hero, control returns`

- **Lena:** "We need somewhere to hide. Not the garage, they know the garage."

*Job complete text: "Fang let you go. Vera Okoro will not." Act 1 ends.*

## Act 2: The Hunt

**In Act 2 the city turns against the couriers, and three choices decide how the story ends.** Each choice is saved as a flag (`deal`, `mia`, `copy`; see Endings). Day breaks during this act: the sky goes from night to pale morning between jobs 5 and 6.

### Job 5: Borrowed House (house with second floor)

*Uses: house interior, stairs, doors. Time: 02:00.*

**Scene 5.1: Hiding**

`CAM Establishing -> empty house from the street, 4 s`

- **Lena:** "This one's been empty since spring. Key's under the flower pot."
- **Jay:** "How do you know that?"
- **Lena:** "I delivered the last parcel here. Hurry."

`CAM Follow -> hero through the front door (the door opens with its animation and sound)`

**Scene 5.2: The sweep**

Syndicate cars stop outside. Headlights cross the windows.

`CAM Two-shot -> hero and partner in the hall, 4 s, house corner camera`

- **Lena:** *(whisper)* "Upstairs. Window. Check the street."
- **Jay:** "Why me?"
- **Lena:** "Because I carry the book."

*Objective: Go upstairs without being seen (stealth: stay away from the windows on the ground floor; the sweep light moves every 6 s).*

`CAM Follow -> hero on the stairs, then second-floor corner camera raised by 2.76 m`

- **Jay:** *(at the window)* "Four men and a woman in a white coat. She is just standing there."
- **Lena:** "That's Vera Okoro. She never comes out unless it's serious."

`CAM Close-up -> Vera through the window, 3 s`

- **Vera:** *(to her men, quiet)* "No shouting. They are children with a book. Offer them the door, not the stick."
- **Jay:** "She is scarier than the guys with bats."
- **Lena:** "Much. Back door."

*Objective: Leave by the back door and reach the car. Completed when the car moves.*

### Job 6: Bait (street ambush)

*Time: 05:30, first light.*

**Scene 6.1: Call the captain**

`CAM Over-shoulder -> Lena on the phone, 5 s`

- **Lena:** "Captain Ruiz? It's Lena from the Depot. We have something you want."
- **Ruiz (phone):** "I want a lot of things. Sleep, mostly."
- **Lena:** "A book with your name in it."
- **Ruiz (phone):** "Ah. Bring me one page. If it's real, we talk about money."
- **Jay:** "Money? He is the police."
- **Lena:** "He's the police that can be bought. That's the only kind in this city."

*Objective: Deliver one page to the captain at the bridge.*

**Scene 6.2: The Dogs return**

On the way the Velvet Dogs block the bridge with two cars.

`CAM Chase -> car, 3 s, shake on impact`

- **Fang:** *(shouting from a car window)* "Last offer! The book or the car!"
- **Jay:** "The car!"
- **Lena:** "No, not the car, JAY, not the car!"

*Objective: Break through the blockade (drive between the cars at speed) or fight the three drivers on foot. Both ways work.*

**Scene 6.3: The bridge**

`CAM Two-shot -> hero and Captain Ruiz, 5 s`

- **Ruiz:** "You are late and you are sweating on my bridge."
- **Jay:** "One page. As agreed."
- **Ruiz:** *(reads)* "Hale's seal. Okoro's signature. Fifty thousand a month." *(folds it)* "I'll hold this until you bring me the rest."
- **Lena:** "No. You'll hold this until we have a buyer who is not you."
- **Ruiz:** "Then I hope you can drive very fast."

He walks away. A police car turns on its lights behind them.

*Job complete text: "The captain is not on your side. No one is."*

### Job 7: Rooftop Meeting (Helipad, first choice)

*Time: 08:00. Choice: `deal`.*

**Scene 7.1: The offer**

`CAM Establishing -> Helipad, 6 s, crane up 8 m, title "Mayor Hale's Tower"`

A black helicopter waits with its rotors idling. Hale's assistant meets them at the edge.

`CAM Two-shot -> hero, partner and the assistant, 5 s`

- **Assistant:** "The Mayor appreciates your discretion. He has prepared a gesture."
- **Lena:** "A gesture."
- **Assistant:** "A new apartment. A bank account. A clean record. A school in your names, if you prefer."
- **Jay:** "And in return?"
- **Assistant:** "The book, and a quiet life."

`CAM Close-up -> Jay, 2 s`

- **Jay:** *(to himself)* "Quiet. I've never had one of those."

**Choice screen (two buttons, camera holds a two-shot):**

- **Take the offer.** Sets `deal = took-offer`. Lena: "If we do this, we never get to look at ourselves again." Jay: "We might, from a nice apartment."
- **Refuse.** Sets `deal = refused`. Lena: "We are not for sale." The assistant: "Everyone is. Eventually."

If the offer is refused, the helicopter takes off and its pilot is told to follow the couriers (used in Job 11).

### Job 8: Inside Job (Courier Depot, second choice)

*Time: 11:00. Choice: `mia`.*

**Scene 8.1: The leak**

`CAM Establishing -> Courier Depot, 3 s`

`CAM Two-shot -> hero and Mia across the desk, 6 s`

- **Lena:** "Someone told the Syndicate we would be at the School gate. There were three people who knew."
- **Mia:** "Lena, I..."
- **Jay:** "Mia."
- **Mia:** *(sits down)* "My brother owes them. They said it was just a parcel. Just a parcel!"
- **Lena:** "You sold us for a parcel."
- **Mia:** "I sold you for my brother. I'd do it again, and I hate that I would."

`CAM Close-up -> Mia, 3 s`

- **Mia:** "Here. The Syndicate's schedule. Where they meet, when they move. Use it. Please."

**Choice screen:**

- **Forgive Mia.** Sets `mia = forgave`. Jay: "We need a dispatcher who can lie to a boss. Stay on the radio." Mia helps in Job 9 and 10 with warnings.
- **Cut her off.** Sets `mia = cut-off`. Lena: "You made your choice. Go home." No help from Mia later, and the Syndicate schedule is incomplete.

*Job complete text: "You have a schedule and a deadline. The plane leaves at dawn tomorrow."*

## Act 3: The Getaway

**Act 3 is one long night-to-dawn run from the Airport to the newspaper, with the third choice at the School and the final delivery at the end.** The sky goes from dusk to sunrise across the four jobs. All camera shots use the same rules as before; the aircraft jobs add the Aerial shot.

### Job 9: Cargo Run (Airport)

*Uses: long drive, AirTraffic. Time: 18:00, dusk.*

**Scene 9.1: Pilot Kite**

`CAM Establishing -> Airport, 6 s, crane up 10 m, title "Block City Airport"`

`CAM Two-shot -> hero and Kite beside the plane, 6 s`

- **Kite:** "You're the couriers with the famous book. I can fly you out before sunrise, but the plane has no fuel."
- **Jay:** "Then fill it."
- **Kite:** "The fuel truck is parked at the harbor. The Syndicate owns that road. Bring it to the runway before 4 AM and we fly."
- **Lena:** "What if we can't?"
- **Kite:** "Then you walk. Or you swim. I'm told the harbor is very cold."

*Objective: Drive the fuel truck from the harbor to the runway.*

**Scene 9.2: The run**

`CAM Drive -> truck, 8 m behind, FOV 70, slower swing than a car`

Three Syndicate roadblocks along the route, each a pair of black cars. Hitting a roadblock slows the truck; driving around by the side streets adds 40 seconds but is safe.

If `mia = forgave`: Mia warns at each roadblock.

- **Mia (radio):** "Roadblock at the third bridge. Take the alley behind the bakery."
- **Lena:** "Mia, are you still on the radio?"
- **Mia (radio):** "I'm making up for it. Turn left. LEFT."

If `mia = cut-off`: the roadblocks come without warning and the speed penalty applies.

- **Lena:** "We have no radio. We're blind."
- **Jay:** "Then we drive faster."

`CAM Establishing -> runway, 4 s, arrival, truck pulls in`

- **Kite:** "You made it! Tank's full in twenty minutes. Go and hide the book."

### Job 10: The Switch (School, third choice)

*Time: 22:00. Choice: `copy`. Uses: combat, defend.*

**Scene 10.1: A copy for safety**

`CAM Establishing -> School at night, 4 s, slow orbit`

`CAM Two-shot -> hero and Teacher Rose in the library, 6 s`

- **Teacher Rose:** "I made a copy of every page last night. The photocopier is older than I am, but it works."
- **Jay:** "That's against the rules."
- **Teacher Rose:** "So is blackmail. Hide this copy in the library. If the original fails, someone will find it."
- **Lena:** "If anyone sees it, you'll be next on the list."
- **Teacher Rose:** "Then see that nobody does."

**Scene 10.2: The raid**

The Velvet Dogs and two Syndicate cars arrive at the gate together, each side thinking the other has the book.

`CAM Chase -> hero at the gate, pull back 1 m per extra enemy, cap 3`

*Objective: Defend the library door for 60 seconds. A countdown shows on the HUD. Waves: 2 fighters, then 3, then Fang with 2.*

- **Fang:** "The book! Give me the book!"
- **Syndicate man:** "It is not yours to take."
- **Lena:** "They're fighting each other! Use that!"

The player may lure the two sides into each other (they fight when close).

**Choice at the end of the minute:**

- If Teacher Rose's door was never breached: `copy = kept`. Teacher Rose: "The copy is safe. Go."
- If the door was breached: `copy = lost`. Teacher Rose: *(coughing)* "They took it. The original is all that's left."

### Job 11: Sky Chase (Helipad to harbor, aviation)

*Time: 03:30. Uses: plane, helicopter, AirTraffic.*

**Scene 11.1: Take-off**

`CAM Establishing -> runway, 4 s`

`CAM Over-shoulder -> Kite in the cockpit, 3 s`

- **Kite:** "Seat belts. Which is mostly a joke. Hold on."
- **Jay:** "Is it supposed to shake like this?"
- **Kite:** "No. Hold on harder."

`CAM Aerial -> plane, 22 m behind, 8 m above, FOV 75`

If `deal = refused`, the Mayor's helicopter appears behind them.

- **Lena:** "Helicopter, six o'clock!"
- **Kite:** "Everyone has a helicopter these days."

*Objective: Reach the harbor lights (shake the helicopter by flying low between the three buildings near the harbor).*

If `deal = took-offer`, no helicopter follows. Instead a silent radio call plays:

- **Hale (radio):** "Remember our arrangement. The book is mine. Land and I'll forget the rest."
- **Lena:** "He's lying."
- **Jay:** "I know. I just wanted to hear it."

**Scene 11.2: Landing**

`CAM Aerial -> plane, descending, 3 s`

A hard landing near the newspaper building.

- **Kite:** "That counts as a landing. Barely. Go!"

### Job 12: Last Delivery (the newspaper)

*Time: 05:30. The ending depends on the three flags.*

**Scene 12.1: The editor**

`CAM Establishing -> newspaper building, 5 s, sunrise, crane up 8 m`

`CAM Two-shot -> hero and the editor, 6 s`

- **Editor Amara:** "You came very close to not arriving. Show me."

She flips the ledger. Her eyes stop on one page.

- **Editor Amara:** "This is the Mayor's handwriting. I have waited ten years for this."
- **Lena:** "Print it?"
- **Editor Amara:** "By noon. But you two have to stay out of sight until then."

The three flags now decide which ending scene plays (see Endings).

## Endings and build notes

**Four endings follow from three saved flags, and after any of them the game returns to free roam.** The flags are `deal` (took-offer or refused), `mia` (forgave or cut-off) and `copy` (kept or lost).

| Ending | Condition | Result |
| --- | --- | --- |
| Front Page | `deal = refused`, `mia = forgave`, `copy = kept` | Ledger printed, Hale falls, the city calms |
| Clean Exit | `deal = took-offer` | They fly out rich and hunted, the city stays as it is |
| Alone on the Runway | `mia = cut-off`, `copy = lost` | One of them leaves, the other stays |
| Loose Ends | any other mix | Hale resigns quietly, Fang and Vera split the city |

Check order: Clean Exit first, then Front Page, then Alone on the Runway, otherwise Loose Ends.

### Ending 1: Front Page

`CAM Establishing -> newspaper front page on a street stand, 5 s, crane down`

`CAM Two-shot -> hero and partner on a rooftop at sunrise, 8 s`

- **Lena:** "Mayor Hale resigns. Captain Ruiz arrested. Vera's name on page three."
- **Jay:** "We did that?"
- **Lena:** "We delivered it. The city did the rest."
- **Jay:** "I'd still like a quiet life."
- **Lena:** "Then let's start with breakfast."

`CAM Establishing -> city skyline, 6 s, title "Dead Drop. Free roam unlocked."`

### Ending 2: Clean Exit

`CAM Aerial -> plane over the sea, 6 s, dawn`

`CAM Two-shot -> hero and partner in the cabin, 6 s`

- **Jay:** "The apartment has a view of the sea. The account has more zeros than I can read."
- **Lena:** "And the book?"
- **Jay:** "Hale burned it."
- **Lena:** "You gave him the book, and he gave you the quiet."
- **Jay:** "The quiet is louder than I thought."

`CAM Close-up -> Lena looking out of the window, 3 s, fade to black`

### Ending 3: Alone on the Runway

`CAM Establishing -> runway at dawn, 5 s, one set of tyre tracks`

`CAM Two-shot -> hero and partner at the plane steps, 7 s`

- **Lena:** "The copy is gone, the book is gone, and Mia is gone. There is nothing here for us."
- **Jay:** "There's you."
- **Lena:** "There was. I'm going to Kite's plane, Jay. Come with me."
- **Jay:** "I can't leave Teacher Rose and the Depot with this mess."

`CAM Close-up -> hero, 3 s`

- **Lena:** "Then keep driving. And call when you stop."

`CAM Aerial -> plane leaving, 6 s, the hero watches from the runway`

### Ending 4: Loose Ends

`CAM Establishing -> City Hall, 5 s`

`CAM Two-shot -> hero and partner on the Depot steps, 7 s`

- **Lena:** "Hale resigns for health reasons. Fang and Vera announced a ceasefire. Nobody went to jail."
- **Jay:** "So we won?"
- **Lena:** "We survived. In this city that's a win."
- **Jay:** "Then I want a prize."
- **Lena:** "You get to drive."

### Free roam after the ending

The cast stays on the map (Malik at the Garage, Teacher Rose at the School, Kite at the Airport) with one repeat line each, and **New Game** clears all three flags.

### Build notes

- **Story data.** Each scene is a list of beats: `CAM` (shot, target, duration), `LINE` (speaker, text, optional voice cue), `OBJ` (objective text), `FLAG` (set a flag). This fits the Beat system in `src/story/` (`say`, camera follow, roam).
- **Cameras.** The eight shots in the camera table become eight preset functions in the camera controller; house scenes reuse the three corner cameras raised by `HOUSE_UPPER_RISE`.
- **Save.** The flags and the current job number go in the existing save (`src/game/saveGame.ts`, key `mm3d-save-v1`), so Continue returns to the last unfinished job.
- **New work.** Mission HUD (objective line and map marker), pursuit meter, chase cars, enemy waves, roadblocks, seven NPC skins (Mia, Malik, Vera, Fang, Ruiz, Kite and Amara use the existing human models), a fuel truck, subtitles, and sounds.
- **Suggested order.** Mission HUD and camera presets, then jobs 1 to 4; chase and house (5, 6); choices and save (7, 8); airport and aviation (9 to 11); endings (12).
- **Safety.** No blood, no real weapons on screen, no copied names or scenes. Keep language mild for the mobile release.

---
The same text lives in the shared doc "Dead Drop: full story, dialogue and camera plan"; the short summary is [city-heist.md](city-heist.md).
