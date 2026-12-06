# Mystic Maze 3D — City Story Bible
**Story title:** City Signals  
**Document status:** Narrative proposal for the existing City mode  
**Target:** Low-to-medium scope, mobile-friendly, compatible with the current four-mission City flow  
**Primary playable character:** Jay  
**Secondary playable character:** Lena

---

## 1. Core story

Jay arrives in the city to meet his friend Lena. The city looks normal, but strange radio interference has started appearing around the School. Streetlights flicker, the school computer lab receives a signal that nobody sent, and a few people near an old service tunnel have begun acting like confused, hostile zombies.

Mia, a local courier who knows the streets, helps Jay get to the School. Teacher Rose explains that the strange signal began after a private technology project was restarted in an abandoned research building. The project was created by Dr. Victor Voss, a brilliant engineer who wanted to build a city-wide emergency communication network. Its control system has malfunctioned.

Voss is not trying to destroy the city. He is hiding the failure because he fears losing his reputation and the project he spent years building. His automated signal is confusing a small number of people and machines. The player discovers clues, protects the School, and gradually earns the trust of the people who can help shut the system down.

**Theme:** Courage is not about being the strongest person in the city. It is about helping people, asking questions, and working together.

**Tone:** Family-friendly urban adventure, mystery, light action, humour, and exploration. No graphic violence, gore, or realistic weapons.

## 2. Canon and implementation boundaries

This story is written to fit the currently documented City missions:

1. Drive to the School.
2. School Tour.
3. Street Trouble.
4. Free Roam.

The first three missions use the existing car, school locations, dialogue, exploration, sword and two-zombie battle beats. Mission 4 remains an open-ended free-roam state. The story text below adds narrative context and dialogue, not a claim that new missions or systems already exist.

- Keep the current City map, chunk streaming, traffic, pedestrians, minimap, vehicles, helicopter, weather, cash, wanted system and delivery job unchanged.
- Do not add new mechanics just to support a line of dialogue.
- Dr. Voss, Lena's story scenes, the signal source and any additional missions are narrative content/proposed future content until implemented.
- The current four-mission playable flow can use Jay, Mia, Teacher Rose and the two existing zombies without requiring new character models.
- If Lena is not yet available in the City scene, keep her as a phone/radio contact in dialogue until the existing character-switch feature can support her.
- Use existing generic NPC models where possible. A named character does not require a unique high-poly model.
- Keep all new text short enough for mobile dialogue boxes. Split long exchanges into multiple dialogue beats.

## 3. Character decisions

### Jay — main protagonist
- **Role:** Player character and the person who investigates the signal.
- **Personality:** Brave, curious, practical, occasionally funny. He acts before he has all the answers, but listens when friends warn him.
- **Motivation:** Find Lena, help the School, and understand what is happening in the city.
- **Voice:** Short, natural sentences. Light humour, never cruel.
- **Gameplay:** Default playable hero. Keep existing movement, driving, combat and free-roam controls.

### Lena — co-protagonist and navigator
- **Role:** Jay's close friend and the person who first notices the strange signal.
- **Personality:** Smart, observant, calm under pressure, loves solving puzzles.
- **Motivation:** Find the source of the signal and make sure nobody at the School is hurt.
- **Voice:** Clear and confident. She notices details Jay misses.
- **Gameplay:** Use the existing Jay/Lena character-switch system if supported in City. Otherwise, present her through phone/radio dialogue until a City character-switch beat is implemented.

### Mia — courier and local guide
- **Role:** Knows the streets and helps Jay reach the School.
- **Personality:** Fast-talking, friendly, resourceful, energetic.
- **Motivation:** Keep deliveries moving and help her neighbours.
- **Voice:** Casual, upbeat, street-smart.
- **Gameplay:** Reuse an existing pedestrian model or current story NPC. She can introduce the city and optionally point the player toward the Courier Depot.

### Teacher Rose — School mentor
- **Role:** Teacher who explains the first clues and protects the students.
- **Personality:** Patient, warm, brave, firm when safety matters.
- **Motivation:** Keep the School safe and help the children understand the strange events.
- **Voice:** Reassuring and clear. Never panics.
- **Gameplay:** Existing School Tour character. Reuse the current teacher NPC.

### Malik — mechanic (future supporting character)
- **Role:** Knows the city's vehicles, power lines and service roads.
- **Personality:** Good-natured, practical, a little sarcastic.
- **Motivation:** Help the neighbourhood and prove that ordinary people can solve big problems.
- **Voice:** Friendly jokes, simple technical explanations.
- **Gameplay:** Optional future NPC near the Car Garage. Do not block the current story on this character.

### Dr. Victor Voss — antagonist
- **Role:** Engineer behind the emergency signal project.
- **Personality:** Brilliant, proud, secretive, not purely evil. He believes he can fix everything alone.
- **Motivation:** Hide the malfunction and protect his life's work. Eventually he must accept responsibility and work with the heroes.
- **Voice:** Controlled, formal, defensive. His dialogue becomes more honest as the story progresses.
- **Gameplay:** Future story character. Until implemented, reveal him through recorded messages, computer logs or radio transmissions; do not require a new model.

