# The city's Blender pipeline

Needs Python 3.13 with `pip install bpy OpenEXR scipy pillow scikit-image fast-simplification` (Blender 5 as a module; no Blender app needed).

**Art the game loads** (written to `public/assets/city`):

- `python tiles.py [neon0 neon1 glass haveli frieze stone dado panel buti]`: facades modelled as real geometry, then baked to
  seamless tiles: colour with occlusion, normals, roughness/metalness, and the light their own windows and neon
  throw on them. `dado`, `panel` and `buti` dress the walls of the four buildings (`src/rooms/finish.js`). (`road-*.webp` is plain generated noise.)
- `python models.py`: the chhatri, the jharokha and the tower crown (`kit.glb`) with one shared atlas.
- `python vehicles.py`: the roadster, the café racer and the town bicycle (`ride.glb` and `ride-*.webp`), used by
  `src/ridemodels.js`. Compress the result before committing it (3.1 MB becomes 1.1 MB):
  `npx gltf-transform meshopt ride.glb ride.glb --level medium`. `python vehicles.py preview` only builds the scene.
- `python people.py`: the people (`people.bin`), put together by `src/people.js`: a body per outfit and build, heads, hair
  and beards, each with two lighter copies. All of it takes about ten minutes on four cores (`JOBS=4`);
  `python people.py head- body-kurta` rebuilds only the parts whose names start that way and keeps the rest.

**The whole island in Cycles** (everything goes in `work/`, which git ignores):

1. `npm run dev`, then `node export-scene.mjs`: every visible mesh, material and picture from the running game.
2. `python build_scene.py`: rebuilds it as `work/city.blend`.
   One building instead: `node export-scene.mjs http://localhost:5173 awards`, then `python build_scene.py awards`.
3. `python render_shot.py night 2560 1440 72`, then `python grade_shot.py night`. Shots: tower, loop, aerial,
   street, night, nightcity, gate1 to gate9 (gate7night for the evening), and hall and trophies (the awards room).
4. The game's reflections: `python render_shot.py envday 1024 512 96`, the same for `envnight`, then
   `python env_to_hdr.py`.
