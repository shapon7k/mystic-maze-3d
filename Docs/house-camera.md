# House camera and the single door

**Camera inside a house** works like the Car Garage (see `CityDirector.ts`, "INDOOR CAMERA"). While the hero is on the ground floor of a house
the camera does not orbit behind him (inside a 7 x 8 m room it was squeezed into a wall or into his coat). It hangs at one of three FIXED
POINTS high in the corners (the front-left corner is the staircase, so it has none), 2.3 m above the floor (the ceiling is 2.7 m), and looks at him. Which corner: the one about 5.5 m from him
(`pickRoomCam`; it is kept until another is clearly better, so the camera does not flicker). The stick is steered relative to that view, dragging
to look is ignored indoors, and the camera blends in and out in 0.45 s.

- `HouseInterior.ts`: `houseIndoors` (the ground floor outline, model x +-3.3, z -3.8..3.95), `houseCams`, `pickRoomCam`, `findHouseAt`.
- `findHouseAt(village.group, x, z)` finds the house in the scene: the house clones are children of the chunk groups and carry
  `userData.housePrepared` (copied from the template by `clone()`), position = model origin, `rotation.y` = yaw. No change in `CityBuilder` was needed.
- Garage points have an absolute y, house points a height ABOVE the floor (`hero.ground` is added), because the house floor level can change.
- Test: `tests/houseCam.test.ts` (all four ways a house can be turned).

**One door.** The model has a painted white door leaf in the doorway (a decal at z 3.98..4.09, inside the door width, with panels and fanlight bars).
It stayed closed behind the animated door, so the house seemed to have two doors. `prepareHouseTemplate` now removes the triangles of the `white`
mesh that lie completely inside the door leaf (x 1.38..2.42, y 0.3..2.51, z 3.9..4.2); the side trims and the header stay.

**Stairs and first floor.** The camera points are measured from the floor the hero stands on: when he is upstairs (`hero.y` above half of `HOUSE_UPPER_RISE`, 2.76 m) they rise by that much, so the camera stays under the first floor ceiling and never sits inside the stair blocks.
