# Village Raid! — Minecraft Basics, episode 11

Scene: the Lanternvale village map (dusk, `startHour` 18.5). Story: `src/story/episodeRaid.ts`, tests: `tests/raid.test.ts`.
The Village Bell is a prop of `buildVillage()` (`props.bell`, at `BELL` = (-5,7)); hidden by default, so Episode 1 is unchanged. Its collider exists only while visible.
New mob kind `pillager` (skin `src/assets/mobs/pillager.png`, remapped by `tools/remap-illager-skin.py`; shoots arrows in fights — actor ids starting with `pl`).

Mission: run into the village → ring the Village Bell → hold the plaza (0,9) → Wave 1 (2 Pillagers) → Wave 2 (Pillager + Vindicator) → Final wave (Raid Captain + Evoker) → villagers cheer → **Achievement: Hero of the Village** (sound, title card, toast) and a Golden Apple gift.
All fights are scripted. Replace Minecraft assets before any public release (Docs/assets-pack/README.md).