### Signal-touched citizens — existing zombie enemies
- **Role:** A small number of citizens affected by the malfunctioning signal.
- **Behaviour:** Confused and aggressive, but the story treats them as people who need help, not monsters to hate.
- **Gameplay:** Reuse the two existing zombie enemies in Mission 3. Keep the encounter brief and non-graphic.

## 4. Relationship map

- Jay and Lena trust each other and solve problems as a team.
- Mia is Jay's first local ally and introduces him to the city.
- Teacher Rose trusts Lena's observations and asks Jay to help investigate safely.
- Malik (future) helps translate technical clues into practical actions.
- Dr. Voss is responsible for the malfunction, but the goal is to stop the signal and make him take responsibility—not to kill him.
- The School community is the reason the group keeps going.

## 5. Season One mission outline

### Mission 1 — A Strange Morning
**Existing gameplay:** Walk to the blue car, then drive to the School gate.

**Story purpose:** Introduce Jay, Mia, Lena's warning and the School as the first destination.

**Opening scene — phone call**

**Lena:** "Jay, are you in the city yet?"  
**Jay:** "Just arrived. Why do you sound worried?"  
**Lena:** "The lights near the School keep blinking. And my phone picked up a signal with no caller ID."  
**Jay:** "Could be a broken transmitter."  
**Lena:** "Maybe. But it repeated my name."  
**Jay:** "Okay. I'm coming to the School. Stay somewhere safe."

**Mia approaches**

**Mia:** "Hey! You're Jay, right? Lena said you might show up."  
**Jay:** "That's me. Can you point me to the School?"  
**Mia:** "Sure. Blue car over there is yours for now. Follow the road north. And watch the traffic—today everyone is driving like it's a race."  
**Jay:** "Good to know. Anything else?"  
**Mia:** "If the streetlights start blinking in a pattern, don't ignore it. That's new."

**At the School gate**

**Lena (phone):** "You're here! Go inside and find Teacher Rose. I found something strange in the computer lab."  
**Jay:** "First, let's make sure everyone is okay."

**Mission complete text:** "You reached the School. Find Teacher Rose and learn what is happening."

### Mission 2 — The School Signal
**Existing gameplay:** Meet Teacher Rose in Class 1, then visit the Library and Computer Lab.

**Story purpose:** Reveal that the signal is connected to an old city project.

**Class 1**

**Teacher Rose:** "You must be Jay. Lena told me you were coming. Thank you for checking on us."  
**Jay:** "She said the lights and computers are acting strangely."  
**Teacher Rose:** "They are. The lights flicker at the same time every few minutes. The children are safe, but I want to understand why."  
**Jay:** "Where should I look?"  
**Teacher Rose:** "The Library has the old city records. Then meet Lena in the Computer Lab."

**Library**

**Lena:** "Look at this map. The signal appears near three old service points."  
**Jay:** "And this symbol?"  
**Lena:** "A project logo. 'Voss Civic Network'. It was meant to connect emergency services across the city."  
**Jay:** "So someone switched it back on?"  
**Lena:** "Or it never switched off."

**Computer Lab**

**Teacher Rose:** "The computers turned on by themselves last night."  
**Lena:** "I found a message in the system log. Listen."

**Recorded message — Dr. Voss:** "Civic Network test, phase seven. If the relay becomes unstable, disconnect the local transmitter and contact the control office. Do not attempt a remote restart."

**Jay:** "That sounds like a warning."  
**Lena:** "And the signal is still running. We need to find the transmitter."  
**Teacher Rose:** "There have been reports of people behaving strangely near the front gate. Please be careful. Take only what you need, and stay together."

**Mission complete text:** "The School computers revealed an old project: Voss Civic Network. Something is still transmitting."

### Mission 3 — Trouble at the Gate
**Existing gameplay:** Receive the Diamond Sword, move to the gate, defeat the two existing zombies.

**Story purpose:** Give the player a short action moment and show the signal has a real effect.

**Before the encounter**

**Teacher Rose:** "Jay! Stay alert. Two people near the gate are acting confused and won't respond."  
**Lena:** "Their movements are repeating, like they're following a broken instruction."  
**Jay:** "Can we help them?"  
**Teacher Rose:** "First, keep everyone safe. This is for protection. Do not hurt anyone more than you need to."  
**Lena:** "The signal may be controlling nearby devices—or confusing people. We need to stop the source."

**Item handoff**

**Teacher Rose:** "Take this Diamond Sword. Keep your distance and defend yourself if they rush you."  
**Jay:** "I'll clear a path. Then we find a way to help them."

**After the encounter**

**Lena:** "The signal dropped for a second when they fell back."  
**Jay:** "So the transmitter is close."  
**Teacher Rose:** "Thank you. I'll keep the students inside. Please find the source before anyone else gets hurt."  
**Jay:** "We will. No one gets left behind."

