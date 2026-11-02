# Item sounds (Mystic Maze 3D)

Source: InventivetalentDev/minecraft-assets 26_3, `assets/minecraft/sounds/item` (.ogg, unchanged, renamed `<group>_<name>.ogg`).
Put this folder at `src/assets/sounds/item/`.

| Files | Use |
| --- | --- |
| `axe_strip1-3` | Day 1: chopping trees with the Wooden/Stone Axe (`episodeDay1`) |
| `bottle_fill1-2`, `bottle_empty1` | Level 2: "Collected: Health Potion" |
| `bottle_drink_honey1` | Drinking the Health Potion |
| `book_open_flip1-2`, `book_close_put1` | Level 2: "Found: Map of the secret path" |
| `shield_block1-3` | `defend` anim (Princess Lily, Level 0) and blocked hits |
| `crossbow_shoot1-3` | Bow / arrow shots (skeleton archer, Level 3 and 6). There is no bow file in the pack; replaces `fire-ball` as the bow sound |

Not included: armor, bucket, bonemeal, elytra, totem, spyglass, etc. No story beat uses them.

Hook up: import each file in `src/game/Sounds.ts` and add it to `SOUNDS` (key = file name without `.ogg`),
then `{ type: 'sfx', name: 'axe_strip1' }`. Only imported files are bundled.
