/**
 * Unified keyboard, mouse pointer-steer, and scroll-wheel input bindings
 * for orbital flight, MOTH-6 rover excursions, and modal shortcut selection.
 */

export function bindInputHandlers(canvas, state, hud) {
  const preventKeys = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
    " "
  ]);

  function onKeyDown(ev) {
    if (preventKeys.has(ev.key) || preventKeys.has(ev.code)) {
      ev.preventDefault();
    }
    const code = ev.code;
    state.audio.unlock();

    if (code === "KeyM" && !ev.repeat) {
      state.audio.toggleMute();
      hud.sync(true);
      return;
    }

    if (state.screen === "title") {
      if ((code === "Enter" || code === "Space") && !ev.repeat) {
        state.startExpedition(state.seed);
        hud.sync(true);
      }
      return;
    }

    if (state.screen === "discovery") {
      if ((code === "Digit1" || code === "Numpad1") && !ev.repeat) {
        state.resolveDiscoveryChoice(0);
        hud.sync(true);
      } else if ((code === "Digit2" || code === "Numpad2") && !ev.repeat) {
        state.resolveDiscoveryChoice(1);
        hud.sync(true);
      }
      return;
    }

    if (state.screen === "debrief") {
      if (code === "KeyR" && !ev.repeat) {
        state.startExpedition(state.seed);
        hud.sync(true);
      } else if (code === "Enter" && !ev.repeat) {
        state.pickNextRandomSeed();
        hud.sync(true);
      }
      return;
    }

    // Active gameplay controls (orbit or surface)
    if (code === "KeyW" || code === "ArrowUp") state.controls.up = true;
    if (code === "KeyS" || code === "ArrowDown") state.controls.down = true;
    if (code === "KeyA" || code === "ArrowLeft") state.controls.left = true;
    if (code === "KeyD" || code === "ArrowRight") state.controls.right = true;

    if (code === "Space") {
      if (state.screen === "orbit" && !ev.repeat) {
        state.pulseScan();
      } else if (state.screen === "surface") {
        state.controls.drill = true;
        state.controls.scan = true;
      }
    }

    if (code === "KeyE" && !ev.repeat && state.screen === "orbit") {
      state.interactNearby();
      hud.sync(true);
    }

    if ((code === "KeyL" || code === "Escape") && !ev.repeat && state.screen === "surface") {
      state.launchToOrbit();
      hud.sync(true);
    }

    if (state.screen === "orbit" && !ev.repeat) {
      if (code === "KeyQ" || code === "Minus") state.adjustZoom(-0.14);
      if (code === "KeyZ" || code === "Equal") state.adjustZoom(0.14);
    }
  }

  function onKeyUp(ev) {
    const code = ev.code;
    if (code === "KeyW" || code === "ArrowUp") state.controls.up = false;
    if (code === "KeyS" || code === "ArrowDown") state.controls.down = false;
    if (code === "KeyA" || code === "ArrowLeft") state.controls.left = false;
    if (code === "KeyD" || code === "ArrowRight") state.controls.right = false;
    if (code === "Space") {
      state.controls.drill = false;
      state.controls.scan = false;
    }
  }

  function clearAllControls() {
    state.controls.up = false;
    state.controls.down = false;
    state.controls.left = false;
    state.controls.right = false;
    state.controls.drill = false;
    state.controls.scan = false;
    state.controls.pointerSteer = false;
    state.controls.pointerThrust = false;
    state.controls.pointerDrill = false;
  }

  function updatePointer(ev) {
    const rect = canvas.getBoundingClientRect();
    state.setPointerWorld(ev.clientX - rect.left, ev.clientY - rect.top, rect.width, rect.height);
  }

  canvas.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    state.audio.unlock();
    if (state.screen === "orbit") {
      updatePointer(ev);
      state.controls.pointerSteer = true;
      state.controls.pointerThrust = true;
    } else if (state.screen === "surface" && state.surface) {
      const rect = canvas.getBoundingClientRect();
      const clickX = ev.clientX - rect.left + state.surface.cameraX;
      const rx = state.surface.rover.x;
      if (Math.abs(clickX - rx) < 60) {
        state.controls.pointerDrill = true;
      } else if (clickX < rx) {
        state.controls.left = true;
      } else {
        state.controls.right = true;
      }
    }
  });

  window.addEventListener("pointermove", (ev) => {
    if (state.screen === "orbit" && state.controls.pointerSteer) {
      updatePointer(ev);
    }
  });

  window.addEventListener("pointerup", () => {
    if (state.controls.pointerSteer) {
      state.controls.pointerSteer = false;
      state.controls.pointerThrust = false;
    }
    if (state.screen === "surface") {
      state.controls.pointerDrill = false;
      state.controls.left = false;
      state.controls.right = false;
    }
  });

  canvas.addEventListener(
    "wheel",
    (ev) => {
      if (state.screen !== "orbit") return;
      ev.preventDefault();
      state.adjustZoom(ev.deltaY < 0 ? 0.1 : -0.1);
    },
    { passive: false }
  );

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clearAllControls);
}
