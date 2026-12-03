# Jack – animation pack (character_animated.glb / .gltf)

Same model and textures as your original `character.gltf`; the skeleton was not changed, only animations were added.
Units: metres, Y up, character faces +Z. All clips are in place (no root motion); the hip bone moves up/down only.
Rig bones used: hip, thighs, calves, feet, waist, chest, neck, head, shoulders/arms/forearms (twist bones untouched).

| Clip | Length | Loop | Notes |
|---|---|---|---|
| Idle | 3.0 s | yes | breathing, slight weight shift, head sway |
| Walk | 1.0 s | yes | 2 steps per cycle; feet match about 1.5 m/s movement speed |
| Run | 0.66 s | yes | forward lean, bent arms; feet match about 4.5 m/s movement speed |
| Jump | 1.0 s | no | crouch, take-off, air tuck, landing |
| Crouch_Idle | 2.4 s | yes | low guard crouch with breathing |
| Sit | 3.0 s | yes | sitting pose, hips about 0.56 m high (chair seat about 0.45 m) |
| Attack_Punch_Combo | 1.3 s | no | stance, left jab, right cross, recover |
| Attack_Kick | 1.2 s | no | front kick with right leg, recover |
| Attack_Heavy_Swing | 1.3 s | no | two-handed overhead swing (sword/axe/hammer) |
| Hit_React | 0.6 s | no | flinch when hit |
| Death | 2.0 s | no | stagger, fall backwards, stays lying down |
| Wave | 2.4 s | yes | right hand wave |

Tips
- Non-loop clips: play once, then blend back to Idle (0.1-0.2 s crossfade).
- Speed up/slow down Walk/Run playback to match your character movement speed to avoid foot sliding.
- To attach a weapon, parent it to the `rightHand` bone.
- Files: .glb = single file (recommended); .gltf = same data, embedded base64 (like your original).

## Extra locomotion clips (from your Prisma 3D project "New_Project_3")

Cut from the Cozmo timeline (Walking, Jogging, Run in Place, Running, Slow Stroll), retargeted onto Jack's skeleton,
root motion removed (in place), each cut at one seamless gait cycle so it loops.

| Clip | Length | Loop | Authored ground speed |
|---|---|---|---|
| Stroll | 1.70 s | yes | ~0.7 m/s (slow stroll) |
| Walk_Natural | 1.07 s | yes | ~1.4 m/s (Prisma "Walking") |
| Jog | 0.73 s | yes | ~2.4 m/s |
| Run_InPlace | 0.97 s | yes | 0 m/s (running on the spot) |
| Sprint | 0.57 s | yes | ~5.5 m/s (Prisma "Running") |
