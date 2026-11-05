# Graphic Bug Logger (blink / z-fighting catcher)

Blinking blocks in the story are almost always **z-fighting**: two different surfaces on the same plane
(e.g. the green copper band and the tuff-brick wall with the same depth). The logger finds them and writes a report.

## Turn on
Settings → **Graphic Bug Logger → On** (or open the game with `?gfx=1`). In a story two buttons appear top-right:
- red crosshair = **Mark spot**: tap it, then tap the blinking block. Logged with screenshot, position, objective text, beat.
- bug icon = the log panel (count badge).

## Panel
- **Mark spot / Scan view / Scan level**: tap-pick; dense scan of what is on screen; geometric audit of the whole scene.
- **Auto**: a few rays per frame look for coplanar surfaces while you play (kinds: `zfight` sure, `near` < 3 cm, `samemat`).
- **Markers**: small pulsing diamonds in the world where bugs were logged (red = z-fight, orange = near, cyan = by hand).
- **Copy report / Text / .md / .json + shots**: plain text to paste to the developer (or AI). The log is also kept in localStorage.

Each entry names both surfaces (texture file), their blocks (size @ centre), the plane, the gap, scene/episode/beat, the on-screen objective and a fix idea.
A `manual` entry with no overlap means the flicker is probably shadow acne, a pulsing light or a texture issue, not z-fighting.

## Code
`src/debug/gfxCore.ts` (no three, tested in `tests/gfxCore.test.ts`), `gfxThree.ts`, `gfxAudit.ts` (static scan), `GfxBugLogger.ts` (runtime),
`src/components/GfxBugPanel.tsx` (UI). Hooks: `GameEngine.gfx`, `StoryDirector.getDebugInfo()`.

## Fixed with it
Trial Chambers: wall copper bands now stick out 3 cm and are inset 2 cm at the ends, floor tiles lifted to 5 cm apart, and
`ox` / `exp` / `cut` materials use polygonOffset. Materials in TrialBuilder are named, textures carry their file name.
