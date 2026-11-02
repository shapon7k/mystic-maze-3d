# Ambient sounds (Mystic Maze 3D)

Source: InventivetalentDev/minecraft-assets 26_3, `assets/minecraft/sounds/ambient` (.ogg, unchanged).
Put this folder at `src/assets/sounds/ambient/`.

| File | Use in the game |
| --- | --- |
| `thunder1-3.ogg` | Prologue (`episodeLP0`): `darkClouds` storm over Eldoria, Malgrath's attack |
| `rain1-3.ogg` | Same storm; ~2 s clips, play them in a loop / at random |
| `cave1-6.ogg` | Level 3 Mountain cave + Crystal Cave (`episodeLP3`), cave beats in LP1-LP6 |
| `nether_wastes_ambience.ogg` | Level 4 Dark Castle (`episodeLP4`): lava moat, soul-fire, dark atmosphere (loop) |
| `nether_wastes_dark1-2.ogg` | Level 4: occasional dark one-shots |
| `soulsand_ambience.ogg`, `soulsand_wind1.ogg`, `soulsand_mood1.ogg` | Level 4-6 Castle courtyard / Tower: eerie wind and mood |

Not included (no scene uses them): underwater (no swimming), end_flash (no End dimension),
crimson forest, warped forest, basalt deltas.

## Hook up (src/game/Sounds.ts)

```ts
import thunder1 from '../assets/sounds/ambient/thunder1.ogg';
// ... one import per file, then add to SOUNDS:
// 'thunder1': thunder1,
```
`AudioManager.load()` uses `fetch` + `decodeAudioData`, so .ogg works in Chrome / Android WebView.
Registry key = file name without `.ogg`. Then use it in a beat: `{ type: 'sfx', name: 'thunder1' }`.
Only files imported in `Sounds.ts` are bundled.
