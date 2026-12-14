# Northworks — Hall 03

[Walk into the hall](https://vesanieminen.github.io/AI-slop/northworks/) · [Watch the camera tour](https://vesanieminen.github.io/AI-slop/northworks/?tour)

[![View from the entrance](../public/northworks/preview.jpg)](https://vesanieminen.github.io/AI-slop/northworks/)

The yellow diamond marks the next inspection. Start at Receiving and trace plate B17 through Welding to Hydro Test. Your three entries stay in this browser. You can also explore freely. The inspection is fictional and the equipment is scenery.

| Control | Action |
|---|---|
| WASD, Shift | Walk, run |
| Drag, arrow keys | Look around |
| E | Inspect at the diamond |
| B | Casebook |
| Tab or round map | Floor plan and fast travel |
| Z or wheel | Zoom |
| F, C, Space | Torch, crouch, jump |
| P, H | Save a clean PNG, hide or restore controls |
| M | Toggle workshop audio |
| Esc | Menu or leave tour |

On a phone, use the left thumb stick and drag anywhere on the scene to look around. Tap the map to jump to a station. The menu includes graphics presets, motion settings and a five-shot camera tour. Reduced motion keeps the camera still on load. The tour can still be started from the menu.

## Runtime

WebGL 2 and a current browser are required. The hall is built as an indexed mesh. Its 32-byte vertex format packs position, normals, paint, metalness, roughness, material class, emission, decal coordinates and either baked lighting or a lightmap address. The renderer splits out lettering to allow early depth rejection on opaque surfaces.

The fragment shader combines a GGX specular lobe, a roughness-filtered environment, baked sunlight, indirect light and local sources. A mirrored pass supplies the floor reflection. Screen-space light shafts sample a sun depth map and use depth-aware upsampling. Bloom and a filmic curve finish the frame. The geometry and sunlight are static. Dust, welding arcs, flying sparks, flashlight, camera and floor reflections update in real time. Battery saver skips the planar reflection pass and multisampling. Sound uses Web Audio.

## Development

From the repository root, run `npm ci`, then `npm run dev` and open `/northworks/`. The Vite build emits this page and The Last City in the same `dist/`. The [browser tests](../tests/northworks.mjs) exercise the production build under the repository prefix. See the [root instructions](../README.md#development) for the full check.

Geometry and lighting assets are checked in. To rebuild after editing [the model](../tools/hall/model.js), use Linux with GCC, OpenMP, Embree 4 development headers and ImageMagick. From the repository root run `bash tools/hall/build.sh 96`. The argument is the sample count per lighting point. Use a smaller count while iterating. The script prints the temporary directory containing the raw buffers and PPMs. The offline tracer stores ambient visibility, solar visibility and diffuse bounce on separate channels. Camera motion never invokes the tracer.

## Materials and licenses

The equipment, building and signage were modeled for this scene. [Hangar Concrete Floor](https://polyhaven.com/a/hangar_concrete_floor) by Dimitrios Savva and [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) by Rob Tuytel are [CC0](https://polyhaven.com/license). To rebuild the packed textures, download the 2K JPG diffuse, OpenGL normal and roughness maps for each asset. Save them as `<asset>_diff.jpg`, `<asset>_nor_gl.jpg` and `<asset>_rough.jpg`. Run `python tools/hall/maps.py DIRECTORY` with NumPy and Pillow. The four channels store normal XY, grayscale albedo variation and roughness variation.

Three.js, fflate, Barlow Condensed, Space Grotesk and IBM Plex Mono licenses are in [public/licenses](../public/licenses/). Assets and fonts are served locally.
