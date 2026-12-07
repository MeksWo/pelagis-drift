/**
 * Newtonian orbital flight physics, gravity-well acceleration, predictive
 * trajectory integration, asteroid collisions, and comet-tail fuel scooping.
 */

import { clamp, wrapAngle } from "./rng.js";
import { SYSTEM_CONFIG } from "./worldData.js";

const SHIP_RADIUS = 14;
const BASE_THRUST = 235;
const RETRO_THRUST = 145;
const TURN_SPEED = 3.1;
const BASE_FUEL_RATE = 3.8;
const MAX_SPEED = 330;

export function createShipAtDock(station) {
  const angle = station.angle + Math.PI * 0.5;
  return {
    x: station.x + Math.cos(angle) * 66,
    y: station.y + Math.sin(angle) * 66,
    vx: 0,
    vy: 0,
    angle: station.angle + 0.9,
    thrusting: false,
    braking: false,
    turnDir: 0,
    fuel: SYSTEM_CONFIG.maxFuel,
    hull: SYSTEM_CONFIG.maxHull,
    hitFlash: 0,
    scoopFlash: 0,
    slingshotBonus: 0,
    wake: [],
    routePoints: [{ x: station.x, y: station.y }],
    routeTimer: 0
  };
}

export function computeGravityAt(x, y, bodies) {
  let ax = 0;
  let ay = 0;

  // Star gravity (softened for comfortable arcade-orbital play)
  const sd2 = x * x + y * y;
  const sDist = Math.sqrt(sd2);
  if (sDist > 60) {
    const soft = sd2 + 170 * 170;
    const mag = SYSTEM_CONFIG.starGravity / (soft * Math.sqrt(soft));
    ax -= x * mag * 220;
    ay -= y * mag * 220;
  }

  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (!b.gravity || !b.revealed) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 540 * 540) continue;
    const soft = d2 + (b.radius * 1.45) ** 2;
    const mag = b.gravity / (soft * Math.sqrt(soft));
    ax += dx * mag * 150;
    ay += dy * mag * 150;
  }

  return { ax, ay };
}

/**
 * Predicts the next few seconds of free-drift trajectory under live gravity wells
 * so the player sees curves and slingshots around planets before burning fuel.
 */
export function predictTrajectory(ship, bodies, steps = 42, stepDt = 0.14) {
  const pts = [];
  let px = ship.x;
  let py = ship.y;
  let vx = ship.vx;
  let vy = ship.vy;
  const speed = Math.hypot(vx, vy);
  if (speed < 8) return pts;

  for (let i = 0; i < steps; i++) {
    const g1 = computeGravityAt(px, py, bodies);
    const mx = px + vx * stepDt * 0.5;
    const my = py + vy * stepDt * 0.5;
    const g2 = computeGravityAt(mx, my, bodies);
    vx += g2.ax * stepDt;
    vy += g2.ay * stepDt;
    px += vx * stepDt;
    py += vy * stepDt;
    pts.push({ x: px, y: py });

    // Stop curve cleanly if it intersects a planet surface or the star
    if (px * px + py * py < (SYSTEM_CONFIG.starRadius + 10) ** 2) break;
    let collided = false;
    for (let k = 0; k < bodies.length; k++) {
      const b = bodies[k];
      if (!b.revealed || b.kind === "station" || b.kind === "derelict") continue;
      const dx = px - b.x;
      const dy = py - b.y;
      if (dx * dx + dy * dy < (b.radius + 6) ** 2) {
        collided = true;
        break;
      }
    }
    if (collided) break;
  }
  return pts;
}

export function advanceOrbits(entities, dt) {
  for (const b of entities.bodies) {
    b.angle += b.orbitSpeed * dt;
    b.x = Math.cos(b.angle) * b.orbitRadius;
    b.y = Math.sin(b.angle) * b.orbitRadius;
    if (b.pingGlow > 0) b.pingGlow = Math.max(0, b.pingGlow - dt * 0.45);
  }
  for (const ast of entities.asteroids) {
    ast.angle += ast.orbitSpeed * dt;
    ast.x = Math.cos(ast.angle) * ast.orbitRadius;
    ast.y = Math.sin(ast.angle) * ast.orbitRadius;
    ast.rot += ast.rotSpeed * dt;
  }
  for (const cm of entities.comets) {
    cm.phase += cm.speed * dt;
    const px = Math.cos(cm.phase) * cm.a;
    const py = Math.sin(cm.phase) * cm.b;
    const ct = Math.cos(cm.tilt);
    const st = Math.sin(cm.tilt);
    cm.x = px * ct - py * st;
    cm.y = px * st + py * ct;
    cm.trail.unshift({ x: cm.x, y: cm.y });
    if (cm.trail.length > 26) cm.trail.pop();
    if (cm.cooldown > 0) cm.cooldown = Math.max(0, cm.cooldown - dt);
  }
}

