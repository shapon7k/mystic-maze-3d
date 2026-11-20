# City Courier: the School

One block of the open-world city (road cell 0,0: x 5..35, z 5..35) is a hand-built, walk-in **School**.
Code: `src/story/SchoolBuilder.ts` (geometry, colliders, sign texts) + the hook in `CityBuilder.ts` (`buildChunk`, chunk `0,0`).
Tests: `tests/school.test.ts`.

```
 z=7.5   hedge + gate (gap x 18.5..21.5)      flag pole (14, 9.7)    signboard "SCHOOL" (25, 10)
 z=12    FRONT DOOR x 18.6..21.4 (name plate "SCHOOL"), brick building x 10..30, z 12..32
         corridor  z 12.5..16.35  lockers (north wall), bench + notice board + clock, trophy case, water cooler
 z=16.5  partition with a 2 m doorway into each room
         CLASS 1 (x 10.5..16.6)   LIBRARY (x 16.9..23.1)   COMPUTER LAB (x 23.4..29.5)
 z=32    back wall
```

| Place | What is inside |
| --- | --- |
| Corridor | 16 lockers, chequered floor, bench, 2 notice boards, wall clock, trophy case, water cooler, EXIT sign |
| CLASS 1 | 8 double desks + 16 chairs, teacher desk (globe, books, apple), blackboard "WELCOME TO SCHOOL", cupboard, bulletin board |
| Library | 4 bookcases full of books, 2 reading tables with chairs, carpet |
| Computer lab | 2 benches with 10 glowing PCs + chairs, whiteboard |

- "SCHOOL" is written over the door, on the lawn signboard and large on the roof (readable from the crane shot).
- The hero can walk in during the first `control` beat (the School is ~35 m south-east of the garage car). The car cannot enter: the gate is 3.4 m, the doorway 2.8 m, the car needs 2.7 m plus furniture.
- Written signs are canvas textures (`makeSchoolLabel`); in tests (no canvas) they fall back to a plain colour.
- The ceiling lamps and PC screens are unlit boxes (`glow`), everything else uses vertex colours like the rest of the city.
- Colliders are 2D boxes inside the block, so the existing test "keeps every road free of colliders" still holds.
- Change the position or footprint in `SCHOOL` (SchoolBuilder.ts). The block must stay one road cell.
