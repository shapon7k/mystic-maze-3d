> **CANCELLED (December 2026).** The Story mode idea is cancelled; the plan is Free Roam + Missions, GTA style: `Docs/game-plan.md`.
> This story bible (City Signals) is kept as history only. Do not extend it and do not write new chapters.

# Block City Rush — City Story Bible

**Story:** City Signals  
**Status:** Narrative direction for the City mode (Chapter 1 fits the game as it is; Chapters 2 and 3 are proposals)  
**Scope:** Low, mobile-friendly, no new mechanics  
**Heroes:** Jay and Lena. The player picks one in the Lobby; the other is the voice on the phone.

---

## 1. The story in brief

Jay comes to the city to meet his friend Lena. Something strange has started around the School: streetlights blink in a pattern, the computer lab switches on by itself, and a few people near the gate act confused and repeat the same movements.

The cause is the **Voss Civic Network**, an emergency-communication system built by the engineer Dr. Victor Voss. Its control system malfunctioned, and Voss hid the failure to protect his reputation and his life's work. Jay, Lena and their new friends follow the clues, protect the School, find the central relay and persuade Voss to help shut it down.

**Theme:** Courage is helping people, asking questions and working together.  
**Tone:** Family-friendly mystery, light action, humour. No gore, no realistic weapons.

## 2. Cast

| Character | Role | Voice | In the game |
|---|---|---|---|
| **Jay** | Hero, investigates the signal | Direct, brave, light humour | Default playable hero |
| **Lena** | Co-hero and navigator | Observant, calm, confident | Playable through the Lobby; otherwise a phone voice |
| **Mia** | Courier and local guide | Upbeat, street-smart | Existing NPC model |
| **Teacher Rose** | School mentor | Warm, calm, protective | Existing teacher NPC |
| **Malik** | Mechanic, ally in Chapter 2 | Practical, jokes | Future NPC at the Car Garage, no new model |
| **Dr. Victor Voss** | Proud engineer, not purely evil | Formal and guarded, then sincere | Recordings and radio only until a model exists |
| **Signal-touched citizens** | People confused by the signal | Aggressive, but victims | The two existing zombies |

## 3. Chapters

### Chapter 1 — A Strange Morning *(playable now)*

Merges the four current City missions: Drive to the School, School Tour, Street Trouble and Free Roam.

**1. The drive** *(walk to the blue car, drive to the School gate)*

- **Lena (phone):** "The lights near the School keep blinking, and a signal with no caller ID just said my name."
- **Jay:** "I'm on my way. Stay somewhere safe."
- **Mia:** "Blue car's yours for now. Follow the road north, and if the streetlights blink in a pattern, don't ignore it."
- *Objective:* Drive to the School. *Complete:* "You reached the School. Find Teacher Rose."

**2. The School Signal** *(Class 1, Library, Computer Lab)*

- **Teacher Rose:** "Thank you for coming, Jay. The lights flicker together every few minutes. The Library has the old city records."
- **Lena (Library):** "The signal points to three old service points, and a logo: Voss Civic Network. It was built to connect emergency services."
- **Recording, Dr. Voss (Computer Lab):** "Civic Network test, phase seven. If the relay becomes unstable, disconnect the local transmitter. Do not attempt a remote restart."
- **Lena:** "That's a warning, and the signal is still running."
- *Complete:* "The computers revealed an old project: Voss Civic Network. Something is still transmitting."

**3. Trouble at the Gate** *(Diamond Sword handoff, two-enemy battle)*

- **Teacher Rose:** "Two people near the gate are confused and won't answer. Take this sword to protect yourself, nothing more."
- **Lena:** "They're repeating the same movements, like a broken instruction. It's the signal."
- *After the fight* — **Lena:** "The signal dropped when they fell back. The source is close." **Jay:** "No one gets left behind."
- *Complete:* "The gate is safe for now. The signal is still active somewhere in the city."

**4. The City Is Yours** *(existing free roam)*

- **Lena (phone):** "Another trace, somewhere beyond the School district."
- **Mia (radio):** "Need a lift, a delivery or a shortcut? You know where to find me."
- **Teacher Rose (message):** "The School is safe. Thank you, Jay."
- *Prompt:* "Explore the city. Find clues, take delivery jobs, drive, fly, and help the people you meet."
- *Optional tease:* **Voss (recording):** "If anyone can hear this, the central relay is still active. I made a mistake. Don't let it reach the main tower."

### Chapter 2 — The Missing Relay *(future)*

Merges the Courier Depot and the Car Garage. The trace leads Jay and Lena to the **Courier Depot**, where delivery routes pass close to hidden relay boxes. Mia helps map the safe routes (reuse delivery markers and the minimap). At the **Car Garage**, Malik finds a damaged power unit that keeps feeding the relay (reuse the garage and vehicles, no new physics). A recovered log shows the network was designed to coordinate emergency services, not to control people, and it reveals where the central relay is.

### Chapter 3 — One Last Signal *(future)*

Merges the Old Control Room and the finale. The team explores the control room (existing interiors and dialogue triggers), then reaches the **central relay**. Voss admits what happened and helps shut it down. The affected citizens recover, and the city begins repairing the network together.

- **Voss:** "I hid it because I was afraid. I can't fix this alone."
- **Jay:** "Nobody has to."

The goal is to stop the signal and make Voss take responsibility, not to defeat him.

## 4. Writing rules

1. Keep lines short, one or two sentences, and split long exchanges into several dialogue beats.
2. Keep each voice distinct (see the cast table). Voss grows more honest as the story goes on.
3. Reveal the mystery through logs, maps and clues, not long exposition.
4. Never make the player sit through a long unskippable scene; give control back as soon as it ends.
5. Show one clear objective at a time.
6. Use the existing dialogue and cut-scene beats; do not invent a new dialogue engine.
7. Keep combat non-graphic: the signal-touched citizens are victims, not monsters.

## 5. Implementation notes

| Story element | Existing game element |
|---|---|
| The drive and Mia's intro | `control` + `drive` beats, existing NPC and dialogue |
| Lena's phone calls | Normal dialogue box if there is no phone UI |
| Teacher Rose, Library, Computer Lab | School Tour NPC and explore objectives; Voss's message shown as text |
| Signal-touched citizens | Existing two-zombie battle, reframed in dialogue only |
| Open-world ending | Existing `roam` beat |
| Dr. Voss | Future recorded message, no 3D model needed |

- Keep the City map, traffic, pedestrians, minimap, vehicles, helicopter, weather, cash, wanted system and delivery job unchanged.
- No new high-poly models, large textures, voice files or heavy effects.
- If the player picks Lena as the hero in the Lobby, swap the two names in the dialogue: Lena plays, Jay is the voice on the phone.
- The game must not use Minecraft/Mojang assets (the whole of `main`).

## 6. Acceptance checklist

- [ ] The four current City missions stay playable in their existing order.
- [ ] Chapter 1 dialogue never blocks an objective and can be advanced or skipped with the existing interaction.
- [ ] Mission 2 still visits Class 1, Library and Computer Lab; Mission 3 still uses the Diamond Sword handoff and the two-enemy battle; Mission 4 still enters free roam.
- [ ] Jay and Lena stay consistent with the Lobby character choice.
- [ ] Existing mission and open-world tests still pass.

---

**Canon:** *City Signals* is the official City story. Chapter 1 is playable now and ends in free roam; Chapters 2 and 3 are intentionally short, reuse existing systems, and stay proposals until implemented.
