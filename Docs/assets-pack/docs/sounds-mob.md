# Mob sounds (Mystic Maze 3D)

Source: InventivetalentDev/minecraft-assets 26_3, `assets/minecraft/sounds/mob` (.ogg, unchanged, renamed `<mob>_<name>.ogg`).
Put this folder at `src/assets/sounds/mob/`.

| Files | Used for (mobs/characters in the story) |
| --- | --- |
| `zombie_*` | Zombie, Goblin, Forest Guardian (`kind: 'zombie'`) |
| `skeleton_*` | Skeleton (`kind: 'skeleton'`) |
| `stray_*` | Ice Skeleton (`kind: 'ice_skeleton'`) |
| `creeper_*` | Creeper |
| `sheep_*`, `cow_*`, `pig_*` | Farm animals in the Day 1 / prologue scenes |
| `villager_*` | Villagers, Kiko, Elder Bran (NPC reactions: idle, hit, yes, no, death) |
| `irongolem_*` | Stone Golem boss, Level 3 (`kind: 'zombie'` body, golem voice) |
| `wither_*` | Demon Malgrath, Level 6 final battle |

Not included: mobs that never appear (spider, enderman, blaze, ghast, wolf, horse, bee, drowned, all water/End mobs, etc.).

## Hook up (src/game/Sounds.ts)
```ts
import zombieSay1 from '../assets/sounds/mob/zombie_say1.ogg';
// then: 'zombie_say1': zombieSay1,
```
Registry key = file name without `.ogg`. Beat: `{ type: 'sfx', name: 'zombie_say1' }`, or `fight('golem', 4, 'irongolem_hit1')`.
Only files imported in `Sounds.ts` get bundled.
