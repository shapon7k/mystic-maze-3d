# Lena animation collection

Animation-only glTF clips for the "Lena" skeleton (no mesh, no textures). Load a clip and
play it on any model that has the same bone names (`hip`, `waist`, `chest`, `shoulder`,
`rightUpperArm`, `rightForearm`, `rightHand`, `leftThigh`, ...).

Units: metres, Y up, character faces +Z. Clips are in place (no root motion).

| File | Clip | Length | Loop | Notes |
|---|---|---|---|---|
| `punch_attack.gltf` | `Punch` | 1.8 s | yes (first = last pose) | right cross: guard, wind-up (0.3 s), strike (0.42 s), hold, recover. Feet stay planted. |

Notes
- Only `rotation` channels (20 bones) plus `translation` on `hip`; bone lengths come from your own skeleton.
- Made procedurally (torso twist + weight shift + two-bone arm/leg IK) from the Lena rig in the uploaded `waiting.gltf` pose; sampled at 30 fps and thinned to keep the file small (joint error under 6 mm).
- Not yet checked in Prisma 3D or in the game; verified only by reloading the file and rendering the skinned mesh frames offline.
- Source/licence: made for this project, no third-party animation data used for the strike itself.
