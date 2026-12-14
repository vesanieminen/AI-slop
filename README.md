# Interactive scenes

- [Northworks — Hall 03](https://vesanieminen.github.io/AI-slop/northworks/) · [30-second tour](https://vesanieminen.github.io/AI-slop/northworks/?tour)
- [The Last City](https://vesanieminen.github.io/AI-slop/)

## Northworks — Hall 03

[![Sunlight crossing the workshop between a forklift and a steel pressure vessel](public/northworks/preview.jpg)](https://vesanieminen.github.io/AI-slop/northworks/)

Follow plate B17 from the receiving rack through a welding bay to the hydro test station. Drag to look and walk with WASD or the touch stick. Select the round map for fast travel. Use the camera to save a clean shot. [Controls, rendering and credits](northworks/README.md).

| [![Forklift](docs/forklift.jpg)](docs/forklift.jpg) | [![Welding station](docs/welding.jpg)](docs/welding.jpg) |
| --- | --- |
| [![Hydro test](docs/hydro.jpg)](docs/hydro.jpg) | [![View from the gantry](docs/gantry.jpg)](docs/gantry.jpg) |

## The Last City

[![The Last City at twilight](public/assets/preview.jpg)](https://vesanieminen.github.io/AI-slop/)

[Explore The Last City](https://vesanieminen.github.io/AI-slop/)

Visit four overlooks, then take an endless flight through the city in the Kestrel. Turn on sound for four original electronic songs, radio chimes, rain and passing air traffic. Headphones bring out the stereo motion.

## Take a flight

Each link starts a flight on route 124828. The first stretch follows the skyline of the district, then the route winds into the rest of the city.

| [Neon Heights](https://vesanieminen.github.io/AI-slop/?district=neon&seed=124828) | [Echo Harbor](https://vesanieminen.github.io/AI-slop/?district=bay&seed=124828) |
| --- | --- |
| [![The Kestrel flying past a portrait and lit workshops in the rain](docs/kestrel.jpg)](https://vesanieminen.github.io/AI-slop/?district=neon&seed=124828) | [![A luminous humpback swimming above the docks in the moonlight](docs/harbor.jpg)](https://vesanieminen.github.io/AI-slop/?district=bay&seed=124828) |
| **[Sky Shrine](https://vesanieminen.github.io/AI-slop/?district=shrine&seed=124828)** | **[Solstice](https://vesanieminen.github.io/AI-slop/?district=spire&seed=124828)** |
| [![A floating fox mask, petals, a torii and the five-storey pagoda](docs/shrine.jpg)](https://vesanieminen.github.io/AI-slop/?district=shrine&seed=124828) | [![A golden koi, hanging gardens and the sun framed by a ring](docs/solstice.jpg)](https://vesanieminen.github.io/AI-slop/?district=spire&seed=124828) |

## Exploring

- Use the arrows to visit Neon Heights, Echo Harbor, Sky Shrine and Solstice. Drag to look, scroll or pinch to zoom, and double-tap to reset the camera.
- Choose **Start flight** to follow the district's skyway. Drag to orbit the Kestrel. Press **C** or use the camera button to switch between the chase and forward views.
- Pause the flight to inspect the vehicle from any angle. The bottom controls also let you change speed and roll a new route. **Share** copies a link to the beginning of the same route with the selected district, atmosphere and camera mode.
- Press **S** for settings. Adjust the music and city sounds, change the weather, tune lens bloom, reduce motion or save a clean image. Neon Heights opens in a thunderstorm. Choose **District default** to return to each district’s own weather after a manual change.
- Use the eye button in the top right or press **H** to hide and show controls. You can also tap the scene to bring them back. **M** toggles audio, **F** toggles fullscreen on supported devices, **R** changes the route and **Esc** returns from flight.
- WebGL 2 enables 3D flight. A Canvas 2D fallback keeps the four overlooks, sound, rain and zoom available without it.

## Music and traffic

Each district has its own [score](src/songs.js). The music crossfades as you switch districts. Starting a flight brings in more percussion without interrupting the melody. The track title appears under **Music** in Settings.

| District | Song | Sound |
| --- | --- | --- |
| Neon Heights | *Afterimage* | A low, distorted sequencer and a gliding lead over the rain |
| Echo Harbor | *Tidal Memory* | Electric piano in 6/8 with a deep, bending call beneath it |
| Sky Shrine | *Paper Lanterns* | Plucked strings, breathy flute and staggered drum accents |
| Solstice | *Sunward* | Bright arpeggios, wide strings and a rising brass theme |

The closest flying cars have individual motors, turbines and slipstreams. The stereo position follows the camera, pitch changes with relative motion, and a quieter reflection comes back from the other side of the street. Use **City sounds** to adjust the traffic and weather together, independently of the music.

## Graphics

**Adaptive** measures how long frames take to render and adjusts resolution, reflection quality, rain density and view distance. Open **Settings** during flight to see the current distance. You can also choose a fixed graphics preset.

| Graphics | View distance |
| --- | --- |
| Adaptive | 1.35, 2.25, 3.56 or 5.4 km |
| Battery saver | 1.35 km |
| High | 3.56 km |
| Ultra | 5.4 km |

## Development

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev`. For a production check, run the following commands.

```sh
npx playwright install --only-shell chromium
npm run build
npm test
```

The tests inspect the aircraft and animated projections, check flight clearance, compare streamed and freshly generated buildings, and measure billboard frequency. A WebGL test checks animated fin highlights before bloom and verifies that the walls stay behind the windows on long flights. Offline audio tests check the rain level and loop, render all four songs and verify their transitions. They also check that the direction and pitch of a passing car follow the camera and its motion. A browser tour serves the production bundle at the repository subpath and checks controls, share links, graphics recovery and compatibility mode. Set `TOUR_URL` to an existing deployment URL with a trailing slash to run the browser checks against that deployment. GitHub Actions builds and tests each push to main, then publishes only `dist/` to GitHub Pages.

The packed aircraft meshes are checked in. To rebuild them after editing [the model](tools/kestrel.py), use Blender 5.0 in the repository root.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/kestrel.py
```

Blender bevels the bodywork and bakes local ambient occlusion with 64 rays per vertex. The exporter writes indexed geometry, surface normals, material IDs and occlusion to `kestrel.bin` and a lighter traffic mesh to `courier.bin`. The browser animates the fans, intake vanes and exhaust.

## How it works

The four overlooks combine original matte paintings with projected facades, moving clouds, lights and 3D traffic. The [district plans](src/plan.js) use building positions and rooflines from those views to place more than 100 sites per district. These guide the 3D reconstruction, with adjustments for the flight path and the space each building needs.

Flight runs in Three.js. The browser builds the next 320-metre stretch across many frames as the Kestrel approaches. Near the camera, windows show furnished rooms, blinds and moving occupants using [interior mapping](src/interior.js). Further away, simpler versions of the same buildings form the skyline. The whale, fox and koi have animated meshes. The human projection keeps the original portrait and animates the light across it.

The vehicle and city use custom metallic-roughness shaders. A rolling cubemap reflects passing towers in the paint and glass. A mirrored camera supplies reflections on water and wet roads. High and Ultra add skyline shadows, light scattering through haze, depth of field and motion blur. The lens pass adds bloom, horizontal streaks and internal reflections before the final display transform.

Rain falls through three nested volumes around the camera. The streaks follow the relative motion of the drops and aircraft, pick up nearby light and disappear behind solid surfaces. Storms add ripples, water on the lens, lightning and thunder.

Web Audio synthesizes the music, vehicles and thunder. A stereo rain recording loads only when rain is audible. Assets and fonts are served locally with no analytics, third-party player or ad network.

## Artwork and credits

The rain uses a 36-second excerpt of [AMB Rain Loop 2](https://opengameart.org/content/amb-rain-loop-2) by XeonFolf ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). The recording was equalized and crossfaded for seamless looping.

The environment paintings, facade and interior textures, illustrated posters and hologram artwork were made with OpenAI image generation. Fictional brands fill the city screens. An occasional Java Easter egg uses the [Vaadin](https://vaadin.com/) wordmark. Look to the right about 27 seconds into [Sky Shrine](https://vesanieminen.github.io/AI-slop/?district=shrine&seed=124828) at normal speed to spot the glowing reindeer. The [wordmark](https://brand.vaadin.com/images/vaadin-logo-light.svg), [symbol](https://brand.vaadin.com/images/vaadin-symbol.svg) and [ASCII reindeer](https://brand.vaadin.com/_astro/geeky-reindeer.C7OrV36e_1jAzhr.webp) come from [Vaadin's brand guide](https://brand.vaadin.com/). Vaadin is a trademark of its owner. This is an independent project.

The signs use a locally served subset of [Noto Sans JP](https://fonts.google.com/noto/specimen/Noto+Sans+JP). Licenses for that font, Space Grotesk, IBM Plex Mono, Orbitron, Three.js and fflate are in [public/licenses](public/licenses/).
