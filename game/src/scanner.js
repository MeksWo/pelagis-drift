/**
 * Active radial LIDAR/sonar scan pulse engine, echo pings,
 * orbital proximity lock-on, and hidden deep-rim site discovery.
 */

export const BASE_SCAN_MAX_RADIUS = 560;
export const SCAN_WAVE_SPEED = 410;
export const SCAN_COOLDOWN_SEC = 1.6;
export const SCAN_FUEL_COST = 1.5;

export function createScannerState() {
  return {
    pulses: [], // { x, y, radius, maxRadius, alpha, hitIds: Set }
    echoes: [], // { x, y, radius, maxRadius, alpha, color, label }
    cooldown: 0,
    activeTargetId: null,
    lockBeamPhase: 0
  };
}

export function triggerScanPulse(scanner, ship, upgrades) {
  if (scanner.cooldown > 0) return false;
  const boosted = upgrades.has("deepPulse");
  const maxRadius = boosted ? BASE_SCAN_MAX_RADIUS * 1.45 : BASE_SCAN_MAX_RADIUS;
  scanner.pulses.push({
    x: ship.x,
    y: ship.y,
    radius: 18,
    maxRadius,
    alpha: 1,
    hitIds: new Set()
  });
  scanner.cooldown = SCAN_COOLDOWN_SEC;
  if (ship.fuel > SCAN_FUEL_COST) {
    ship.fuel = Math.max(0, ship.fuel - SCAN_FUEL_COST);
  }
  return true;
}

export function stepScanner(scanner, ship, bodies, upgrades, dt) {
  const events = [];
  if (scanner.cooldown > 0) {
    scanner.cooldown = Math.max(0, scanner.cooldown - dt);
  }
  scanner.lockBeamPhase += dt * 4.5;

  // Expand radial LIDAR pulses and spawn echo rings when crossing sites
  for (let i = scanner.pulses.length - 1; i >= 0; i--) {
    const pulse = scanner.pulses[i];
    pulse.radius += SCAN_WAVE_SPEED * dt;
    pulse.alpha = Math.max(0, 1 - pulse.radius / pulse.maxRadius);

    for (const body of bodies) {
      if (pulse.hitIds.has(body.id)) continue;
      const dist = Math.hypot(body.x - pulse.x, body.y - pulse.y);
      if (dist <= pulse.radius) {
        pulse.hitIds.add(body.id);
        if (!body.revealed) {
          body.revealed = true;
          body.pingGlow = 1.4;
          scanner.echoes.push({
            x: body.x,
            y: body.y,
            radius: body.radius * 0.8,
            maxRadius: body.radius + 115,
            alpha: 1,
            color: "#f4cf72",
            label: `HIDDEN SIGNAL: ${body.name.toUpperCase()}`
          });
          events.push({ type: "revealed", body });
        } else {
          body.pingGlow = 1.0;
          const color = body.resolved ? "#6dc79e" : "#3fd2c7";
          scanner.echoes.push({
            x: body.x,
            y: body.y,
            radius: body.radius * 0.85,
            maxRadius: body.radius + 88,
            alpha: 0.95,
            color,
            label: body.resolved ? `${body.code} LOGGED` : `${body.code} ECHO`
          });
          if (!body.resolved && dist < body.scanRadius + 130) {
            body.scanProgress = Math.min(1, body.scanProgress + 0.36);
            if (body.scanProgress >= 1 && !body.scanned) {
              body.scanned = true;
              events.push({ type: "scanned", body });
            }
          }
          events.push({ type: "echo", body });
        }
      }
    }

    if (pulse.radius >= pulse.maxRadius) {
      scanner.pulses.splice(i, 1);
    }
  }

  for (let i = scanner.echoes.length - 1; i >= 0; i--) {
    const e = scanner.echoes[i];
    e.radius += 135 * dt;
    e.alpha = Math.max(0, 1 - e.radius / e.maxRadius);
    if (e.radius >= e.maxRadius) scanner.echoes.splice(i, 1);
  }

  // Continuous orbital proximity scan beam
  let nearest = null;
  let nearestDist = Infinity;
  const bonusRange = upgrades.has("deepPulse") ? 45 : 0;

  for (const body of bodies) {
    if (!body.revealed) continue;
    const d = Math.hypot(ship.x - body.x, ship.y - body.y);
    if (d < body.scanRadius + bonusRange && d < nearestDist) {
      nearestDist = d;
      nearest = body;
    }
  }

  scanner.activeTargetId = nearest ? nearest.id : null;
  if (nearest && nearest.id !== "orrery" && !nearest.resolved) {
    const rate = upgrades.has("deepPulse") ? 0.56 : 0.42;
    nearest.scanProgress = Math.min(1, nearest.scanProgress + rate * dt);
    if (nearest.scanProgress >= 1 && !nearest.scanned) {
      nearest.scanned = true;
      events.push({ type: "scanned", body: nearest });
    }
  }

  return events;
}
