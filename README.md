<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="assets/header-light.svg" />
  <img src="assets/header-dark.svg" alt="PELAGIS DRIFT" width="100%" />
</picture>

<p align="center">
  <a href="https://mekswo.github.io/pelagis-drift/"><img src="https://img.shields.io/badge/Play_Online-mekswo.github.io-0E3462?style=flat-square" alt="Play Online" /></a>
  <img src="https://img.shields.io/badge/Engine-HTML5_Canvas2D-1D63B0?style=flat-square" alt="HTML5 Canvas2D" />
  <img src="https://img.shields.io/badge/Audio-Procedural_Web_Audio-2B77C6?style=flat-square" alt="Procedural Web Audio" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-4A6A8A?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="#overview">Overview</a> &nbsp;·&nbsp;
  <a href="#controls">Controls</a> &nbsp;·&nbsp;
  <a href="#gallery">Gallery</a> &nbsp;·&nbsp;
  <a href="#run-locally">Run Locally</a> &nbsp;·&nbsp;
  <a href="#origin">Origin</a>
</p>

**Offline 2D orbital and planetary surface space exploration game** built with vanilla HTML5 Canvas2D, ES modules, and procedural Web Audio — zero external dependencies.

<p align="center">
  <a href="https://mekswo.github.io/pelagis-drift/">
    <img src="./screenshots/1-cover.jpg" alt="PELAGIS DRIFT orbital flight" width="100%" />
  </a>
</p>

## Overview

Pilot **SSV Astrolabe IV** across the flaring **Sol-Pelagis** star system before the 12.0 Solar Cycle flare window closes.

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Newtonian Orbital Flight &amp; Gravity Wells</strong><br />
      Burn thrust, brake with retro jets, follow the live curved gravity-slingshot prediction arc, and skim comet tails or icy asteroids to scoop propellant.
    </td>
    <td width="50%" valign="top">
      <strong>Harmonic LIDAR Scanning</strong><br />
      Pulse radial scan waves to uncover hidden deep-rim anomalies (<code>Aurelia Vault</code>) and hold stable orbit to lock on.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Playable MOTH-6 Surface Rover</strong><br />
      Land on <strong>Cinder-V</strong>, <strong>Glacies-9</strong>, and <strong>Verdant-K</strong> to drive 6-wheel terraced terrain, hop chasms with jump-jets, and fire the survey laser to drill core samples.
    </td>
    <td width="50%" valign="top">
      <strong>Ship Upgrades &amp; Safe Extraction</strong><br />
      Pick permanent ship modules (<code>Kepler Nozzle</code>, <code>Aether Scoop</code>, <code>Harmonic Array</code>, <code>Basalt Plating</code>) and dock back at <strong>Orrery Relay</strong> before Cycle 0.0 for a <strong>+25% Safe Return Bonus</strong> and full flight-trace debrief atlas.
    </td>
  </tr>
</table>

## Controls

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

## Gallery

| Title Screen | MOTH-6 Surface Rover & Decision | Safe Extraction Debrief Atlas |
| :---: | :---: | :---: |
| ![Title screen](./screenshots/2-start.jpg) | ![Surface rover](./screenshots/3-surface.jpg) | ![Debrief atlas](./screenshots/4-debrief.jpg) |

## Run Locally

Because the game uses ES modules (`<script type="module">`), serve the `game/` directory with any static server:

```bash
python -m http.server 8080 --directory game
```

Then open `http://localhost:8080` in your browser.

<details>
<summary><strong>Project Structure</strong></summary>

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
screenshots/             # 1280x800 gameplay screenshots
main.ts                  # make.fun deterministic dossier entrypoint (Node 22+)
vendor/                  # make.fun dossier library
```

</details>

## Origin

Original entry built for the `make.fun` space exploration game bounty (`best-space-exploration-game-20261204-1200`), finishing **#1,000 / 17,015** (top 5.9%, score `627,530`). The original bounty anchor and submission commits are preserved in git history (`5955d4a`).

---

<p align="center">
  <sub><a href="./LICENSE">MIT License</a> · <a href="https://github.com/MeksWo">github.com/MeksWo</a></sub>
</p>
