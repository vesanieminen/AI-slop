# The Last City

[![The Last City at twilight](public/assets/preview.jpg)](https://vesanieminen.github.io/AI-slop/)

[Explore the city](https://vesanieminen.github.io/AI-slop/) · [Fly a route](https://vesanieminen.github.io/AI-slop/?district=neon&seed=124828)

Visit four overlooks, then take an endless flight through a city built as you move. Turn on sound for *Afterimage*, an original electronic score with a changing rhythm section, radio chimes, rain and passing air traffic. Headphones bring out the stereo motion.

## Exploring

- Use the arrows to visit Neon Heights, Echo Harbor, Sky Shrine and Solstice. Drag to look, scroll or pinch to zoom, and double-tap to reset.
- **Start flight** follows the district's skyway. Use the bottom controls to pause, adjust speed or roll a new route. Share copies a link to the same district, atmosphere and route seed. Flights start at the beginning of the route.
- **Settings** includes separate music and city levels, atmosphere, resolution, reduced motion and a clean image download.
- **H** hides the controls. Click or tap to restore them. **M** toggles audio, **S** opens settings, **F** toggles fullscreen on supported devices, and **Esc** returns from flight.
- WebGL 2 enables 3D flight. A Canvas 2D fallback keeps the four overlooks, sound, rain and zoom available without it.

## Development

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev`. For a production check, run the following commands.

```sh
npx playwright install --only-shell chromium
npm run build
npm test
```

The tests serve the production bundle at the repository subpath. Set `TOUR_URL` to an existing deployment URL with a trailing slash to run the browser checks against that deployment. The GitHub Actions workflow builds and tests each push to main, then publishes only `dist/` to GitHub Pages.

## How it works

The four scenic views combine original generated matte paintings with projected foreground facades, tracked lights, shader effects and 3D models. Flight uses a separate Three.js world. Each 320-metre block derives its geometry from a route seed and block number. The renderer recycles the visible stretch, animates traffic, reflects the harbor skyline and applies bloom. All sound is synthesized with Web Audio. Assets and fonts are served locally with no analytics, third-party player or ad network.

The environment paintings, facade atlas and neon posters were made with OpenAI image generation. Fictional brands fill the city screens. An occasional Java easter egg uses the [Vaadin](https://vaadin.com/) [wordmark](https://brand.vaadin.com/images/vaadin-logo-light.svg). Vaadin is a trademark of its owner. This is an independent project. Licenses for Three.js, Space Grotesk, IBM Plex Mono and Orbitron are in [public/licenses](public/licenses/).
