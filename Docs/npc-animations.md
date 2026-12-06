# NPC animations and the pedestrian mind

Eight animations made for the Jack rig (20 bones, 30 fps) are packed into ONE animation-only file,
`src/assets/models/character/npc_animations/npc_animations.glb` (about 1 MB, no mesh). `tools/pack_npc_animations.py` makes it from the
eight original `.gltf` files (each is the full Jack model plus one clip, about 5 MB), and the "Pack NPC animations" workflow runs it when they are
uploaded to `model-uploads/npc-animations/` (see the README there). Every clip is made IN PLACE: the hip's straight-line travel is removed, so the game
moves the actor and the clip only moves the body. The two long idle clips are resampled to 15 fps.

| Clip | Source file | Length | Loops | Used for |
| --- | --- | --- | --- | --- |
| `NPC_HappyWalk` | hapy_walkimg_for_npc | 3.97 s | yes (authored for 1.01 m/s) | strolling pedestrians |
| `NPC_PanicRun` | panic_run_for_npc | 1.6 s | yes (3.96 m/s) | a frightened run |
| `NPC_LookBackRun` | look_back_run_for_NPC | 3.67 s | yes (4.87 m/s) | running away looking back |
| `NPC_Waiting` | waiting | 35.8 s | yes | standing around |
| `NPC_Defensive` | defensive_position_for_NPC | 32 s | yes | crouching in fear |
| `NPC_Wave` | waving | 3.97 s | once | greeting the hero |
| `NPC_JumpUp` | jump_up | 7.07 s | once | available (`play('NPC_JumpUp', seconds)`) |
| `NPC_SideKicks` | action_side_kicks | 8.47 s | once | available (`play('NPC_SideKicks', seconds)`) |

## HumanModel

- `body.setMood(mood)`: `'calm'` (default, the normal Idle / Walk / Run), `'happy'`, `'panic'`, `'flee'`, `'wait'`, `'defend'`. The mood picks the base clip
  (and its playback speed, so the feet match the real ground speed). A mood whose clip is not loaded plays the normal clip, so nobody freezes.
- `body.play(name, seconds?)`: any clip once over the base clip; `seconds` cuts a long clip short. Walking away cancels it.
- The female bodies (Lena) get the NPC clips retargeted onto her skeleton once (`humanRetarget.ts`).

## Pedestrians (`npcMind.ts`, used by `CityBuilder.ts`)

Each of the 12 pedestrians has a `PedMind`, a small deterministic state machine:

- **stroll**: happy walk along the sidewalk.
- **greet**: a friendly person (40 %) within 6 m of the hero stops, turns to him and waves, then walks on (not again for 30 s +).
- **wait**: now and then (30 % every 20 to 45 s) it stands still for 5 to 9 s.
- **panic** then **flee**: when the hero hits a person or carjacks a car within 22 m, everybody close by runs away from him in fear (2.5 s), then keeps
  running looking back (6 s), then calms down. While it stands still, a panicking person crouches in the defensive pose.

`tools/apply_npc_patch.py` makes the few small edits in `HumanModel.ts` and `CityBuilder.ts` (idempotent; it changes nothing if a text it looks for is not found exactly once).

## Lobby: the ANIM tab

The Lobby (`components/Lobby.tsx`) has a fourth tab, **ANIM**, that shows the animations on the character standing on the podium (Jay, Lena or Lena in her
beach outfit, whoever is chosen). The list is `src/story/lobbyAnimations.ts`:

- **MOVEMENT**: Idle, Walk, Run, Crouch. These are LOOPS: the character walks or runs IN PLACE on the podium at the speed the clip was authored for (so the feet
  match, as in the game) until the button is tapped again, STAND is tapped, or another animation is chosen.
- **ACTIONS**: Wave, Jump, Sit, Punch combo, Kick, Heavy swing, Hit, Fall down. Played once, then the character stands again (after Fall down she / he gets up).
- **NPC wave is the BASIC Wave and Side kicks is a FIGHT action** (`lobbyAnimations.ts`: `NPC_Wave` / `NPC_SideKicks`, each with the character pack's `Wave` / `Attack_Kick`
  as `fallback` while the NPC file is not loaded).
- **NPC (PEDESTRIANS)**: the other six clips (Happy walk, Panic run, Look-back run, Waiting, Defensive are loops through `setMood`; Jump up is played once). They are greyed out ("Not in the game yet") until `npc_animations.glb` is in the repo AND `tools/apply_npc_patch.py` has been run: the Lobby
  asks `LobbyStage.supportsNpc()` (does the body have `setMood`) and `loadNpcClips()` (is the pack loaded), so nothing breaks before that.

`LobbyStage.showAnimation(anim)` / `stopAnimation()` drive it. It talks to the body through a small interface (`ShowBody`), so the Lobby code compiles and runs both
before and after the patch. Leaving the ANIM tab or choosing another character puts the character back to standing. Test: `tests/lobbyAnimations.test.ts`.

## Tests

`tests/npcMind.test.ts` (the state machine), `tests/npcAnimations.test.ts` (moods with stand-in clips; with the real packed clips when the file exists),
`tests/lobbyAnimations.test.ts` (the Lobby animation list).
