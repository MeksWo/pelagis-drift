/**
 * High-craft Canvas2D orbital renderer for PELAGIS DRIFT.
 * Draws the painted nebula sky, parallax starfield, antique brass astrolabe rings,
 * flaring Sol-Pelagis, shadowed ringed gas giant, procedural textured planets,
 * comet tails, Newtonian drift wake, gravity-slingshot prediction curve,
 * iconic SSV Astrolabe IV silhouette, LIDAR scan waves, minimap, and route atlas.
 */

import { predictTrajectory } from "./physics.js";
import { clamp } from "./rng.js";
import { SYSTEM_CONFIG } from "./worldData.js";

export function renderOrbitScene(ctx, width, height, state, atlas) {
  const { entities, ship, scanner, particles, time, camera } = state;
  const zoom = camera.zoom;

  ctx.save();
  // 1. Deep painted nebula backdrop with gentle parallax
  ctx.fillStyle = "#080c16";
  ctx.fillRect(0, 0, width, height);
  if (atlas?.nebula) {
    const px = clamp(-camera.x * 0.035, -70, 70);
    const py = clamp(-camera.y * 0.035, -50, 50);
    ctx.drawImage(atlas.nebula, px - 80, py - 60, width + 160, height + 120);
  }

  // Warm radial solar ambient wash emanating from the star's screen location
  const starSx = width / 2 + (0 - camera.x) * zoom;
  const starSy = height / 2 + (0 - camera.y) * zoom;
  const wash = ctx.createRadialGradient(starSx, starSy, 10, starSx, starSy, 760 * zoom);
  wash.addColorStop(0, "rgba(248, 176, 76, 0.22)");
  wash.addColorStop(0.38, "rgba(228, 107, 72, 0.08)");
  wash.addColorStop(1, "rgba(8, 12, 22, 0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);

  // 2. Parallax stars with delicate twinkle
  for (let i = 0; i < entities.stars.length; i++) {
    const s = entities.stars[i];
    const sx = ((s.x - camera.x * s.parallax) % (width + 120) + (width + 120)) % (width + 120) - 60;
    const sy = ((s.y - camera.y * s.parallax) % (height + 120) + (height + 120)) % (height + 120) - 60;
    const tw = 0.72 + 0.28 * Math.sin(time * 1.9 + s.twinkle);
    ctx.globalAlpha = s.alpha * tw;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
    ctx.fill();
    if (s.size > 2.15) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(sx - 5.5, sy);
      ctx.lineTo(sx + 5.5, sy);
      ctx.moveTo(sx, sy - 5.5);
      ctx.lineTo(sx, sy + 5.5);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Enter world-space camera transform
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);

  // 3. Antique brass astrolabe sector rings & degree radial spokes
  drawAstrolabeGrid(ctx, entities.bodies);

  // 4. Persistent faint dotted expedition flight trace
  if (ship.routePoints.length > 1) {
    ctx.save();
    ctx.strokeStyle = "rgba(232, 184, 87, 0.24)";
    ctx.lineWidth = 1.6 / zoom;
    ctx.setLineDash([4 / zoom, 8 / zoom]);
    ctx.beginPath();
    ctx.moveTo(ship.routePoints[0].x, ship.routePoints[0].y);
    for (let i = 1; i < ship.routePoints.length; i++) {
      ctx.lineTo(ship.routePoints[i].x, ship.routePoints[i].y);
    }
    ctx.lineTo(ship.x, ship.y);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Fuel-rich comets & luminous tails
  drawComets(ctx, entities.comets);

  // 6. Asteroid belt chunks
  drawAsteroids(ctx, entities.asteroids, time);

  // 7. Flaring star SOL-PELAGIS
  drawStar(ctx, atlas?.star, time);

  // 8. Planets, ringed gas giant, station, derelict, and deep-rim vault
  for (const body of entities.bodies) {
    if (!body.revealed) continue;
    drawBody(ctx, body, atlas, time, scanner, ship, state.upgrades);
  }

  // 9. Expanding harmonic LIDAR scan waves & echo rings
  drawScannerWaves(ctx, scanner, zoom);

  // 10. Predictive Newtonian gravity-slingshot arc
  const traj = predictTrajectory(ship, entities.bodies, 40, 0.14);
  if (traj.length > 1) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    for (let i = 0; i < traj.length; i++) {
      ctx.lineTo(traj[i].x, traj[i].y);
    }
    ctx.strokeStyle = "rgba(63, 210, 199, 0.65)";
    ctx.lineWidth = 2.0 / zoom;
    ctx.setLineDash([6 / zoom, 6 / zoom]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Time-tick markers along predicted curve
    for (let i = 6; i < traj.length; i += 8) {
      const a = 1 - i / traj.length;
      ctx.fillStyle = `rgba(63, 210, 199, ${(a * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(traj[i].x, traj[i].y, 2.8 / zoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 11. Ship curved drift wake
  if (ship.wake.length > 1) {
    ctx.save();
    for (let i = 1; i < ship.wake.length; i++) {
      const p0 = ship.wake[i - 1];
      const p1 = ship.wake[i];
      const frac = 1 - i / ship.wake.length;
      ctx.strokeStyle = p0.thrust
        ? `rgba(255, 204, 108, ${(frac * 0.72).toFixed(2)})`
        : `rgba(242, 234, 215, ${(frac * 0.34).toFixed(2)})`;
      ctx.lineWidth = (p0.thrust ? 4.2 : 2.1) * frac / zoom;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 12. Active orbital lock-on tether beam
  if (scanner.activeTargetId) {
    const tgt = entities.bodies.find((b) => b.id === scanner.activeTargetId);
    if (tgt && tgt.id !== "orrery" && !tgt.resolved) {
      ctx.save();
      ctx.strokeStyle = "rgba(63, 210, 199, 0.72)";
      ctx.lineWidth = 2.1 / zoom;
      ctx.setLineDash([8 / zoom, 5 / zoom]);
      ctx.lineDashOffset = -scanner.lockBeamPhase * 8;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(tgt.x, tgt.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 13. Exhaust & spark particles
  for (const p of particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 14. Pointer steering waypoint reticle (when dragging/holding mouse)
  if (state.controls.pointerSteer && state.controls.pointerWorld) {
    const pw = state.controls.pointerWorld;
    ctx.save();
    ctx.strokeStyle = "rgba(232, 184, 87, 0.55)";
    ctx.lineWidth = 1.4 / zoom;
    ctx.beginPath();
    ctx.arc(pw.x, pw.y, 12 / zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 15. Iconic survey ship SSV ASTROLABE IV
  drawShip(ctx, ship, time);

  // 16. World labels for planets & sites (readable crisp typography)
  for (const body of entities.bodies) {
    if (!body.revealed) continue;
    if (state.screen === "title" && body.id === "orrery") continue;
    drawBodyLabel(ctx, body, zoom, scanner.activeTargetId === body.id);
  }

  ctx.restore(); // exit world camera

  // 17. Off-screen directional brass edge indicators (for live orbit play only)
  if (state.screen === "orbit") {
    drawEdgeIndicators(ctx, width, height, state);
  }

  // 18. Crisp subtle vignette framing
  const vig = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.36,
    width / 2, height / 2, Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(4,7,14,0.48)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

function drawAstrolabeGrid(ctx, bodies) {
  ctx.save();
  // Subtle compass radials every 30 degrees
  ctx.strokeStyle = "rgba(232, 184, 87, 0.055)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 180, Math.sin(a) * 180);
    ctx.lineTo(Math.cos(a) * SYSTEM_CONFIG.worldRadius, Math.sin(a) * SYSTEM_CONFIG.worldRadius);
    ctx.stroke();
  }

  // Three zone boundary rings with archival drafting labels
  for (const ring of SYSTEM_CONFIG.rings) {
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small brass degree ticks on cardinal offsets
    for (let t = 0; t < 36; t++) {
      const a = (t / 36) * Math.PI * 2;
      const len = t % 3 === 0 ? 10 : 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (ring.radius - len), Math.sin(a) * (ring.radius - len));
      ctx.lineTo(Math.cos(a) * (ring.radius + len), Math.sin(a) * (ring.radius + len));
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(242, 234, 215, 0.36)";
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(ring.label, 0, -ring.radius + 18);
  }

  // Individual faint orbital paths for revealed bodies
  for (const b of bodies) {
    if (!b.revealed) continue;
    ctx.strokeStyle = b.id === "aurelia"
      ? "rgba(244, 207, 114, 0.24)"
      : "rgba(242, 234, 215, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, b.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStar(ctx, starSprite, time) {
  const r = SYSTEM_CONFIG.starRadius;
  ctx.save();
  // Animated soft coronal loop arcs
  const pulse = 1 + 0.03 * Math.sin(time * 2.1);
  const corona = ctx.createRadialGradient(0, 0, r * 0.75, 0, 0, r * 2.4 * pulse);
  corona.addColorStop(0, "rgba(255, 224, 148, 0.55)");
  corona.addColorStop(0.35, "rgba(232, 142, 54, 0.22)");
  corona.addColorStop(1, "rgba(228, 107, 72, 0)");
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.4 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Coronal prominence arcs
  ctx.strokeStyle = "rgba(255, 184, 88, 0.42)";
  ctx.lineWidth = 3.2;
  for (let i = 0; i < 3; i++) {
    const a = time * 0.14 + i * 2.09;
    const x1 = Math.cos(a) * (r * 0.96);
    const y1 = Math.sin(a) * (r * 0.96);
    const x2 = Math.cos(a + 0.34) * (r * 0.96);
    const y2 = Math.sin(a + 0.34) * (r * 0.96);
    const cx = Math.cos(a + 0.17) * (r * (1.28 + 0.06 * Math.sin(time * 2.7 + i)));
    const cy = Math.sin(a + 0.17) * (r * (1.28 + 0.06 * Math.sin(time * 2.7 + i)));
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }

  if (starSprite) {
    ctx.rotate(time * 0.025);
    ctx.drawImage(starSprite, -starSprite.width / 2, -starSprite.height / 2);
  }
  ctx.restore();
}

function drawRingArc(ctx, body, isFront) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.ringTilt);
  const startA = isFront ? 0 : Math.PI;
  const endA = isFront ? Math.PI : Math.PI * 2;
  const yScale = 0.33;

  ctx.scale(1, yScale);
  const bands = [
    { r: body.ringInner + 10, w: 15, col: "rgba(176, 152, 118, 0.48)" },
    { r: body.ringInner + 28, w: 18, col: "rgba(235, 211, 168, 0.72)" },
    { r: body.ringInner + 48, w: 7, col: "rgba(130, 168, 192, 0.45)" },
    { r: body.ringOuter - 4, w: 10, col: "rgba(222, 198, 156, 0.56)" }
  ];
  for (const band of bands) {
    ctx.strokeStyle = band.col;
    ctx.lineWidth = band.w;
    ctx.beginPath();
    ctx.arc(0, 0, band.r, startA, endA);
    ctx.stroke();
  }

  // Cast crisp subtle night-side shadow band on the rear arc away from Sol-Pelagis
  if (!isFront) {
    ctx.strokeStyle = "rgba(8, 12, 22, 0.62)";
    ctx.lineWidth = body.ringOuter - body.ringInner + 8;
    ctx.beginPath();
    ctx.arc(0, 0, (body.ringInner + body.ringOuter) / 2, Math.PI * 1.16, Math.PI * 1.54);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBody(ctx, body, atlas, time, scanner, ship, upgrades) {
  const sunAngle = Math.atan2(-body.y, -body.x); // Points from planet toward star (0,0)
  const isTarget = scanner.activeTargetId === body.id;

  // Faint gravity well ring cue for massive planets
  if (body.gravity > 0) {
    ctx.save();
    ctx.strokeStyle = isTarget ? "rgba(63, 210, 199, 0.34)" : "rgba(242, 234, 215, 0.08)";
    ctx.lineWidth = isTarget ? 1.8 : 1;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.scanRadius + (upgrades.has("deepPulse") ? 45 : 0), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (body.hasRings) {
    drawRingArc(ctx, body, false);
  }

  // Ping glow highlight halo
  if (body.pingGlow > 0.02) {
    ctx.save();
    ctx.strokeStyle = body.id === "aurelia" ? "#f4cf72" : "#3fd2c7";
    ctx.globalAlpha = clamp(body.pingGlow * 0.6, 0, 0.85);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const sprite = atlas?.planets?.get(body.id);
  if (sprite) {
    ctx.save();
    ctx.translate(body.x, body.y);
    // Sprite's lit hemisphere points at -X (angle PI); rotate so -X faces sunAngle
    ctx.rotate(sunAngle - Math.PI);
    ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
    ctx.restore();
  } else if (body.kind === "station") {
    drawOrreryStation(ctx, body, time);
  } else if (body.kind === "derelict") {
    drawDerelictProbe(ctx, body, time);
  } else if (body.kind === "vault") {
    drawAureliaVault(ctx, body, time);
  }

  if (body.hasRings) {
    drawRingArc(ctx, body, true);
  }

  // Animated cryo geyser plumes on Glacies-9
  if (body.hasGeysers) {
    ctx.save();
    ctx.translate(body.x, body.y);
    for (let g = 0; g < 2; g++) {
      const ga = -1.1 + g * 2.5 + Math.sin(time * 0.25) * 0.08;
      const len = 26 + 10 * Math.sin(time * 3.1 + g * 1.9);
      const gx = Math.cos(ga) * (body.radius - 1);
      const gy = Math.sin(ga) * (body.radius - 1);
      const tx = Math.cos(ga) * (body.radius + len);
      const ty = Math.sin(ga) * (body.radius + len);
      const grad = ctx.createLinearGradient(gx, gy, tx, ty);
      grad.addColorStop(0, "rgba(174, 248, 246, 0.82)");
      grad.addColorStop(1, "rgba(63, 210, 199, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Small orbiting shepherd moon on Verdant-K
  if (body.hasMoon) {
    const ma = time * 0.42;
    const mx = body.x + Math.cos(ma) * (body.radius + 34);
    const my = body.y + Math.sin(ma) * (body.radius + 34);
    ctx.fillStyle = "#cfc3ad";
    ctx.beginPath();
    ctx.arc(mx, my, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(8,12,22,0.5)";
    ctx.beginPath();
    ctx.arc(mx + 2.4, my + 1.5, 7.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbital scan progress arc directly around the planet
  if (body.id !== "orrery" && (body.scanProgress > 0.01 && !body.resolved)) {
    ctx.save();
    const ar = body.radius + 16;
    ctx.strokeStyle = "rgba(242, 234, 215, 0.22)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(body.x, body.y, ar, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#3fd2c7";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(body.x, body.y, ar, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * body.scanProgress);
    ctx.stroke();
    ctx.restore();
  }

  // Checkmark brass halo when discovered
  if (body.resolved && body.id !== "orrery") {
    ctx.save();
    ctx.strokeStyle = "rgba(109, 199, 158, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius + 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Docking ring pulse when close to Orrery Relay
  if (body.id === "orrery" && Math.hypot(ship.x - body.x, ship.y - body.y) < body.scanRadius + 20) {
    ctx.save();
    ctx.strokeStyle = "#e8b857";
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius + 20 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawOrreryStation(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 52);
  glow.addColorStop(0, "rgba(232, 184, 87, 0.36)");
  glow.addColorStop(1, "rgba(232, 184, 87, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(time * 0.22);
  ctx.strokeStyle = "#e8b857";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#f2ead7";
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -24, Math.sin(a) * -24);
    ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
    ctx.stroke();
    ctx.fillStyle = "#3fd2c7";
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 24, Math.sin(a) * 24, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#182032";
  ctx.strokeStyle = "#f2ead7";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffdf8c";
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDerelictProbe(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(time * 0.16 + 0.5);

  // Broken golden solar sails
  ctx.fillStyle = "#8a6d33";
  ctx.strokeStyle = "#f2dfab";
  ctx.lineWidth = 1.5;
  ctx.fillRect(-30, -6, 18, 12);
  ctx.strokeRect(-30, -6, 18, 12);
  ctx.fillRect(12, -5, 14, 9);
  ctx.strokeRect(12, -5, 14, 9);

  // Dish antenna & hull cylinder
  ctx.fillStyle = "#5c6473";
  ctx.fillRect(-11, -11, 22, 22);
  ctx.strokeStyle = "#d9d0be";
  ctx.strokeRect(-11, -11, 22, 22);

  ctx.beginPath();
  ctx.arc(0, -14, 12, Math.PI * 0.1, Math.PI * 0.9);
  ctx.strokeStyle = "#e8b857";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Blinking distress beacon
  if (Math.sin(time * 5.2) > -0.2) {
    ctx.fillStyle = "#e46b48";
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAureliaVault(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 88);
  aura.addColorStop(0, "rgba(244, 207, 114, 0.58)");
  aura.addColorStop(0.45, "rgba(138, 92, 184, 0.28)");
  aura.addColorStop(1, "rgba(8, 12, 22, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.fill();

  // Three counter-rotating brass astrolabe rings
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate(time * (0.35 - i * 0.28) + i * 1.1);
    ctx.strokeStyle = i === 0 ? "#f4cf72" : i === 1 ? "#d4a448" : "#b994e8";
    ctx.lineWidth = 3.2 - i * 0.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 42 - i * 7, 19 + i * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Obsidian diamond core
  ctx.fillStyle = "#1b1429";
  ctx.strokeStyle = "#f4cf72";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(15, 0);
  ctx.lineTo(0, 19);
  ctx.lineTo(-15, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fff1be";
  ctx.beginPath();
  ctx.arc(0, 0, 5.5 + Math.sin(time * 3.5) * 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawComets(ctx, comets) {
  for (const cm of comets) {
    if (cm.trail.length > 1) {
      for (let i = 1; i < cm.trail.length; i++) {
        const frac = 1 - i / cm.trail.length;
        ctx.strokeStyle = cm.cooldown > 0
          ? `rgba(170, 200, 215, ${(frac * 0.25).toFixed(2)})`
          : `rgba(94, 242, 230, ${(frac * 0.62).toFixed(2)})`;
        ctx.lineWidth = 10 * frac;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cm.trail[i - 1].x, cm.trail[i - 1].y);
        ctx.lineTo(cm.trail[i].x, cm.trail[i].y);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#e8ffff";
    ctx.beginPath();
    ctx.arc(cm.x, cm.y, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAsteroids(ctx, asteroids, time) {
  for (const ast of asteroids) {
    ctx.save();
    ctx.translate(ast.x, ast.y);
    ctx.rotate(ast.rot);
    ctx.fillStyle = ast.rich ? "#3d5663" : "#444348";
    ctx.strokeStyle = ast.rich ? "#5ef2e6" : "#78736c";
    ctx.lineWidth = ast.rich ? 1.5 : 1;
    ctx.beginPath();
    for (let i = 0; i < ast.verts.length; i++) {
      const v = ast.verts[i];
      if (i === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (ast.rich && Math.sin(time * 3 + ast.id) > 0) {
      ctx.fillStyle = "#7cf9ef";
      ctx.beginPath();
      ctx.arc(2, -1, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawScannerWaves(ctx, scanner, zoom) {
  for (const p of scanner.pulses) {
    ctx.save();
    ctx.strokeStyle = `rgba(63, 210, 199, ${(p.alpha * 0.85).toFixed(2)})`;
    ctx.lineWidth = 3.2 / zoom;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner harmonic echo ring
    if (p.radius > 28) {
      ctx.strokeStyle = `rgba(232, 184, 87, ${(p.alpha * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.6 / zoom;
      ctx.setLineDash([10 / zoom, 10 / zoom]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius - 18, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const e of scanner.echoes) {
    ctx.save();
    ctx.globalAlpha = e.alpha;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2.6 / zoom;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.stroke();

    if (e.alpha > 0.25 && e.label) {
      ctx.font = `800 ${Math.round(11 / zoom)}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = e.color;
      ctx.textAlign = "center";
      ctx.fillText(e.label, e.x, e.y - e.radius - 6 / zoom);
    }
    ctx.restore();
  }
}

/**
 * Draws the unmistakable SSV ASTROLABE IV survey ship silhouette:
 * sunlit ivory-ceramic prow, swept brass solar/sensor wings, cupola dome,
 * twin rear ion bell nozzles, incandescent thrust cone, and RCS turn puffs.
 */
function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Subtle scoop aura when harvesting hydrogen
  if (ship.scoopFlash > 0.02) {
    ctx.strokeStyle = `rgba(94, 242, 230, ${(ship.scoopFlash * 0.8).toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Main thruster plume (layered coral -> amber -> hot ivory core)
  if (ship.thrusting) {
    const flick = 1 + Math.sin(time * 55) * 0.14;
    const len = 36 * flick;
    const g = ctx.createLinearGradient(-15, 0, -15 - len, 0);
    g.addColorStop(0, "rgba(255, 250, 224, 0.98)");
    g.addColorStop(0.4, "rgba(248, 184, 72, 0.88)");
    g.addColorStop(1, "rgba(228, 107, 72, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-15, -6.5);
    ctx.lineTo(-15 - len, 0);
    ctx.lineTo(-15, 6.5);
    ctx.closePath();
    ctx.fill();

    // Inner white-hot core
    ctx.fillStyle = "#fffdf5";
    ctx.beginPath();
    ctx.moveTo(-15, -3.2);
    ctx.lineTo(-15 - len * 0.45, 0);
    ctx.lineTo(-15, 3.2);
    ctx.closePath();
    ctx.fill();
  }

  // Retro brake jets near prow
  if (ship.braking) {
    ctx.fillStyle = "rgba(94, 242, 230, 0.8)";
    ctx.beginPath();
    ctx.moveTo(10, -6);
    ctx.lineTo(22, -11);
    ctx.lineTo(13, -3);
    ctx.moveTo(10, 6);
    ctx.lineTo(22, 11);
    ctx.lineTo(13, 3);
    ctx.fill();
  }

  // RCS micro-puffs when rotating
  if (ship.turnDir !== 0) {
    ctx.fillStyle = "rgba(242, 234, 215, 0.78)";
    const s = ship.turnDir;
    ctx.beginPath();
    ctx.moveTo(11, -s * 5);
    ctx.lineTo(9, -s * 16);
    ctx.lineTo(6, -s * 5);
    ctx.fill();
  }

  // Swept antique-brass solar/sensor wings
  ctx.fillStyle = "#b5852e";
  ctx.strokeStyle = "#f2dfab";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(3, -6);
  ctx.lineTo(-8, -22);
  ctx.lineTo(-14, -20);
  ctx.lineTo(-10, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(3, 6);
  ctx.lineTo(-8, 22);
  ctx.lineTo(-14, 20);
  ctx.lineTo(-10, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Twin rear dark-steel ion nozzles
  ctx.fillStyle = "#31394a";
  ctx.fillRect(-16, -6.5, 5, 4.5);
  ctx.fillRect(-16, 2, 5, 4.5);

  // Asymmetric ceramic-ivory survey hull body
  ctx.fillStyle = ship.hitFlash > 0.1 ? "#ff8c75" : "#f2ead7";
  ctx.strokeStyle = "#1b202c";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(21, 0);
  ctx.lineTo(8, -8);
  ctx.lineTo(-12, -7.5);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-12, 7.5);
  ctx.lineTo(8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Vermilion expedition stripe
  ctx.fillStyle = "#d95436";
  ctx.fillRect(-7, -6.6, 5, 13.2);

  // Port forward sensor dish prong (gives iconic asymmetric silhouette)
  ctx.strokeStyle = "#e8b857";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, -7);
  ctx.lineTo(18, -11);
  ctx.stroke();
  ctx.fillStyle = "#3fd2c7";
  ctx.beginPath();
  ctx.arc(18.5, -11.2, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Illuminated teal observatory cockpit dome
  ctx.fillStyle = "#3fd2c7";
  ctx.strokeStyle = "#12242d";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(6, 0, 5.2, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#e8ffff";
  ctx.beginPath();
  ctx.arc(7.5, -1.1, 1.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBodyLabel(ctx, body, zoom, isTarget) {
  ctx.save();
  const inv = 1 / zoom;
  const ly = body.y + body.radius + (body.hasRings ? 36 : 22) * inv;
  ctx.translate(body.x, ly);
  ctx.scale(inv, inv);

  const name = body.name.toUpperCase();
  let sub = "";
  let badgeColor = "#e8b857";
  if (body.id === "orrery") {
    sub = isTarget ? "PRESS E TO DOCK" : "HOME DOCK";
    badgeColor = "#e8b857";
  } else if (body.resolved) {
    const surfTotal = body.surfaceSites?.length ?? 0;
    const surfDone = body.surfaceCollected?.filter(Boolean).length ?? 0;
    if (body.landable && surfDone < surfTotal) {
      sub = isTarget ? `ROVER [E] · ${surfDone}/${surfTotal}` : `LOGGED · LAND ${surfDone}/${surfTotal}`;
      badgeColor = "#3fd2c7";
    } else {
      sub = "SURVEYED";
      badgeColor = "#6dc79e";
    }
  } else if (body.scanProgress > 0.01) {
    const pct = Math.round(body.scanProgress * 100);
    sub = `SCAN ${pct}%` + (body.landable && isTarget ? " · ROVER [E]" : "");
    badgeColor = "#3fd2c7";
  } else {
    sub = body.landable ? `${body.code} · +${body.value} · LANDABLE` : `${body.code} · +${body.value}`;
    badgeColor = body.id === "aurelia" ? "#f4cf72" : "#c6bfb0";
  }

  ctx.font = '700 13px "Georgia", serif';
  const w1 = ctx.measureText(name).width;
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  const w2 = ctx.measureText(sub).width;
  const boxW = Math.max(w1, w2) + 20;
  const boxH = 34;

  ctx.fillStyle = isTarget ? "rgba(12, 24, 34, 0.9)" : "rgba(10, 15, 26, 0.78)";
  ctx.strokeStyle = isTarget ? badgeColor : "rgba(232, 184, 87, 0.35)";
  ctx.lineWidth = isTarget ? 1.8 : 1;
  roundRect(ctx, -boxW / 2, -2, boxW, boxH, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#f2ead7";
  ctx.font = '700 12.5px "Georgia", serif';
  ctx.textAlign = "center";
  ctx.fillText(name, 0, 13);

  ctx.fillStyle = badgeColor;
  ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(sub, 0, 26);

  ctx.restore();
}

function drawEdgeIndicators(ctx, width, height, state) {
  const { entities, camera, ship } = state;
  const zoom = camera.zoom;
  const padL = 46;
  const padR = 292; // Clear of right Field Log rail
  const padT = 82;
  const padB = 58;

  for (const b of entities.bodies) {
    if (!b.revealed) continue;
    const sx = width / 2 + (b.x - camera.x) * zoom;
    const sy = height / 2 + (b.y - camera.y) * zoom;
    if (sx > padL && sx < width - padR && sy > padT && sy < height - padB) continue;

    const cx = (padL + (width - padR)) / 2;
    const cy = (padT + (height - padB)) / 2;
    const angle = Math.atan2(sy - cy, sx - cx);
    const rx = (width - padR - padL) / 2 - 14;
    const ry = (height - padB - padT) / 2 - 14;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const scale = Math.min(Math.abs(rx / (cos || 1e-6)), Math.abs(ry / (sin || 1e-6)));
    const ix = cx + cos * scale;
    const iy = cy + sin * scale;
    const dist = Math.round(Math.hypot(b.x - ship.x, b.y - ship.y) / 10);

    const color = b.id === "orrery"
      ? "#e8b857"
      : b.id === "aurelia"
        ? "#f4cf72"
        : b.resolved
          ? "#6dc79e"
          : "#3fd2c7";

    ctx.save();
    ctx.translate(ix, iy);
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = "#f2ead7";
    ctx.textAlign = cos > 0.3 ? "right" : cos < -0.3 ? "left" : "center";
    const ox = cos > 0.3 ? -12 : cos < -0.3 ? 12 : 0;
    const oy = sin > 0.4 ? -10 : sin < -0.4 ? 17 : 3;
    ctx.fillText(`${b.name} ${dist}u`, ox, oy);
    ctx.restore();
  }
}

/**
 * Renders the circular brass-ringed System Minimap (live HUD bottom-left)
 * and reuses the same chart style for the Expedition Debrief route atlas.
 */
export function renderStarChart(ctx, size, state, showLabels = false) {
  const cx = size / 2;
  const cy = size / 2;
  const rMax = size * 0.44;
  const scale = rMax / SYSTEM_CONFIG.worldRadius;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "rgba(8, 13, 24, 0.94)";
  ctx.beginPath();
  ctx.arc(cx, cy, rMax + 8, 0, Math.PI * 2);
  ctx.fill();

  // Concentric brass zone rings
  for (const ring of SYSTEM_CONFIG.rings) {
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crosshair
  ctx.strokeStyle = "rgba(232, 184, 87, 0.14)";
  ctx.beginPath();
  ctx.moveTo(cx - rMax, cy);
  ctx.lineTo(cx + rMax, cy);
  ctx.moveTo(cx, cy - rMax);
  ctx.lineTo(cx, cy + rMax);
  ctx.stroke();

  // Recorded ship flight trail
  const pts = state.ship.routePoints;
  if (pts.length > 1) {
    ctx.save();
    ctx.strokeStyle = "#e8b857";
    ctx.lineWidth = showLabels ? 2.2 : 1.5;
    ctx.setLineDash(showLabels ? [4, 3] : [2, 2]);
    ctx.beginPath();
    ctx.moveTo(cx + pts[0].x * scale, cy + pts[0].y * scale);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(cx + pts[i].x * scale, cy + pts[i].y * scale);
    }
    ctx.lineTo(cx + state.ship.x * scale, cy + state.ship.y * scale);
    ctx.stroke();
    ctx.restore();
  }

  // Star dot
  ctx.fillStyle = "#ffcf6e";
  ctx.beginPath();
  ctx.arc(cx, cy, showLabels ? 8 : 5, 0, Math.PI * 2);
  ctx.fill();

  // Sites
  for (const b of state.entities.bodies) {
    if (!b.revealed) continue;
    const bx = cx + b.x * scale;
    const by = cy + b.y * scale;
    const dotR = b.id === "vespera" ? 5 : 3.8;
    ctx.fillStyle = b.id === "orrery"
      ? "#e8b857"
      : b.resolved
        ? "#6dc79e"
        : b.id === "aurelia"
          ? "#f4cf72"
          : "#3fd2c7";
    ctx.beginPath();
    ctx.arc(bx, by, showLabels ? dotR + 1.2 : dotR, 0, Math.PI * 2);
    ctx.fill();
    if (showLabels) {
      ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(8, 13, 24, 0.96)";
      ctx.lineWidth = 3.5;
      let ox = 0;
      let oy = -9;
      if (b.id === "cinder") {
        ox = 16;
        oy = -10;
      } else if (b.id === "vespera") {
        ox = 22;
        oy = 14;
      } else if (b.id === "glacies") {
        oy = 16;
      }
      ctx.strokeText(b.name, bx + ox, by + oy);
      ctx.fillStyle = b.resolved || b.id === "orrery" ? "#f2ead7" : "#a9c0d0";
      ctx.fillText(b.name, bx + ox, by + oy);
    }
  }

  // Ship triangle
  const sx = cx + state.ship.x * scale;
  const sy = cy + state.ship.y * scale;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(state.ship.angle);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -3.5);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
