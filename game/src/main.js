/**
 * Main entrypoint for PELAGIS DRIFT.
 * Initializes the DPR-aware viewport canvas, Web Audio synthesizer,
 * central GameState, DOM HudController, input handlers, and fixed-step loop.
 */

import { ExpeditionAudio } from "./audio.js";
import { HudController } from "./hud.js";
import { bindInputHandlers } from "./input.js";
import { renderSurfaceScene } from "./roverRenderer.js";
import { renderOrbitScene } from "./spaceRenderer.js";
import { GameState } from "./state.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

let viewW = window.innerWidth;
let viewH = window.innerHeight;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = Math.max(320, window.innerWidth);
  viewH = Math.max(320, window.innerHeight);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

resizeCanvas();
window.addEventListener("resize", resizeCanvas);

const audio = new ExpeditionAudio();
const state = new GameState(audio);
const hud = new HudController(state);

bindInputHandlers(canvas, state, hud);
hud.sync(true);

let lastTime = performance.now();
let hudAccumulator = 0;

function frame(now) {
  const rawDt = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(rawDt, 0.05);

  state.step(dt);

  const showSurface =
    (state.screen === "surface" ||
      (state.screen === "discovery" && state.returnScreen === "surface")) &&
    state.surface;

  if (showSurface) {
    renderSurfaceScene(ctx, viewW, viewH, state.surface);
  } else {
    renderOrbitScene(ctx, viewW, viewH, state, state.atlas);
  }

  hudAccumulator += dt;
  if (hudAccumulator >= 0.05 || state.screen !== hud.lastScreen) {
    hudAccumulator = 0;
    hud.sync(false);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
