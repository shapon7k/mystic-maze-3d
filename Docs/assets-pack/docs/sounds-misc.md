# Misc sounds (Mystic Maze 3D)

Source: InventivetalentDev/minecraft-assets 26_3, `assets/minecraft/sounds` (.ogg, unchanged), folders
`random`, `portal`, `liquid`, `event/raid`, `step`, `entity/player`, `tile/piston`. Flat names: `<folder>_<name>.ogg`.
Put this folder at `src/assets/sounds/misc/`.

| Files | Use in the game |
| --- | --- |
| `random_bow`, `random_bowhit1-2` | Skeleton archer / Aron's bow shots and arrow hits (the old set had no bow file) |
| `random_fuse`, `random_explode1-3` | Creeper (Day 1); Malgrath's blasts and Magic Seal destruction (Level 6) |
| `random_levelup` | "Level Complete!" end card |
| `random_orb`, `random_pop` | Pick-ups: Health Potion, Map, Magic Crystals, Key |
| `random_drink` | Drinking the Health Potion |
| `random_wood_click`, `random_anvil_use` | "Crafted: ..." toasts on Day 1 |
| `portal_portal`, `portal_trigger`, `portal_travel` | Malgrath's dark portal appears / vanishes (Prologue) |
| `raidhorn_01-02` | War horns: Malgrath's attack (Prologue), Dark Knights at the gate (Level 4) |
| `liquid_lava`, `liquid_lavapop` | Lava moat of the Dark Castle (Level 4) |
| `liquid_water`, `liquid_splash` | Rivers (Forgotten Forest) |
| `step_stone1-4` | Mountain stairs, Crystal Cave, castle floors |
| `step_wood1-4` | Wooden bridges (Abandoned Village, Lava Bridge), village planks |
| `step_sand1-3` | Soul-sand approach field (Level 4) |
| `step_gravel1-3` | Dirt/gravel paths |
| `player_attack_weak1-2`, `strong1-2`, `crit1-2`, `knockback1-2` | Aron's sword hits (normal, finishing blow, golem/demon hits) |
| `player_hurt_fire_hurt1-2` | Burning / lava damage |
| `piston_in`, `piston_out` | Castle gate, tower door and Magic Seal mechanisms |

Not included (no scene uses them): boat, fish, shulker, witch, painting, item frame, armor stand, snowman, wind charge, coral and
scaffold steps, swimming, drowning and freeze hurt, snow steps.

Hook up: import in `src/game/Sounds.ts`, add to `SOUNDS` (key = file name without `.ogg`), then `{ type: 'sfx', name: 'random_bow' }`.
Only imported files are bundled. The hero's looping footsteps still use `walking-on-grass`; the `step_*` files are
single steps, so use them for stone/wood/sand surfaces only if you add per-surface footsteps to `AudioManager`.
