# NPC life script

The people of Block City live by a written daily plan. **They do not roam at random.** Where a citizen is at any hour is a pure function of the hour of the day, so the same hour gives the same place every day, in every run and in every test. The data is `src/story/npcLife.ts` (`CITIZENS`, `PLACES`, `HOMES`, `lifeAt`); the pedestrians in `src/story/CityBuilder.ts` follow it.

## How it works

- **Places are street corners.** Every place is one corner of a crossing of two avenues (6.6 m off the avenue centres). A walk from one place to another goes along the sidewalks only (first along the row, then along the column), so nobody cuts through a building or walks on a road.
- **Plan lines.** Each citizen has lines "at HH:MM leave for PLACE". Between lines he is walking (1.4 m/s) or standing at the place he reached. The last line brings him home for the night; hours past 24 mean after midnight.
- **At home = indoors.** A citizen at home is not shown, cannot be hit and does not count as a pedestrian (no live NPC at 03:00 except the night guard and the two Dogs).
- **At a workplace** he stands busy (waiting pose); at other places he just stands. Walkers use the happy walk.
- **Sitting.** A place of kind `sit` (the park bench, the cafe corner) has a real bench (seat 0.45 m, back, two legs). Whoever is at such a place sits on it with the Sit pose, legs bent, facing the street. Two on one bench sit side by side (`GROUP_GAP` apart), not on top of each other.
- **Talking pairs.** When two citizens stand at the same place, `spotsAt(hour)` puts them side by side or, on a corner, face to face, and both get the talking pose (the idle gesture clip) while the pair is together. The pairs: Old Samir and Student Noor on the bench (about 16:00 to 17:00), the two Velvet Dogs on their corner in the evening, Teacher Rose and Student Ravi at the shop (about 18:15 to 19:00). Alone at a place a citizen just sits or stands.
- **Rain.** The director passes the rain strength (`Village.setRain`). When it rains, everyone who is outdoors turns round and jogs home (`RAIN_PACE` 2.2 m/s) along the sidewalks (`shelterRoute`), goes indoors, and stays in until it has been dry for 10 s. Then each one comes out again at the place his script says for that hour. Nobody is left sitting on a bench in the rain.
- **Clock.** The game day is 15 real minutes (one hour = 37.5 s). The director gives the hour to the City (`Village.setHour`). Because a 100 m walk takes about 2 game hours, homes and workplaces are close together; the test `tests/npcLife.test.ts` checks that every walk ends before the next one starts.
- **Reactions stay.** A scare (a hit, a carjack) still makes a citizen run away along the sidewalk, then he hurries back to the place his script says. A friendly citizen who is standing waves at the hero. Walking citizens do not stop at random any more.
- **Only the near ones are drawn** (within 90 m of the player): light on a phone.

## The script

| Citizen | Role | Day |
| --- | --- | --- |
| Mia | Courier Depot dispatcher | 07:30 leaves Mia's home for **Courier Depot**, arrives 09:17 (93 m)<br>17:30 leaves Courier Depot for **Cafe corner**, arrives 18:46 (67 m)<br>19:30 leaves Cafe corner for **Mia's home**, arrives 21:01 (80 m) |
| Teacher Rose | teacher at the School | 07:00 leaves Rose's home for **School gate**, arrives 08:01 (53 m)<br>16:00 leaves School gate for **Shop**, arrives 18:17 (120 m)<br>19:30 leaves Shop for **Rose's home**, arrives 21:17 (93 m) |
| Malik | mechanic at the Car Garage | 07:30 leaves Malik's home for **Car Garage**, arrives 08:46 (67 m)<br>18:00 leaves Car Garage for **Garage street corner**, arrives 19:16 (67 m)<br>19:30 leaves Garage street corner for **Malik's home**, arrives 20:00 (26 m) |
| Kite | pilot at the Airport | 08:30 leaves Kite's home for **Airport gate**, arrives 09:31 (53 m)<br>18:30 leaves Airport gate for **Kite's home**, arrives 19:31 (53 m) |
| Fang | leader of the Velvet Dogs | 12:00 leaves Fang's home for **Dogs corner**, arrives 12:31 (27 m)<br>02:30 leaves Dogs corner for **Fang's home**, arrives 03:01 (27 m) |
| Dog | Velvet Dogs crew | 13:00 leaves Dog's home for **Dogs corner**, arrives 14:01 (53 m)<br>02:00 leaves Dogs corner for **Dog's home**, arrives 03:01 (53 m) |
| Jogger | runs the park track at dawn | 05:30 leaves Jogger's home for **Park track**, arrives 06:16 (40 m)<br>07:00 leaves Park track for **Park bench**, arrives 08:01 (53 m)<br>08:30 leaves Park bench for **Jogger's home**, arrives 10:17 (93 m) |
| Night guard | guards the Helipad at night | 19:00 leaves Guard's home for **Helipad**, arrives 20:01 (53 m)<br>05:00 leaves Helipad for **Guard's home**, arrives 06:01 (53 m) |
| Old Samir | sits on the park bench all day | 09:00 leaves Old man's home for **Park bench**, arrives 10:01 (53 m)<br>17:00 leaves Park bench for **Old man's home**, arrives 18:01 (53 m) |
| Student Noor | student, School then the bench | 07:30 leaves Student's home for **School gate**, arrives 09:01 (80 m)<br>15:00 leaves School gate for **Park bench**, arrives 16:01 (54 m)<br>18:00 leaves Park bench for **Student's home**, arrives 18:30 (26 m) |
| Student Ravi | student, School then the shop | 07:30 leaves Student's home for **School gate**, arrives 08:46 (67 m)<br>15:00 leaves School gate for **Shop**, arrives 17:17 (120 m)<br>19:00 leaves Shop for **Student's home**, arrives 20:01 (53 m) |
| Baker Lila | bakes at the cafe corner | 05:00 leaves Baker's home for **Cafe corner**, arrives 06:01 (53 m)<br>14:00 leaves Cafe corner for **Baker's home**, arrives 15:01 (53 m) |

(Times are game hours; "arrives" is when the walk ends at a normal pace.)

## Where the story people are

Mia (Courier Depot), Teacher Rose (School), Malik (Car Garage), Kite (Airport), Fang and a Dog (their corner in the evening) are the same people as in [Dead Drop](../Story/dead-drop-full-story.md), so a player who comes back at noon finds them where the story left them. In the story episode itself the actors are scripted by the episode; the life script is for the free-roam City.

## Changing the script

Edit `CITIZENS` in `npcLife.ts` (add a line, move a place, change an hour). Rules the test enforces: lines grow through the day, the plan fits in 24 hours, the last line is a home, every place is a corner inside the wall (|cell| <= 6), and every walk is finished before the next line.

**Not done yet:** buses and cars for long trips, citizens that shelter under a roof instead of going home, and a word balloon over a talking pair.