export function stepShipPhysics(ship, controls, entities, upgrades, particles, dt) {
  const events = [];
  const hasKepler = upgrades.has("keplerNozzle");
  const hasScoop = upgrades.has("aetherScoop");
  const hasPlating = upgrades.has("hullPlating");

  ship.hitFlash = Math.max(0, ship.hitFlash - dt * 2.5);
  ship.scoopFlash = Math.max(0, ship.scoopFlash - dt * 2.0);
  ship.thrusting = false;
  ship.braking = false;
  ship.turnDir = 0;

  // Steering: keyboard OR optional pointer hold target
  if (controls.left) {
    ship.angle = wrapAngle(ship.angle - TURN_SPEED * dt);
    ship.turnDir = -1;
  } else if (controls.right) {
    ship.angle = wrapAngle(ship.angle + TURN_SPEED * dt);
    ship.turnDir = 1;
  } else if (controls.pointerSteer && controls.pointerWorld) {
    const desired = Math.atan2(controls.pointerWorld.y - ship.y, controls.pointerWorld.x - ship.x);
    const diff = wrapAngle(desired - ship.angle);
    if (Math.abs(diff) > 0.04) {
      const step = clamp(diff, -TURN_SPEED * 1.3 * dt, TURN_SPEED * 1.3 * dt);
      ship.angle = wrapAngle(ship.angle + step);
      ship.turnDir = diff > 0 ? 1 : -1;
    }
  }

  const fuelRate = BASE_FUEL_RATE * (hasKepler ? 0.75 : 1.0);
  const thrustPower = BASE_THRUST * (hasKepler ? 1.12 : 1.0);

  if ((controls.up || controls.pointerThrust) && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * thrustPower * dt;
    ship.vy += Math.sin(ship.angle) * thrustPower * dt;
    ship.fuel = Math.max(0, ship.fuel - fuelRate * dt);
    ship.thrusting = true;

    // Emit incandescent exhaust embers
    const backX = ship.x - Math.cos(ship.angle) * 18;
    const backY = ship.y - Math.sin(ship.angle) * 18;
    for (let i = 0; i < 2; i++) {
      const spread = (Math.random() - 0.5) * 0.45;
      const spd = 95 + Math.random() * 90;
      particles.push({
        x: backX + (Math.random() - 0.5) * 3,
        y: backY + (Math.random() - 0.5) * 3,
        vx: ship.vx - Math.cos(ship.angle + spread) * spd,
        vy: ship.vy - Math.sin(ship.angle + spread) * spd,
        life: 0.25 + Math.random() * 0.28,
        maxLife: 0.53,
        size: 2.2 + Math.random() * 2.8,
        color: Math.random() > 0.35 ? "#ffcf6e" : "#e46b48"
      });
    }
  } else if (controls.down && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 2) {
      const decel = Math.min(speed, RETRO_THRUST * dt);
      ship.vx -= (ship.vx / speed) * decel;
      ship.vy -= (ship.vy / speed) * decel;
      ship.fuel = Math.max(0, ship.fuel - fuelRate * 0.55 * dt);
      ship.braking = true;
    }
  }

  // Gravity wells
  const grav = computeGravityAt(ship.x, ship.y, entities.bodies);
  ship.vx += grav.ax * dt;
  ship.vy += grav.ay * dt;

  // Gentle space damping so maneuvering feels tactile and controllable
  const drag = Math.pow(0.92, dt);
  ship.vx *= drag;
  ship.vy *= drag;

  const curSpeed = Math.hypot(ship.vx, ship.vy);
  if (curSpeed > MAX_SPEED) {
    ship.vx = (ship.vx / curSpeed) * MAX_SPEED;
    ship.vy = (ship.vy / curSpeed) * MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft outer rim boundary return pulse
  const distFromStar = Math.hypot(ship.x, ship.y);
  if (distFromStar > SYSTEM_CONFIG.worldRadius) {
    const nx = ship.x / distFromStar;
    const ny = ship.y / distFromStar;
    ship.x = nx * SYSTEM_CONFIG.worldRadius;
    ship.y = ny * SYSTEM_CONFIG.worldRadius;
    ship.vx -= nx * 60 * dt;
    ship.vy -= ny * 60 * dt;
  }

  // Star corona heat bounce
  const minStarDist = SYSTEM_CONFIG.starRadius + SHIP_RADIUS + 18;
  if (distFromStar < minStarDist && distFromStar > 1) {
    const nx = ship.x / distFromStar;
    const ny = ship.y / distFromStar;
    ship.x = nx * minStarDist;
    ship.y = ny * minStarDist;
    ship.vx = nx * 130;
    ship.vy = ny * 130;
    if (ship.hitFlash <= 0.15) {
      const dmg = hasPlating ? 8 : 14;
      ship.hull = Math.max(0, ship.hull - dmg);
      ship.hitFlash = 1;
      events.push({ type: "impact", label: `Solar corona heat (-${dmg} Hull)` });
    }
  }

  // Planet atmosphere bounce & gravity-slingshot fuel skim
  for (const b of entities.bodies) {
    if (!b.revealed || b.kind === "station" || b.kind === "derelict") continue;
    const dx = ship.x - b.x;
    const dy = ship.y - b.y;
    const d = Math.hypot(dx, dy);
    const minD = b.radius + SHIP_RADIUS + 4;
    if (d < minD && d > 0.1) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = b.x + nx * minD;
      ship.y = b.y + ny * minD;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.45 * into * nx;
        ship.vy -= 1.45 * into * ny;
        if (Math.abs(into) > 110 && ship.hitFlash <= 0.15) {
          const dmg = Math.round((hasPlating ? 4 : 7) * (Math.abs(into) / 120));
          ship.hull = Math.max(0, ship.hull - dmg);
          ship.hitFlash = 0.85;
          events.push({ type: "impact", label: `Hard orbit graze near ${b.name} (-${dmg} Hull)` });
        }
      }
    } else if (hasScoop && b.kind === "ringed" && d < b.ringOuter && curSpeed > 85) {
      ship.fuel = Math.min(SYSTEM_CONFIG.maxFuel, ship.fuel + 2.8 * dt);
      ship.scoopFlash = Math.max(ship.scoopFlash, 0.45);
    }
  }

  // Asteroid collisions
  for (const ast of entities.asteroids) {
    const dx = ship.x - ast.x;
    const dy = ship.y - ast.y;
    const d = Math.hypot(dx, dy);
    const minD = ast.radius + SHIP_RADIUS * 0.85;
    if (d < minD && d > 0.1) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = ast.x + nx * (minD + 2);
      ship.y = ast.y + ny * (minD + 2);
      ship.vx = nx * 95 + ship.vx * 0.25;
      ship.vy = ny * 95 + ship.vy * 0.25;
      if (ast.rich) {
        const gain = hasScoop ? 12 : 8;
        ship.fuel = Math.min(SYSTEM_CONFIG.maxFuel, ship.fuel + gain);
        ship.scoopFlash = 1;
        ast.rich = false;
        events.push({ type: "scoop", label: `Volatile asteroid skimmed (+${gain} Fuel)` });
      } else if (ship.hitFlash <= 0.15) {
        const dmg = hasPlating ? 4 : 8;
        ship.hull = Math.max(0, ship.hull - dmg);
        ship.hitFlash = 0.9;
        events.push({ type: "impact", label: `Belt debris strike (-${dmg} Hull)` });
      }
    }
  }

  // Comet tail hydrogen scooping
  for (const cm of entities.comets) {
    if (cm.cooldown > 0) continue;
    for (let i = 0; i < Math.min(cm.trail.length, 10); i++) {
      const tp = cm.trail[i];
      if (Math.hypot(ship.x - tp.x, ship.y - tp.y) < 36) {
        const gain = hasScoop ? 15 : 10;
        ship.fuel = Math.min(SYSTEM_CONFIG.maxFuel, ship.fuel + gain);
        ship.scoopFlash = 1;
        cm.cooldown = 16;
        events.push({ type: "scoop", label: `Skimmed ${cm.name} tail (+${gain} Fuel)` });
        break;
      }
    }
  }

  // Record curved drift wake (short) and expedition flight log trace (persistent)
  if (curSpeed > 14 || ship.thrusting) {
    ship.wake.unshift({ x: ship.x, y: ship.y, speed: curSpeed, thrust: ship.thrusting });
    if (ship.wake.length > 72) ship.wake.pop();
  }
  ship.routeTimer += dt;
  if (ship.routeTimer >= 0.45) {
    const last = ship.routePoints[ship.routePoints.length - 1];
    if (!last || Math.hypot(ship.x - last.x, ship.y - last.y) > 42) {
      ship.routePoints.push({ x: ship.x, y: ship.y });
      if (ship.routePoints.length > 260) ship.routePoints.shift();
    }
    ship.routeTimer = 0;
  }

  return events;
}

export function stepParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}
