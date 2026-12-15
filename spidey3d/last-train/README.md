# Spider-Man · Last Train

[Play the 60-second film](https://vesanieminen.github.io/AI-slop/spidey3d/last-train/) in a browser with WebGL 2. Choose **Save HTML** for a self-contained offline copy. Three.js, the score, all 21 [surface maps](./maps/README.md) and the shaders are embedded in that file.

Five human opponents ambush Spider-Man at an elevated station. The fight continues on a moving train and turns into a rescue above the river. The earlier [After Hours 3D](https://vesanieminen.github.io/AI-slop/spidey3d/) has its own player.

## Playback

| Control | Action |
| --- | --- |
| Space or tap the picture | Play or pause |
| Left and right | Step by 1/60 s when paused, skip a second during playback |
| S | Cycle between full, half and quarter speed |
| Q | Cycle between Auto, Cinema and Lite |
| R | Restart |
| M | Toggle audio |
| F | Toggle fullscreen when supported |

Auto adapts the drawing buffer to the time taken by recent frames. Cinema uses multisample antialiasing and the full lighting and lens effects at up to 1920 × 1080. Lite caps the width at 720 pixels and skips the extra reflection camera and lens blur. Paused frames always use full detail. Hardware acceleration is recommended. Playback follows the Web Audio clock and the browser's display refresh rate.

## Running from source

From the repository root with Node 24, run `npm ci`, then `npm run dev`. Open the development server's `/spidey3d/last-train/` path. Run `npm run build` to write the standalone player to `dist/spidey3d/last-train/index.html`.

Run `node --test spidey3d/motion.test.js spidey3d/last-train/action.test.js` to check both 3D films.

## How the sequence works

- [Action](./action.js) defines the performers' movements and the world-space targets for each catch. [Actor](./actor.js) solves the limbs after interpolating body poses. [Hands](./hands.js) filters each wrist's orientation independently of its position.
- [Direction](./direction.js) sets up the camera moves, cuts and impact cues. [Score](./score.js) synthesizes the 120 BPM stereo track, environmental sounds and contact effects.
- [Station](./station.js), [skyline](./skyline.js) and [opposition](./opposition.js) build the three environments and five opponents. [Materials](./materials.js) generates the suit weave and the prefiltered lighting environment.
- [Effects](./effects.js) animates the silk, rain, spray and contact shadows. [Film](./film.js) renders the shadow map, wet platform reflection and main camera, then applies the [lens and color grade](./grade.glsl).
