# Combat system (story mode)

Real-time fights inside the scripted story. Beat: `{type:'battle', foes:[{id,hits?,hp?,dmg?,speed?,ranged?}], cry?}`.
`fight(foe, hits, cry)` in `lostPrincess.ts` now returns a battle beat, so every existing fight is interactive.

- **Attack** (button / J): auto-turns to the nearest foe, hit lands 0.14 s later in a cone (swords) or as an arrow (bows).
- **Dodge** (button / K / Shift): 3.4 m dash in 0.3 s, 0.45 s invulnerable, 0.9 s cooldown. Without stick input it hops away from the foe.
- **Weapons** (button / Q cycles): all 7 in `WEAPON_STATS` (Combat.ts, same order as `WEAPONS`). Choice is remembered (`localStorage` key `mm3d-weapon`); a `give` beat equips its weapon.
- **Health**: hero 100 HP (carried between fights, healed to 60 % after a win); foes hp = hits x 20. HUD: hero bar top-left, foe bars top-centre, red flash when hurt.
- **Foes**: chase, red "!" wind-up (0.55-0.8 s) then strike; archers ('sk*', 'pl*' ids) keep 4-8 m away and shoot arrows you can sidestep. A hit interrupts a wind-up.
- **Hero falls**: short pause, "You fell! Try again", fight restarts with full health.
- Pure rules + tests: `src/story/Combat.ts`, `tests/combat.test.ts`. Runner: `StoryDirector.beginBattle`.
- Not used: scripted boss phases written with raw `anim` beats (e.g. LP6 demon).

- **Mob voices** (zombie-sounds, skeleton-noise; no sound files are bundled for them now, so they stay silent) play only near the mob: full volume within 4 m of the hero, fading to silence at 16 m, silent if no such mob is visible (`StoryDirector.sfx`, `mobVoiceGain`).
