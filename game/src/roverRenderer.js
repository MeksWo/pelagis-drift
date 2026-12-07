/**
 * Side-view 2D planetary surface excursion renderer for MOTH-6 rover scenes.
 * Features custom biome atmospheres, a massive rising ringed sister planet
 * and Sol-Pelagis on the horizon, 3-layer parallax mountains, geological strata,
 * parked lander craft, glowing vents/monoliths/crystals, and articulated rover.
 */

import { clamp, fbm2D, hash2D } from "./rng.js";
import { SURFACE_WIDTH } from "./rover.js";

export function renderSurfaceScene(ctx, width, height, session) {
  const { body, cameraX, rover, sites, time, seed } = session;
  const p = body.palette;
  const scaleY = height / 800;

  ctx.save();
  // 1. Rich layered atmospheric sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.78);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(0.55, p.skyMid);
  sky.addColorStop(1, p.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // High-altitude stars fading toward the horizon
  for (let i = 0; i < 110; i++) {
    const sx = hash2D(i, 1, seed) * width;
    const sy = hash2D(i, 2, seed) * height * 0.48;
    const fade = 1 - sy / (height * 0.5);
    const sz = 0.8 + hash2D(i, 3, seed) * 1.5;
    ctx.fillStyle = `rgba(255, 250, 236, ${(fade * 0.82).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sz, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Massive rising ringed Vespera gas giant hanging on the horizon
  const gx = width * 0.62 - cameraX * 0.06;
  const gy = height * 0.34;
  const gr = Math.min(width, height) * 0.21;
  drawHorizonRingedPlanet(ctx, gx, gy, gr, p.skyMid);

  // Sol-Pelagis low warm sun orb with diagonal atmospheric shafts
  const sunX = width * 0.24 - cameraX * 0.03;
  const sunY = height * 0.27;
  const sunHalo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 240);
  sunHalo.addColorStop(0, "rgba(255, 244, 206, 0.95)");
  sunHalo.addColorStop(0.22, "rgba(248, 184, 86, 0.45)");
  sunHalo.addColorStop(1, "rgba(248, 184, 86, 0)");
  ctx.fillStyle = sunHalo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 240, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff7df";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();

  // Subtle diagonal light shafts
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const bx = width * (0.14 + i * 0.22) - (cameraX * 0.08) % 160;
    const shaft = ctx.createLinearGradient(bx, 0, bx + 180, height * 0.72);
    shaft.addColorStop(0, "rgba(255, 236, 188, 0.07)");
    shaft.addColorStop(1, "rgba(255, 236, 188, 0)");
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx + 75, 0);
    ctx.lineTo(bx + 290, height * 0.75);
    ctx.lineTo(bx + 170, height * 0.75);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 3. Two parallax distant mountain silhouettes
  drawMountainLayer(ctx, width, height, cameraX * 0.16, 360 * scaleY, 95 * scaleY, seed + 21, p.skyMid, 0.72);
  drawMountainLayer(ctx, width, height, cameraX * 0.36, 425 * scaleY, 82 * scaleY, seed + 67, p.groundMid, 0.62);

  // Soft horizon mist band
  const mist = ctx.createLinearGradient(0, height * 0.44, 0, height * 0.66);
  mist.addColorStop(0, "rgba(255,255,255,0)");
  mist.addColorStop(1, p.skyLow + "55");
  ctx.fillStyle = mist;
  ctx.fillRect(0, height * 0.44, width, height * 0.24);

  // Enter horizontal surface camera space
  ctx.save();
  ctx.scale(1, scaleY);
  ctx.translate(-cameraX, 0);

  // 4. Floating ambient atmospheric dust/frost motes
  for (const d of session.dust) {
    ctx.fillStyle = `rgba(245, 240, 224, ${d.alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Terraced foreground planetary crust with geological strata
  const startX = Math.max(0, Math.floor(cameraX / 16) * 16 - 16);
  const endX = Math.min(SURFACE_WIDTH, startX + width + 64);

  const crustGrad = ctx.createLinearGradient(0, 420, 0, 800);
  crustGrad.addColorStop(0, p.groundTop);
  crustGrad.addColorStop(0.28, p.groundMid);
  crustGrad.addColorStop(1, p.groundDeep);

  ctx.fillStyle = crustGrad;
  ctx.beginPath();
  ctx.moveTo(startX, 820);
  for (let wx = startX; wx <= endX; wx += 12) {
    ctx.lineTo(wx, session.heightAt(wx));
  }
  ctx.lineTo(endX, 820);
  ctx.closePath();
  ctx.fill();

  // Sub-surface horizontal strata ribbons for authentic geological depth
  for (let band = 1; band <= 4; band++) {
    ctx.strokeStyle = band % 2 === 0 ? "rgba(8, 12, 22, 0.22)" : "rgba(255, 250, 236, 0.08)";
    ctx.lineWidth = 4 + band * 2;
    ctx.beginPath();
    for (let wx = startX; wx <= endX; wx += 18) {
      const sy = session.heightAt(wx) + band * 38 + Math.sin(wx * 0.015 + band) * 6;
      if (wx === startX) ctx.moveTo(wx, sy);
      else ctx.lineTo(wx, sy);
    }
    ctx.stroke();
  }

  // Sunlit bright specular rim edge along the terrain crest
  ctx.strokeStyle = "rgba(255, 248, 226, 0.65)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let wx = startX; wx <= endX; wx += 10) {
    const sy = session.heightAt(wx);
    if (wx === startX) ctx.moveTo(wx, sy);
    else ctx.lineTo(wx, sy);
  }
  ctx.stroke();

  // Scattered small foreground rocks for motion sense
  for (let i = 0; i < 36; i++) {
    const rx = 50 + hash2D(i, 9, seed) * (SURFACE_WIDTH - 100);
    if (rx < startX - 30 || rx > endX + 30) continue;
    const ry = session.heightAt(rx) + 2;
    const rw = 6 + hash2D(i, 10, seed) * 14;
    const rh = 3 + hash2D(i, 11, seed) * 6;
    ctx.fillStyle = p.groundDeep;
    ctx.beginPath();
    ctx.ellipse(rx, ry, rw, rh, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // 6. Parked orbital descent lander at landing pad
  drawLander(ctx, session.landerX, session.landerY, time);

  // 7. Interactive surface anomaly sites (vents, monoliths, crystal clusters)
  for (const site of sites) {
    drawSurfaceSite(ctx, site, p, time, Math.abs(rover.x - site.x) < 125, cameraX, width);
  }

  // 8. Articulated 6-wheeled MOTH-6 survey rover
  drawRover(ctx, rover, time);

  // 9. Active golden-cyan core survey laser beam when drilling
  if (rover.drilling && rover.drillTargetIdx >= 0) {
    const tgt = sites[rover.drillTargetIdx];
    if (tgt) {
      const originX = rover.x + rover.facing * 20;
      const originY = rover.y - 38;
      const destX = tgt.x;
      const destY = tgt.y - 34;

      ctx.save();
      ctx.strokeStyle = "rgba(244, 207, 114, 0.35)";
      ctx.lineWidth = 14 + Math.sin(time * 40) * 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(destX, destY);
      ctx.stroke();

      ctx.strokeStyle = "#f4cf72";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(destX, destY);
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(destX, destY);
      ctx.stroke();

      // Harmonic impact ripple rings on the monolith
      const rPulse = 12 + ((time * 48) % 34);
      ctx.strokeStyle = `rgba(94, 242, 230, ${(1 - rPulse / 46).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(destX, destY, rPulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#fff7df";
      ctx.beginPath();
      ctx.arc(destX, destY, 8 + Math.sin(time * 45) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 10. Active dust, jump-jet & laser spark particles
  for (const pt of session.particles) {
    ctx.globalAlpha = clamp(pt.life * 2.4, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore(); // exit surface camera
  ctx.restore();
}

function drawHorizonRingedPlanet(ctx, cx, cy, r, skyTint) {
  ctx.save();
  ctx.translate(cx, cy);

  // Back tilted double ring
  ctx.save();
  ctx.rotate(-0.28);
  ctx.scale(1, 0.25);
  ctx.strokeStyle = "rgba(232, 206, 162, 0.36)";
  ctx.lineWidth = r * 0.22;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.62, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(154, 198, 212, 0.26)";
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Planet disk clipped with horizontal cloud bands & crescent shadow
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  const bodyGrad = ctx.createLinearGradient(-r, -r * 0.6, r, r * 0.7);
  bodyGrad.addColorStop(0, "#ecd4a8");
  bodyGrad.addColorStop(0.42, "#bf8d57");
  bodyGrad.addColorStop(0.74, "#36506b");
  bodyGrad.addColorStop(1, skyTint);
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  // Cloud stripes
  ctx.fillStyle = "rgba(255, 240, 210, 0.18)";
  ctx.fillRect(-r, -r * 0.45, r * 2, r * 0.16);
  ctx.fillRect(-r, r * 0.05, r * 2, r * 0.14);
  ctx.fillStyle = "rgba(38, 60, 84, 0.26)";
  ctx.fillRect(-r, -r * 0.16, r * 2, r * 0.15);

  // Atmospheric night-side crescent shadow (blends smoothly into the sky!)
  const sh = ctx.createRadialGradient(-r * 0.48, -r * 0.28, r * 0.2, r * 0.15, r * 0.12, r * 1.25);
  sh.addColorStop(0, "rgba(0,0,0,0)");
  sh.addColorStop(0.62, "rgba(6, 19, 31, 0.15)");
  sh.addColorStop(1, "rgba(6, 19, 31, 0.86)");
  ctx.fillStyle = sh;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();

  // Front tilted ring arc
  ctx.save();
  ctx.rotate(-0.28);
  ctx.scale(1, 0.25);
  ctx.strokeStyle = "rgba(238, 214, 174, 0.48)";
  ctx.lineWidth = r * 0.22;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.62, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = "rgba(154, 198, 212, 0.3)";
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawMountainLayer(ctx, width, height, offset, baseY, amp, seed, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width + 24; x += 18) {
    const wx = (x + offset) / 180;
    const h = fbm2D(wx, 0.7, seed, 4) * amp + Math.sin(wx * 2.1) * amp * 0.18;
    ctx.lineTo(x, baseY - h);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLander(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  // Landing struts
  ctx.strokeStyle = "#b5852e";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-16, -24);
  ctx.lineTo(-34, 0);
  ctx.moveTo(16, -24);
  ctx.lineTo(34, 0);
  ctx.moveTo(-40, 0);
  ctx.lineTo(-27, 0);
  ctx.moveTo(27, 0);
  ctx.lineTo(40, 0);
  ctx.stroke();

  // Descent cabin
  ctx.fillStyle = "#e8e0cc";
  ctx.strokeStyle = "#1c2230";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-22, -22);
  ctx.lineTo(-14, -64);
  ctx.lineTo(14, -64);
  ctx.lineTo(22, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#d95436";
  ctx.fillRect(-18, -36, 36, 7);

  ctx.fillStyle = "#3fd2c7";
  ctx.beginPath();
  ctx.arc(0, -49, 7, 0, Math.PI * 2);
  ctx.fill();

  // Mast beacon
  ctx.strokeStyle = "#e8b857";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.lineTo(0, -82);
  ctx.stroke();
  if (Math.sin(time * 4) > 0) {
    ctx.fillStyle = "#ffcf6e";
    ctx.beginPath();
    ctx.arc(0, -84, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = "rgba(242, 234, 215, 0.85)";
  ctx.textAlign = "center";
  ctx.fillText("LANDER · [L] ORBIT", 0, -96);
  ctx.restore();
}

function drawSurfaceSite(ctx, site, palette, time, inRange, cameraX, viewWidth) {
  ctx.save();
  ctx.translate(site.x, site.y);

  const glowCol = site.collected ? "#6dc79e" : palette.crystal;
  if (!site.collected) {
    const aura = ctx.createRadialGradient(0, -32, 4, 0, -32, 68);
    aura.addColorStop(0, palette.hazard + "55");
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -32, 68, 0, Math.PI * 2);
    ctx.fill();
  }

  if (site.kind === "monolith") {
    // Tall carved alien-brass obelisk with glowing glyph ring
    ctx.fillStyle = "#222938";
    ctx.strokeStyle = site.collected ? "#6dc79e" : "#e8b857";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-19, 2);
    ctx.lineTo(-12, -74);
    ctx.lineTo(0, -88);
    ctx.lineTo(12, -74);
    ctx.lineTo(19, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = glowCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -44, 8, 0, Math.PI * 2);
    ctx.moveTo(0, -64);
    ctx.lineTo(0, -18);
    ctx.stroke();

    if (!site.collected) {
      const floatY = -102 + Math.sin(time * 2.8) * 5;
      ctx.fillStyle = "#5ef2e6";
      ctx.beginPath();
      ctx.moveTo(0, floatY - 7);
      ctx.lineTo(6, floatY);
      ctx.lineTo(0, floatY + 7);
      ctx.lineTo(-6, floatY);
      ctx.closePath();
      ctx.fill();
    }
  } else if (site.kind === "vent") {
    // Rising geyser / thermal plume
    if (!site.collected) {
      for (let i = 0; i < 4; i++) {
        const phase = (time * 0.9 + i * 0.25) % 1;
        const py = -14 - phase * 110;
        const pr = 6 + phase * 18;
        ctx.fillStyle = palette.hazard;
        ctx.globalAlpha = (1 - phase) * 0.32;
        ctx.beginPath();
        ctx.arc(Math.sin(time * 2 + i) * 6, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = palette.groundDeep;
    ctx.strokeStyle = glowCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24, 2);
    ctx.lineTo(-11, -24);
    ctx.lineTo(11, -24);
    ctx.lineTo(24, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Faceted crystal cluster
    const shards = [
      { ox: -14, h: 42, tilt: -0.28 },
      { ox: 0, h: 62, tilt: 0.04 },
      { ox: 14, h: 38, tilt: 0.32 }
    ];
    for (const sh of shards) {
      ctx.save();
      ctx.translate(sh.ox, 0);
      ctx.rotate(sh.tilt);
      ctx.fillStyle = site.collected ? "#2f5f52" : palette.hazard;
      ctx.strokeStyle = "#f2ead7";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7, 2);
      ctx.lineTo(-5, -sh.h * 0.72);
      ctx.lineTo(0, -sh.h);
      ctx.lineTo(5, -sh.h * 0.72);
      ctx.lineTo(7, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Overhead label + drill progress bar
  const labelY = site.kind === "monolith" ? -120 : -86;
  ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
  const tag = site.collected
    ? `${site.title.toUpperCase()} · COLLECTED`
    : inRange
      ? `${site.title.toUpperCase()} · HOLD SPACE TO DRILL`
      : `${site.title.toUpperCase()} (+${site.data})`;
  const tw = ctx.measureText(tag).width + 18;
  const minLx = cameraX + 14 + tw / 2 - site.x;
  const maxLx = cameraX + viewWidth - 14 - tw / 2 - site.x;
  const lx = minLx <= maxLx ? clamp(0, minLx, maxLx) : 0;
  ctx.fillStyle = "rgba(8, 14, 24, 0.85)";
  ctx.strokeStyle = site.collected ? "#6dc79e" : inRange ? "#f4cf72" : "rgba(242,234,215,0.38)";
  ctx.lineWidth = inRange ? 2 : 1;
  ctx.fillRect(lx - tw / 2, labelY - 14, tw, 22);
  ctx.strokeRect(lx - tw / 2, labelY - 14, tw, 22);
  ctx.fillStyle = site.collected ? "#6dc79e" : inRange ? "#fff0be" : "#f2ead7";
  ctx.textAlign = "center";
  ctx.fillText(tag, lx, labelY + 1);

  if (site.drillProgress > 0 && !site.collected) {
    const bw = 72;
    ctx.fillStyle = "rgba(8, 14, 24, 0.9)";
    ctx.fillRect(lx - bw / 2, labelY + 12, bw, 7);
    ctx.fillStyle = "#f4cf72";
    ctx.fillRect(lx - bw / 2 + 1, labelY + 13, (bw - 2) * site.drillProgress, 5);
  }
  ctx.restore();
}

function drawRover(ctx, rover, time) {
  ctx.save();
  ctx.translate(rover.x, rover.y);
  ctx.rotate(rover.pitch);
  ctx.scale(rover.facing, 1);

  // Warm headlight cone across the ground ahead
  const beam = ctx.createLinearGradient(22, -22, 165, 6);
  beam.addColorStop(0, "rgba(255, 232, 166, 0.34)");
  beam.addColorStop(1, "rgba(255, 232, 166, 0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(22, -24);
  ctx.lineTo(165, -36);
  ctx.lineTo(165, 16);
  ctx.lineTo(22, -14);
  ctx.closePath();
  ctx.fill();

  // Jump-jet flame cones
  if (rover.jumping) {
    ctx.fillStyle = "#ffcf6e";
    for (const wx of [-14, 14]) {
      ctx.beginPath();
      ctx.moveTo(wx - 4, -8);
      ctx.lineTo(wx, 12 + Math.sin(time * 50) * 4);
      ctx.lineTo(wx + 4, -8);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Rocker-bogie brass suspension arms
  ctx.strokeStyle = "#c8973a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-22, -8);
  ctx.lineTo(-8, -19);
  ctx.lineTo(22, -8);
  ctx.moveTo(0, -8);
  ctx.lineTo(-8, -19);
  ctx.stroke();

  // Ceramic-ivory chassis body
  ctx.fillStyle = "#f2ead7";
  ctx.strokeStyle = "#1b202c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-25, -16);
  ctx.lineTo(-22, -31);
  ctx.lineTo(18, -31);
  ctx.lineTo(26, -21);
  ctx.lineTo(22, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Vermilion expedition stripe & cargo ribs
  ctx.fillStyle = "#d95436";
  ctx.fillRect(-14, -27, 22, 5);

  // Rear solar dish mast
  ctx.strokeStyle = "#b5852e";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-17, -31);
  ctx.lineTo(-23, -48);
  ctx.stroke();
  ctx.strokeStyle = "#f2ead7";
  ctx.beginPath();
  ctx.arc(-25, -49, 7, -0.8, 1.3);
  ctx.stroke();

  // Forward articulated camera / laser turret mast
  ctx.strokeStyle = "#c8973a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(12, -31);
  ctx.lineTo(17, -43);
  ctx.stroke();
  ctx.fillStyle = "#263042";
  ctx.strokeStyle = "#f2ead7";
  ctx.lineWidth = 1.5;
  ctx.fillRect(10, -48, 16, 10);
  ctx.strokeRect(10, -48, 16, 10);
  // Glowing cyan sensor eye
  ctx.fillStyle = rover.drilling ? "#ffcf6e" : "#3fd2c7";
  ctx.beginPath();
  ctx.arc(22, -43, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // 3 visible articulated side wheels (6-wheel chassis)
  for (const wx of [-22, 0, 22]) {
    ctx.save();
    ctx.translate(wx, -8);
    ctx.rotate(rover.wheelPhase);
    ctx.fillStyle = "#202531";
    ctx.strokeStyle = "#a39a8c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#e8b857";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(5, 0);
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 5);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