**Mission complete text:** "The gate is safe for now. The signal is still active somewhere in the city."

### Mission 4 — The City Is Yours
**Existing gameplay:** Enter the `roam` beat. The player can walk, jump, fight, drive, explore and use the existing open-world systems.

**Story purpose:** Transition from guided missions to open-world play without forcing a new objective.

**Closing dialogue**

**Lena (phone):** "I found another trace. It points somewhere beyond the School district."  
**Jay:** "Then that's our next stop."  
**Mia (radio):** "If you need a lift, a delivery route or a shortcut, you know where to find me."  
**Teacher Rose (message):** "The School is safe. Thank you, Jay. Please be careful out there."  
**Jay:** "This city has a lot of secrets. Let's find the answers."

**Free-roam prompt:** "Explore the city. Find clues, take delivery jobs, drive, fly, and help the people you meet."

**End-of-season tease (future content):** A radio crackles.  
**Dr. Voss (recording):** "If anyone can hear this, the central relay is still active. I made a mistake. Please don't let it reach the main tower."

This tease is optional and should only be added when the team is ready to continue the story.

## 6. Future chapter plan (not part of the current four playable missions)

These are future story expansions, not existing features.

### Chapter 2 — The Missing Relay
Jay and Lena follow the signal to the Courier Depot and discover that delivery routes pass close to hidden relay boxes. Mia helps them map the safe routes. Gameplay could reuse delivery markers and minimap objectives.

### Chapter 3 — Garage of Secrets
Malik helps the team identify a damaged power unit. Gameplay could reuse the Car Garage and vehicle systems. No new vehicle physics are required.

### Chapter 4 — The Old Control Room
The team finds Dr. Voss's recorded logs and learns that the network was designed to coordinate emergency services, not control people. A short exploration mission could reuse existing interiors and dialogue triggers.

### Chapter 5 — One Last Signal
Jay and Lena reach the central relay. Dr. Voss admits what happened and helps shut it down. The affected citizens recover. The ending is hopeful: the city begins repairing the network together.

## 7. Dialogue writing rules

1. Keep each dialogue line short—ideally one or two sentences.
2. Give each character a distinct voice:
   - Jay: direct, brave, light humour.
   - Lena: observant, logical, confident.
   - Mia: energetic, informal, street-smart.
   - Rose: warm, calm, protective.
   - Malik: practical, humorous.
   - Voss: formal, guarded, then sincere.
3. Avoid long exposition. Reveal the mystery through conversations, maps, logs and environmental clues.
4. Never make the player wait through a long unskippable conversation.
5. Let the player move again as soon as a dialogue scene ends.
6. Keep mission objectives visible and simple: one clear action at a time.
7. Use the existing dialogue/cut-scene beats; do not invent a new dialogue engine.
8. Keep combat non-graphic. The signal-touched citizens are victims of the malfunction.

## 8. Suggested implementation mapping

| Story element | Existing game element | Implementation note |
|---|---|---|
| Jay drives to School | `control` + `drive` beats | Add the Mission 1 dialogue around the existing objective. |
| Mia's introduction | Existing story NPC/dialogue | Reuse a current NPC model; avoid a new asset dependency. |
| Lena's warning | Dialogue / phone-style text | If a phone UI does not exist, show a normal dialogue box. |
| Teacher Rose | School Tour NPC | Add the Class 1 opening and short transitions. |
| Library clue | Existing Library explore objective | Add one short clue dialogue. |
| Computer Lab recording | Existing Computer Lab explore objective | Show Voss's message as text; no voice acting required. |
| Two signal-touched citizens | Existing two-zombie battle | Reframe the encounter in dialogue; keep existing combat logic. |
| Open-world ending | Existing `roam` beat | End guided story and leave the player in free roam. |
| Dr. Voss | Future recorded message | Do not require a new 3D model for the teaser. |

## 9. Acceptance checklist for the developer

- [ ] The four current City missions remain playable in their existing order.
- [ ] Mission 1 dialogue starts before the player drives and does not block the car objective.
- [ ] Mission 2 still visits Class 1, Library and Computer Lab.
- [ ] Mission 3 still uses the existing item handoff and two-enemy battle.
- [ ] Mission 4 still enters the existing free-roam state.
- [ ] Dialogue can be advanced/skipped using the project's existing interaction.
- [ ] No new high-poly models, large textures, voice files or heavy effects are required.
- [ ] Jay and Lena remain consistent with the existing character-switch feature.
- [ ] The City mode does not import Minecraft/Mojang assets.
- [ ] Existing mission and open-world tests continue to pass.

---

## 10. Canon summary

**The official City story direction is _City Signals_.** Jay is the main playable hero; Lena is his co-protagonist and investigator; Mia is the local courier guide; Teacher Rose protects the School; Malik is a future mechanic ally; Dr. Victor Voss is the flawed engineer antagonist. The first season is a family-friendly mystery about a malfunctioning civic signal network. The current playable story ends at free roam, with the larger mystery intentionally left open for future chapters.
