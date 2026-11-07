# Story

Story documents for Mystic Maze 3D. Each story is a Markdown file here; the playable version lives in `src/story/`.

| Story | Document | Episode files |
| --- | --- | --- |
| The Lost Princess (6 levels + ending) | [the-lost-princess.md](the-lost-princess.md) | `src/story/episodeLP1.ts` to `episodeLP6.ts` |
| The Harvest Road (Season 2: prologue + 5 levels) | [the-harvest-road.md](the-harvest-road.md) | `src/story/episodeHR0.ts` to `episodeHR5.ts` |

## Who the hero is, and what he holds

The story decides the hero's skin and weapon, not the Settings screen. Each episode's hero actor sets
`skin` (character) and `weapon` (what he holds at the start), and `give` beats change the weapon during the story
(Wooden Sword, Steel Sword, Magic Sword...). A bow story just sets `weapon: 3` on the hero, so he never swings a
sword while the story says "bow and arrow".
