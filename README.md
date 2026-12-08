# PELAGIS DRIFT

**Offline 2D orbital and planetary surface space exploration game** built with vanilla HTML5 Canvas2D, ES modules, and procedural Web Audio. Zero external dependencies.

**Play online:** https://mekswo.github.io/pelagis-drift/

![PELAGIS DRIFT orbital flight](./screenshots/1-cover.jpg)

## Overview

Pilot **SSV Astrolabe IV** across the flaring **Sol-Pelagis** star system before the 12.0 Solar Cycle flare window closes:

- **Newtonian Orbital Flight & Gravity Wells:** Burn thrust, brake with retro jets, follow the live curved teal gravity-slingshot prediction arc, and skim comet tails or icy asteroids for propellant.
- **Harmonic LIDAR Scanning:** Pulse radial scan waves to reveal hidden deep-rim anomalies (`Aurelia Vault`) and hold orbit to lock on.
- **Playable MOTH-6 Surface Rover:** Deploy onto **Cinder-V**, **Glacies-9**, and **Verdant-K** to drive 6-wheel terraced terrain, hop chasms with jump-jets, and fire the survey laser to drill core samples.
- **Branching Expedition Protocols:** Choose between fuel/hull recovery, permanent ship modules (`Kepler Nozzle`, `Aether Scoop`, `Harmonic Array`, `Basalt Plating`), or deep-rim vault bearings.
- **Safe Extraction & Route Atlas:** Return and dock at **Orrery Relay** before Cycle 0.0 to bank your Field Log with a **+25% Safe Return Bonus** and review your full recorded dotted flight trace.

### Controls

| Context | Input | Action |
| :--- | :--- | :--- |
| **Orbit** | `W A S D` / Arrow keys / Drag canvas | Steer, burn thrust, and retro-brake (`S`) |
| **Orbit** | `Space` | Pulse radial LIDAR wave |
| **Orbit** | `E` | Deploy MOTH-6 rover on landable planet / Dock at Orrery Relay |
| **Orbit** | Mouse wheel or `Q` / `Z` | Zoom camera out / in |
| **Surface** | `A` / `D` and `W` | Drive rover and fire jump-jets |
| **Surface** | Hold `Space` | Fire core survey laser drill |
| **Surface** | `L` or `Esc` | Launch back to orbit |
| **Modals / Audio** | `1` / `2`, `M`, `R`, `Enter` | Pick protocol choice, toggle sound, replay / new sector seed |

## Run Locally

Because the game uses ES modules (`<script type="module">`), serve the `game/` directory with any static server:

```bash
python -m http.server 8080 --directory game
```

Then open `http://localhost:8080` in your browser.

## Project Structure

```text
game/
  index.html             # Semantic shell and inline SVG favicon
  styles.css             # Voyager Brass & Obsidian responsive UI
  src/
    main.js              # DPR-aware canvas resize and fixed-step game loop
    state.js             # Central state machine, field log, upgrades, scoring
    worldData.js         # Seeded star system cartography, sites, SVG specimen seals
    physics.js           # Newtonian gravity wells, slingshot prediction, comet scooping
    scanner.js           # Radial LIDAR wave expansion, echoes, orbital lock-on
    rover.js             # MOTH-6 surface driving, jump-jets, laser drilling physics
    textures.js          # Offscreen procedural 3D Lambertian/Fresnel sphere & nebula baker
    spaceRenderer.js     # Orbital scene, starfield, rings, astrolabe grid, star chart
    roverRenderer.js     # Side-view biome skies, rising ringed gas giant, rover & laser
    hud.js               # Telemetry bars, Field Log rail, minimap, discovery & debrief UI
    input.js             # Unified keyboard, pointer drag, wheel, and touch controls
    audio.js             # Procedural Web Audio synthesizer (thrusters, sonar, drill, chimes)
    rng.js               # Seeded PRNG and 2D fBM noise helpers
screenshots/             # 1280x800 verified captures from Chrome playtest
main.ts                  # make.fun deterministic dossier entrypoint (Node 22+)
vendor/                  # make.fun dossier library
```

## Gallery

| Title Screen | MOTH-6 Surface Rover & Decision | Safe Extraction Debrief Atlas |
| :---: | :---: | :---: |
| ![Title screen](./screenshots/2-start.jpg) | ![Surface rover](./screenshots/3-surface.jpg) | ![Debrief atlas](./screenshots/4-debrief.jpg) |

## Origin

Original entry built for the `make.fun` space exploration game bounty (`best-space-exploration-game-20261204-1200`), finishing **#1,000 / 17,015** (top 5.9%, score `627,530`). The original bounty anchor and submission commits are preserved in git history (`5955d4a`).

## License

[MIT](./LICENSE)
