# Asset resources (GitHub) for the GTA-style open world

Collected by the project owner as places to look for 3D assets (buildings, city kits, maps, terrain, props, vehicles). **Collected so far:** `kayquer/kit-cidade-lowpoly` (CC0), saved in [`collected-assets/low-poly-city-kit/`](../collected-assets/low-poly-city-kit/SOURCE.md) (not in the game build yet). **KayKit Character Animations 1.1** (CC0, 130+ clips: walk, run, jump, melee, shoot, sit, death ...), saved in [`collected-assets/kaykit-character-animations/`](../collected-assets/kaykit-character-animations/SOURCE.md) (not in the game build yet). The others are only where to look.

## Clone URLs

| # | Repository | Clone URL |
| --- | --- | --- |
| 1 | Touhid-HZ/shooter-asset-library | `https://github.com/Touhid-HZ/shooter-asset-library.git` |
| 2 | stonyp/mapforge | `https://github.com/stonyp/mapforge.git` |
| 3 | whidrubeld/three-map-terrain | `https://github.com/whidrubeld/three-map-terrain.git` |
| 4 | petroulacl/fps-buildings-env-kit | `https://github.com/petroulacl/fps-buildings-env-kit.git` |
| 5 | kayquer/kit-cidade-lowpoly | `https://github.com/kayquer/kit-cidade-lowpoly.git` |
| 6 | zuujis-cc0/zuujis-cc0 | `https://github.com/zuujis-cc0/zuujis-cc0.git` |
| 7 | codriver-io/codriver-3d-assets | `https://github.com/codriver-io/codriver-3d-assets.git` |
| 8 | JaronKBragg7337/asset-pack-ue-threejs-blender-unity | `https://github.com/JaronKBragg7337/asset-pack-ue-threejs-blender-unity.git` |
| 9 | Beneking102/bene-proggen-maps | `https://github.com/Beneking102/bene-proggen-maps.git` |
| 10 | Jpalmer95/cc0-asset-index | `https://github.com/Jpalmer95/cc0-asset-index.git` |
| 11 | mintdotgg/free-3d-models | `https://github.com/mintdotgg/free-3d-models.git` |

(`shooter-asset-library` and `mapforge` were each sent twice; they are listed once.)

## Clone them outside the project

Keep them out of this repo (they can be large). From a scratch folder:

```
mkdir ~/asset-research && cd ~/asset-research
git clone --depth 1 https://github.com/kayquer/kit-cidade-lowpoly.git
# ... one clone per row above
```

## Before an asset goes into the game

1. **Check the licence** of the repo and of each file (CC0 is safe; "free to use" without a licence file is not enough). Note the source and licence in `README.md` under *Credits and assets*.
2. **No Minecraft assets** anywhere in the game (see [AI_CONTEXT.md](../AI_CONTEXT.md); `tests/noMinecraft.test.ts` checks the folders and imports).
3. Prefer **glTF / GLB**, low-poly, with embedded textures. Put city models in `src/assets/city/<name>/` and load them with `loadCityModel` (`src/story/CityModels.ts`); keep the file names the owner gives.
4. Test the size: the Android build bundles every file, so check the APK size and the phone's frame rate.
