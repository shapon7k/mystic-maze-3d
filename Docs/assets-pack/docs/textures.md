# Textures (Mystic Maze 3D)

Source: InventivetalentDev/minecraft-assets 26_3, `assets/minecraft/textures` (PNG + `.png.mcmeta`, unchanged, same folder layout).
Merge into `src/assets/minecraft/`. Animated PNGs (water, lava, soul fire, lantern...) keep their `.mcmeta`.

Blocks: terrain (grass, dirt, oak/spruce/dark oak log, planks, leaves, cobble, stone, stone bricks, coal ore, wool),
village (crafting table, furnace, glass, torch, door, hay, bookshelf), Crystal Cave (amethyst), Dark Castle
(blackstone, deepslate, crying obsidian, soul sand/soil, nether bricks, lava, soul fire), water.
`colormap/grass.png` and `foliage.png` tint the grey grass and leaf tiles.
Particles: flame, soul fire flame, big smoke, explosion, critical hit, heart.

All of these already exist in `src/assets/minecraft/` of the project, so nothing is missing there.
Only 14 block tiles are imported by code today (DarkCastleBuilder); `leaves`, `roof` and `wool` are still procedural.
Not included: entity, gui, item (the game uses its own skins, mobs, weapons and item icons), trims, paintings, fonts.
