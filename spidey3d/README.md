# Spider-Man · After Hours 3D

[Play the 30-second short](https://vesanieminen.github.io/AI-slop/spidey3d/)

The film uses WebGL 2 and Three.js. **Play with sound** starts the original stereo score. **Save HTML** downloads a self-contained copy with the renderer, shaders and synthesizer embedded. All meshes and textures are generated in the browser.

## Controls

| Key | Action |
| --- | --- |
| Space | Play or pause |
| Left or right | Step by 1/60 second while paused, or skip a second during playback |
| R | Restart |
| M | Toggle sound |
| F | Toggle fullscreen on supported browsers |

## Local development

Run these commands from the repository root with Node 24.

```sh
npm ci
npm run dev
```

Open `/spidey3d/` on the development server. The download control appears in the production build.

```sh
node --test spidey3d/motion.test.js
npm run build
npm run preview
```

The postbuild step writes the standalone document to `dist/spidey3d/index.html`.

## Editing the animation

- `motion.js` defines the jump, pendulum paths, contact points and joint controls in metres and seconds. Positive Y points up. The avenue runs along positive Z.
- `figure.js` builds the suit and articulated fingers. `camera.js` controls the dolly and the first-person arm poses.
- `city.js`, `city.glsl` and `sky.glsl` generate architecture, vehicles and lighting. `effects.js` draws the webs, contact shadows and landing dust.
- `film.js` renders the city through a depth-based motion blur pass. The player in `main.js` samples the score clock on each animation frame. It reduces the render resolution on slower devices.
- `score.js` synthesizes the music and foley at 120 BPM. Its cues use beats, so a web shot at 5.5 seconds lands on beat 11.
