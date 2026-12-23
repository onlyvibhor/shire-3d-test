# The city's Blender pipeline

Needs Python 3.13 with `pip install bpy OpenEXR scipy pillow` (Blender 5 as a module; no Blender app needed).

**Art the game loads** (written to `public/assets/city`):

- `python tiles.py [neon0 neon1 glass haveli frieze stone dado panel buti]`: facades modelled as real geometry, then baked to
  seamless tiles: colour with occlusion, normals, roughness/metalness, and the light their own windows and neon
  throw on them. `dado`, `panel` and `buti` dress the walls of the four buildings (`src/rooms/finish.js`). (`road-*.webp` is plain generated noise.)
- `python models.py`: the chhatri, the jharokha and the tower crown (`kit.glb`) with one shared atlas.

**The whole island in Cycles** (everything goes in `work/`, which git ignores):

1. `npm run dev`, then `node export-scene.mjs`: every visible mesh, material and picture from the running game.
2. `python build_scene.py`: rebuilds it as `work/city.blend`.
3. `python render_shot.py night 2560 1440 72`, then `python grade_shot.py night`. Shots: tower, loop, aerial,
   street, night, nightcity.
4. The game's reflections: `python render_shot.py envday 1024 512 96`, the same for `envnight`, then
   `python env_to_hdr.py`.
