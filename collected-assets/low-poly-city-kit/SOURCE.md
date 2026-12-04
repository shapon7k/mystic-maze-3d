# Low Poly City Kit (Kit Cidade Low Poly): collected

- **Source:** https://github.com/kayquer/kit-cidade-lowpoly (cloned with `--depth 1`, December 2026)
- **Authors:** Kayque Rotondo and Cláudia Dias Roxinol
- **Licence:** CC0 1.0 (public domain, see `LICENSE`): commercial use allowed, attribution optional (credited in the main README anyway).
- **What it is:** 129 low-poly glTF/GLB models (flat colours, no textures, at most 1,500 triangles each): houses, shops, public buildings, industry, parks, **modular 2 x 2 road and terrain tiles**, vehicles, street furniture, trees, riverside props. File and folder names are Portuguese; `nomes_en.json` and `README.md` list English names.
- **In the game:** 25 of its buildings are in `src/assets/city/kit/` and fill the free city blocks (see `Docs/kit-city.md`). This folder itself is outside `src/`, so the rest is not in the Android build. To use a model: copy the `.glb` to `src/assets/city/<name>/` and load it with `loadCityModel` (`src/story/CityModels.ts`).
- **Orientation / scale:** Y up, front faces -Z; 1 lot = 2 x 2 units (our city uses metres, so scale the models: a 40 m block is 20 lots).

Why this one: it is the only repo of the list that is both a ready-made *city map kit* and clearly public domain. `bene-proggen-maps` is GPL-3.0 (copyleft) and `mapforge` (MIT) is a web map editor tool, not 3D city models.
