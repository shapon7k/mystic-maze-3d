# Mystic Maze 3D: City

An **open-world blocky city** for Android (React 19 + Three.js + Capacitor). This is the only map on `main`: a 576 m city streamed in 40 m road cells, with traffic and pedestrians, a school, a minimap, and a car you can get into and out of.

> The previous **Minecraft-style story mode** (The Lost Princess, forest / castle / tower / temple / realm maps, Sunny Park, Garage...) is kept on the `minecraft-story` branch. The original procedural labyrinth is on `feature/maze`.

## How it plays

- Main menu: **Play City**. Jog around anywhere (joystick / WASD), look with the right side of the screen.
- Walk up to the blue car near the start and tap **Get in car** (E / F), drive anywhere (up / down = gas / brake, left / right = steer), tap **Get out** to walk again.
- The minimap works on foot and in the car. The Exit button leaves the game.

## Code map

- `src/story/CityBuilder.ts`: the city (chunk streaming, roads, sidewalks, buildings, traffic, pedestrians). `SchoolBuilder.ts`: the school landmark.
- `src/story/episodeCityFree.ts`: the single episode (`roam` beat); `StoryDirector.ts` runs it (walking, `drive` car physics, minimap data).
- `src/story/CarModels.ts`: blocky cars. `HumanModel.ts`: the realistic human (`Docs/humans.gltf`).
- Docs: `Story/city-courier.md`, `Docs/open-world.md`, `Docs/city-school-map.md`.

Tests (`tests/`) run in GitHub Actions. APKs are built manually with the *Build APK* workflow.
