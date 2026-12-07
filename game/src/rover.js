/**
 * Playable 2D planetary surface rover excursion simulation (MOTH-6).
 * Generates seeded terraced terrain heightmaps, drives the 6-wheel rover with
 * slope pitch, jump-jet hops, ambient particles, and core survey laser drilling.
 */

import { clamp, createRng, fbm2D } from "./rng.js";

export const SURFACE_WIDTH = 1600;
const GRAVITY = 520;
const DRIVE_ACCEL = 420;
const MAX_ROVER_SPEED = 185;
const JUMP_THRUST = 780;

export function createSurfaceSession(body, seed) {
  const biomeSeed = seed * 31 + body.id.charCodeAt(0) * 197;
  const rng = createRng(biomeSeed);

  const heightAt = (wx) => {
    const u = wx / 240;
    const base = fbm2D(u, 1.3, biomeSeed, 4) * 130;
    const ridges = Math.sin(wx * 0.009) * 28 + Math.cos(wx * 0.022) * 10;
    // Gently flatten around the landing pad (x ~ 160) and each survey site
    let h = 515 + (base - 65) + ridges;
    const flatCenters = [150, ...(body.surfaceSites || []).map((s) => s.x * SURFACE_WIDTH)];
    for (const cx of flatCenters) {
      const dist = Math.abs(wx - cx);
      if (dist < 110) {
        const w = 1 - dist / 110;
        const targetH = cx === 150 ? 520 : 505 + Math.sin(cx * 0.01) * 25;
        h = h + (targetH - h) * w * w * 0.72;
      }
    }
    return clamp(h, 405, 595);
  };

  const sites = (body.surfaceSites || []).map((site, idx) => {
    const sx = site.x * SURFACE_WIDTH;
    return {
      ...site,
      index: idx,
      x: sx,
      y: heightAt(sx),
      collected: Boolean(body.surfaceCollected?.[idx]),
      drillProgress: body.surfaceCollected?.[idx] ? 1 : 0
    };
  });

  const dust = [];
  for (let i = 0; i < 42; i++) {
    dust.push({
      x: rng() * SURFACE_WIDTH,
      y: 120 + rng() * 440,
      vx: 10 + rng() * 20,
      vy: (rng() - 0.5) * 12,
      size: 1.2 + rng() * 2.4,
      alpha: 0.25 + rng() * 0.55
    });
  }

  const startX = 165;
  return {
    body,
    seed: biomeSeed,
    heightAt,
    landerX: 112,
    landerY: heightAt(112),
    sites,
    rover: {
      x: startX,
      y: heightAt(startX),
      vx: 0,
      vy: 0,
      facing: 1,
      pitch: 0,
      wheelPhase: 0,
      grounded: true,
      jumping: false,
      drilling: false,
      drillTargetIdx: -1,
      battery: 100
    },
    cameraX: 0,
    particles: [],
    dust,
    time: 0,
    totalDataEarned: 0,
    totalFuelEarned: 0
  };
}

export function stepSurfaceSession(session, controls, dt) {
  const events = [];
  const r = session.rover;
  session.time += dt;
  r.jumping = false;
  r.drilling = false;
  r.drillTargetIdx = -1;

  // Driving left / right
  if (controls.left) {
    r.vx -= DRIVE_ACCEL * dt;
    r.facing = -1;
  } else if (controls.right) {
    r.vx += DRIVE_ACCEL * dt;
    r.facing = 1;
  } else {
    r.vx *= Math.pow(0.04, dt);
    if (Math.abs(r.vx) < 2) r.vx = 0;
  }
  r.vx = clamp(r.vx, -MAX_ROVER_SPEED, MAX_ROVER_SPEED);

  // Jump-jet thruster boost
  if (controls.up && r.battery > 0) {
    r.vy -= JUMP_THRUST * dt;
    r.grounded = false;
    r.jumping = true;
    r.battery = Math.max(0, r.battery - 14 * dt);
    session.particles.push({
      x: r.x - r.facing * 6 + (Math.random() - 0.5) * 14,
      y: r.y - 4,
      vx: (Math.random() - 0.5) * 35,
      vy: 90 + Math.random() * 80,
      life: 0.25 + Math.random() * 0.2,
      size: 2.5 + Math.random() * 2.5,
      color: "#ffcf6e"
    });
  } else if (r.grounded) {
    r.battery = Math.min(100, r.battery + 8 * dt);
  }

  r.vy += GRAVITY * dt;
  r.x = clamp(r.x + r.vx * dt, 70, SURFACE_WIDTH - 70);
  r.y += r.vy * dt;

  const groundY = session.heightAt(r.x);
  if (r.y >= groundY) {
    r.y = groundY;
    r.vy = 0;
    r.grounded = true;
    const hL = session.heightAt(r.x - 18);
    const hR = session.heightAt(r.x + 18);
    const targetPitch = Math.atan2(hR - hL, 36);
    r.pitch += (targetPitch - r.pitch) * Math.min(1, dt * 12);
    r.wheelPhase += r.vx * dt * 0.14;
    if (Math.abs(r.vx) > 45 && Math.random() < 0.45) {
      session.particles.push({
        x: r.x - r.facing * 18,
        y: r.y - 2,
        vx: -r.vx * 0.25 + (Math.random() - 0.5) * 20,
        vy: -18 - Math.random() * 25,
        life: 0.35,
        size: 3 + Math.random() * 2.5,
        color: session.body.palette.groundTop
      });
    }
  } else {
    r.grounded = false;
    r.pitch *= Math.pow(0.25, dt);
  }

  // Survey laser drill when close to an uncollected surface feature
  let activeSite = null;
  for (const s of session.sites) {
    if (s.collected) continue;
    if (Math.abs(r.x - s.x) < 125) {
      activeSite = s;
      break;
    }
  }

  if (activeSite && (controls.scan || controls.drill || controls.pointerDrill)) {
    r.drilling = true;
    r.drillTargetIdx = activeSite.index;
    r.facing = activeSite.x >= r.x ? 1 : -1;
    activeSite.drillProgress = Math.min(1, activeSite.drillProgress + dt * 0.85);
    if (Math.random() < 0.75) {
      session.particles.push({
        x: activeSite.x + (Math.random() - 0.5) * 14,
        y: activeSite.y - 26 + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 90,
        vy: -40 - Math.random() * 75,
        life: 0.35 + Math.random() * 0.2,
        size: 2.2 + Math.random() * 2.2,
        color: session.body.palette.crystal
      });
    }
    if (activeSite.drillProgress >= 1) {
      activeSite.collected = true;
      session.body.surfaceCollected[activeSite.index] = true;
      session.totalDataEarned += activeSite.data;
      session.totalFuelEarned += activeSite.fuel;
      events.push({ type: "surfaceSample", site: activeSite });
    }
  }

  // Smooth horizontal follow camera (assumes 1280 logical width fallback)
  const targetCam = clamp(r.x - 540, 0, Math.max(0, SURFACE_WIDTH - 1280));
  session.cameraX += (targetCam - session.cameraX) * Math.min(1, dt * 6);

  for (let i = session.particles.length - 1; i >= 0; i--) {
    const p = session.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) session.particles.splice(i, 1);
  }

  for (const d of session.dust) {
    d.x = (d.x + d.vx * dt) % SURFACE_WIDTH;
    d.y += d.vy * dt;
    if (d.y < 80) d.y = 540;
    if (d.y > 550) d.y = 100;
  }

  return events;
}
