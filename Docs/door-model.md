# Door model (animated)

`src/assets/city/door/door.glb` — own hand-built model (generator: `python3 tools/make-door-model.py`).
Nodes: `Door` → `Frame`, `Hinge` → (`Leaf`, `Handle`, `LetterBox`). Animations: `Open` (0.9 s, swings to −100° with a small overshoot, lever dips) and `Close` (0.8 s, bounces and latches).

In the game (`CityBuilder.ts`): every suburb house gets one door at the house doorway (`HOUSE.door.hinge`). The hero within 3.2 m opens it (creak sound `house-door-open`, doorway collider removed); beyond 5 m it closes (`house-door-close`) and the collider blocks the doorway again. Sounds: `src/assets/sounds/house-door-*.wav` (synthesised, own).
If the door file is missing, the old static open door of the house model is used.
