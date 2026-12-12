# The Last City

[![The Last City at twilight](public/assets/preview.jpg)](https://vesanieminen.github.io/AI-slop/)

[Explore the city](https://vesanieminen.github.io/AI-slop/) · [Fly over Neon Heights](https://vesanieminen.github.io/AI-slop/?district=neon&seed=124828) · [Follow the sun through Solstice](https://vesanieminen.github.io/AI-slop/?district=spire&seed=124828)

Visit four overlooks, then take an endless flight through the city in the Kestrel. Turn on sound for *Afterimage*, an original electronic score with a changing rhythm section, radio chimes, rain and passing air traffic. Headphones bring out the stereo motion.

## Exploring

- Use the arrows to visit Neon Heights, Echo Harbor, Sky Shrine and Solstice. Drag to look, scroll or pinch to zoom, and double-tap to reset the camera.
- Choose **Start flight** to follow the district's skyway. Drag to orbit the Kestrel. Press **C** or use the camera button to switch between the chase and forward views.
- Pause the flight to inspect the vehicle from any angle. The bottom controls also let you change speed and roll a new route. **Share** copies a link to the beginning of the same route with the selected district, atmosphere and camera mode.
- Press **S** for settings. Adjust the music and city sounds, try a thunderstorm, tune lens bloom, reduce motion or save a clean image. **Adaptive** responds to frame time. **Ultra** increases the render and reflection budgets. **Battery saver** reduces resolution and uses simpler lighting.
- Press **H** to hide controls, then click or tap to restore them. **M** toggles audio, **F** toggles fullscreen on supported devices, **R** changes the route and **Esc** returns from flight.
- WebGL 2 enables 3D flight. A Canvas 2D fallback keeps the four overlooks, sound, rain and zoom available without it.

[![The Kestrel banking over a neon skyway, captured in the browser on route 124828](docs/kestrel.jpg)](https://vesanieminen.github.io/AI-slop/?district=neon&seed=124828)

## Development

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev`. For a production check, run the following commands.

```sh
npx playwright install --only-shell chromium
npm run build
npm test
```

The tests inspect both meshes, check seeded city geometry and billboard frequency, and serve the production bundle at the repository subpath for a browser tour. Set `TOUR_URL` to an existing deployment URL with a trailing slash to run the browser checks against that deployment. GitHub Actions builds and tests each push to main, then publishes only `dist/` to GitHub Pages.

The packed aircraft meshes are checked in. To rebuild them after editing [the model](tools/kestrel.py), use Blender 5.0 in the repository root.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/kestrel.py
```

Blender bevels the bodywork and bakes local ambient occlusion with 64 rays per vertex. The exporter writes indexed geometry, surface normals, material IDs and occlusion to `kestrel.bin` and a lighter traffic mesh to `courier.bin`. The browser animates the fans, intake vanes and exhaust.

## How it works

The four overlooks combine original matte paintings with projected foreground facades, lights, weather and 3D traffic. Flight runs in a separate Three.js world. Each 320-metre block derives its geometry from a route seed and block number. The renderer recycles the visible stretch as you fly.

The vehicle and city use custom metallic-roughness shaders. A rolling cubemap reflects passing towers in the paint and glass. A mirrored camera supplies reflections on water and wet roads. High and Ultra add skyline shadows, light scattering through haze, depth of field and motion blur. The lens pass adds bloom, horizontal streaks and internal reflections before the final display transform.

All sound is synthesized with Web Audio. Assets and fonts are served locally with no analytics, third-party player or ad network.

## Artwork and credits

The environment paintings, facade atlas, illustrated posters and district holograms were made with OpenAI image generation. Fictional brands fill the city screens. An occasional Java Easter egg uses the [Vaadin](https://vaadin.com/) wordmark. Look for its glowing reindeer over [Sky Shrine](https://vesanieminen.github.io/AI-slop/?district=shrine). The [wordmark](https://brand.vaadin.com/images/vaadin-logo-light.svg), [symbol](https://brand.vaadin.com/images/vaadin-symbol.svg) and [ASCII reindeer](https://brand.vaadin.com/_astro/geeky-reindeer.C7OrV36e_1jAzhr.webp) come from [Vaadin's brand guide](https://brand.vaadin.com/). Vaadin is a trademark of its owner. This is an independent project.

Licenses for Three.js, fflate, Space Grotesk, IBM Plex Mono and Orbitron are in [public/licenses](public/licenses/).
