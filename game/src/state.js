/**
 * Central expedition state machine for PELAGIS DRIFT.
 * Coordinates orbital flight, LIDAR scanning, branching discovery decisions,
 * MOTH-6 rover excursions, upgrades, field-log history, and debrief scoring.
 */

import { advanceOrbits, createShipAtDock, stepParticles, stepShipPhysics } from "./physics.js";
import { clamp } from "./rng.js";
import { createSurfaceSession, stepSurfaceSession } from "./rover.js";
import { createScannerState, stepScanner, triggerScanPulse } from "./scanner.js";
import { bakeTextureAtlas } from "./textures.js";
import { SYSTEM_CONFIG, UPGRADE_CATALOG, createSystemEntities } from "./worldData.js";

export const EXPEDITION_SEEDS = [4092, 1847, 6310, 7724, 9158];
const FULL_BIOME_BONUS = 150;
const SAFE_RETURN_BONUS_RATE = 0.25;

export class GameState {
  constructor(audio) {
    this.audio = audio;
    this.seed = EXPEDITION_SEEDS[0];
    this.screen = "title"; // "title" | "orbit" | "surface" | "discovery" | "debrief"
    this.returnScreen = "orbit";
    this.time = 0;
    this.controls = {
      up: false,
      down: false,
      left: false,
      right: false,
      scan: false,
      drill: false,
      pointerSteer: false,
      pointerThrust: false,
      pointerDrill: false,
      pointerWorld: null
    };
    this.camera = { x: 240, y: -120, zoom: 0.78 };
    this.targetZoom = 0.78;
    this.toast = null; // { text, tone, ttl }
    this.strandedTimer = 0;
    this.lastSummary = null;
    this.logVersion = 0;
    this.atlasCache = new Map();

    this._buildSystem(this.seed);
  }

  _buildSystem(seed) {
    this.seed = seed;
    this.entities = createSystemEntities(seed);
    if (!this.atlasCache.has(seed)) {
      this.atlasCache.set(
        seed,
        bakeTextureAtlas(this.entities.bodies, SYSTEM_CONFIG.starRadius, seed)
      );
    }
    this.atlas = this.atlasCache.get(seed);

    const station = this.getBody("orrery");
    this.ship = createShipAtDock(station);
    this.scanner = createScannerState();
    this.surface = null;
    this.particles = [];
    this.upgrades = new Set();
    this.log = [];
    this.dataScore = 0;
    this.cyclesLeft = SYSTEM_CONFIG.totalCycles;
    this.pendingDiscovery = null;
    this.endReason = null;
    this.dockedSafe = false;
    this.strandedTimer = 0;
    this.lastSummary = null;
    this.logVersion += 1;

    // Seed comet trails so ribbons are already luminous on frame 1
    for (let i = 0; i < 18; i++) {
      advanceOrbits(this.entities, 0.12);
    }

    // Position title camera so Sol-Pelagis, Cinder-V, and ringed Vespera shine right of title card
    const vespera = this.getBody("vespera");
    this.camera.x = vespera ? vespera.x * 0.08 - 110 : -60;
    this.camera.y = vespera ? vespera.y * 0.24 : 40;
    this.camera.zoom = 0.62;
    this.targetZoom = 0.78;
  }

  getBody(id) {
    return this.entities.bodies.find((b) => b.id === id) || null;
  }

  cycleSeed(next = true) {
    const idx = EXPEDITION_SEEDS.indexOf(this.seed);
    const nextIdx = idx < 0
      ? 0
      : (idx + (next ? 1 : EXPEDITION_SEEDS.length - 1)) % EXPEDITION_SEEDS.length;
    this._buildSystem(EXPEDITION_SEEDS[nextIdx]);
    this.screen = "title";
  }

  pickNextRandomSeed() {
    const idx = EXPEDITION_SEEDS.indexOf(this.seed);
    const nextSeed = idx >= 0
      ? EXPEDITION_SEEDS[(idx + 1) % EXPEDITION_SEEDS.length]
      : ((this.seed * 73 + 1291) % 9000) + 1000;
    this.startExpedition(nextSeed);
  }

  startExpedition(seed = this.seed) {
    this.audio.unlock();
    this._buildSystem(seed);
    this.screen = "orbit";
    this.returnScreen = "orbit";
    const station = this.getBody("orrery");
    this.ship = createShipAtDock(station);
    this.camera.x = this.ship.x + 120;
    this.camera.y = this.ship.y;
    this.camera.zoom = 0.8;
    this.targetZoom = 0.8;
    this.pushToast("Undocked from Orrery Relay. Press Space to pulse LIDAR.", "teal", 4.2);
    this.audio.playTransition();
    // Emit a gentle orientation scan ping on launch
    triggerScanPulse(this.scanner, this.ship, this.upgrades);
    this.scanner.cooldown = 0.4;
    this.ship.fuel = SYSTEM_CONFIG.maxFuel;
  }

  pushToast(text, tone = "gold", ttl = 3.4) {
    this.toast = { text, tone, ttl };
  }

  adjustZoom(delta) {
    if (this.screen !== "orbit") return;
    this.targetZoom = clamp(this.targetZoom + delta, 0.44, 1.18);
  }

  setPointerWorld(screenX, screenY, viewW, viewH) {
    const wx = this.camera.x + (screenX - viewW / 2) / this.camera.zoom;
    const wy = this.camera.y + (screenY - viewH / 2) / this.camera.zoom;
    this.controls.pointerWorld = { x: wx, y: wy };
  }

  pulseScan() {
    this.audio.unlock();
    if (this.screen !== "orbit") return false;
    const fired = triggerScanPulse(this.scanner, this.ship, this.upgrades);
    if (fired) {
      this.audio.playScanPing();
    }
    return fired;
  }

  getNearbyAction() {
    if (this.screen !== "orbit") return null;
    const bonus = this.upgrades.has("deepPulse") ? 36 : 0;
    const orrery = this.getBody("orrery");
    if (orrery && Math.hypot(this.ship.x - orrery.x, this.ship.y - orrery.y) < orrery.scanRadius + 28) {
      if (this.log.length > 0) {
        return {
          kind: "extract",
          body: orrery,
          key: "E",
          label: "Dock & Extract (+25% Bonus)",
          tone: "gold"
        };
      }
      return {
        kind: "refuel",
        body: orrery,
        key: "E",
        label: "Top Off Tanks at Orrery",
        tone: "gold"
      };
    }

    let bestLand = null;
    let bestDist = Infinity;
    for (const b of this.entities.bodies) {
      if (!b.revealed || !b.landable) continue;
      const d = Math.hypot(this.ship.x - b.x, this.ship.y - b.y);
      if (d < b.scanRadius + 26 + bonus && d < bestDist) {
        bestDist = d;
        bestLand = b;
      }
    }
    if (bestLand) {
      const done = bestLand.surfaceCollected.filter(Boolean).length;
      const total = bestLand.surfaceSites.length;
      return {
        kind: "land",
        body: bestLand,
        key: "E",
        label: done < total
          ? `Deploy Rover: ${bestLand.name} (${done}/${total})`
          : `Revisit ${bestLand.name} Surface`,
        tone: "teal"
      };
    }

    return null;
  }

  interactNearby() {
    this.audio.unlock();
    const action = this.getNearbyAction();
    if (!action) return false;

    if (action.kind === "extract") {
      this.finishExpedition("extracted", true);
      return true;
    }
    if (action.kind === "refuel") {
      this.ship.fuel = SYSTEM_CONFIG.maxFuel;
      this.ship.hull = SYSTEM_CONFIG.maxHull;
      this.ship.vx *= 0.2;
      this.ship.vy *= 0.2;
      this.pushToast("Fuel and hull restored at Orrery Relay.", "gold", 2.6);
      this.audio.playScoop();
      return true;
    }
    if (action.kind === "land") {
      this.deployRover(action.body);
      return true;
    }
    return false;
  }

  deployRover(body) {
    if (!body || !body.landable) return;
    this.surface = createSurfaceSession(body, this.seed);
    this.screen = "surface";
    this.returnScreen = "surface";
    this.controls.pointerSteer = false;
    this.controls.pointerThrust = false;
    this.audio.setContinuous(false, false, false);
    this.audio.playTransition();
    this.pushToast(
      `MOTH-6 deployed on ${body.name}. Drive with A/D, hold Space to drill cores.`,
      "teal",
      4.0
    );
  }

  launchToOrbit() {
    if (!this.surface) return;
    this.audio.unlock();
    const body = this.surface.body;
    this.surface = null;
    this.screen = "orbit";
    this.returnScreen = "orbit";
    this.controls.pointerDrill = false;
    this.audio.setContinuous(false, false, false);
    this.audio.playTransition();
    // Place ship calmly just outside planet surface moving slowly outward
    const outAngle = Math.atan2(this.ship.y - body.y, this.ship.x - body.x) || 0.4;
    const dist = body.radius + 54;
    this.ship.x = body.x + Math.cos(outAngle) * dist;
    this.ship.y = body.y + Math.sin(outAngle) * dist;
    this.ship.vx = Math.cos(outAngle) * 28;
    this.ship.vy = Math.sin(outAngle) * 28;
    this.pushToast(`Ascended to ${body.name} orbit.`, "gold", 2.6);
  }

  openDiscovery(body, fromSurface = false) {
    if (!body || body.resolved) return;
    this.pendingDiscovery = { body, fromSurface };
    this.returnScreen = fromSurface ? "surface" : "orbit";
    this.screen = "discovery";
    this.controls.pointerSteer = false;
    this.controls.pointerThrust = false;
    this.controls.pointerDrill = false;
    this.audio.setContinuous(false, false, false);
    this.audio.playDiscovery();
  }

  resolveDiscoveryChoice(choiceIndex) {
    if (this.screen !== "discovery" || !this.pendingDiscovery) return false;
    const { body, fromSurface } = this.pendingDiscovery;
    const choice = body.choices?.[choiceIndex];
    if (!choice) return false;

    this.audio.unlock();
    body.resolved = true;
    body.scanned = true;
    body.scanProgress = 1;
    body.chosenLabel = choice.label;

    this.dataScore += choice.data;
    this.ship.fuel = clamp(this.ship.fuel + (choice.fuel || 0), 0, SYSTEM_CONFIG.maxFuel);
    this.ship.hull = clamp(this.ship.hull + (choice.hull || 0), 0, SYSTEM_CONFIG.maxHull);
    this.cyclesLeft = clamp(
      this.cyclesLeft + (choice.cycles || 0),
      0.1,
      SYSTEM_CONFIG.totalCycles + 3
    );

    const extras = [];
    if (choice.upgrade && UPGRADE_CATALOG[choice.upgrade]) {
      this.upgrades.add(choice.upgrade);
      extras.push(UPGRADE_CATALOG[choice.upgrade].label);
    }

    if (choice.revealId) {
      const hidden = this.getBody(choice.revealId);
      if (hidden && !hidden.revealed) {
        hidden.revealed = true;
        hidden.pingGlow = 1.6;
        extras.push(`${hidden.name} charted`);
        this.audio.playEcho(true);
      }
    }

    this.addLogEntry({
      kind: "site",
      code: body.code,
      siteName: body.name,
      title: body.specimenTitle,
      detail: choice.label,
      icon: body.specimenIcon,
      data: choice.data,
      cycle: this.cyclesLeft
    });

    const summaryNote = extras.length > 0
      ? `${body.specimenTitle} logged (+${choice.data} Data · ${extras.join(", ")})`
      : `${body.specimenTitle} logged (+${choice.data} Data)`;
    this.pushToast(summaryNote, "gold", 4.0);

    this.pendingDiscovery = null;
    this.screen = fromSurface && this.surface ? "surface" : "orbit";
    return true;
  }

  addLogEntry(entry) {
    this.log.unshift({
      ...entry,
      id: `${entry.code}-${this.log.length + 1}`
    });
    this.logVersion += 1;
  }

  finishExpedition(reason = "extracted", safe = false) {
    if (this.screen === "debrief") return;
    this.endReason = reason;
    this.dockedSafe = safe;
    this.surface = null;
    this.pendingDiscovery = null;
    this.screen = "debrief";
    this.controls.pointerSteer = false;
    this.controls.pointerThrust = false;
    this.controls.pointerDrill = false;
    this.audio.setContinuous(false, false, false);
    this.lastSummary = this.getFinalSummary();
    this.audio.playExtraction(safe);
  }

  getSurveyCounts() {
    const sites = this.entities.bodies.filter((b) => b.id !== "orrery");
    const resolved = sites.filter((b) => b.resolved).length;
    let samplesDone = 0;
    let samplesTotal = 0;
    for (const b of sites) {
      if (b.surfaceSites) {
        samplesTotal += b.surfaceSites.length;
        samplesDone += b.surfaceCollected.filter(Boolean).length;
      }
    }
    return {
      resolved,
      totalSites: sites.length,
      samplesDone,
      samplesTotal
    };
  }

  getFinalSummary() {
    const counts = this.getSurveyCounts();
    const baseData = this.dataScore;
    const safeBonus = this.dockedSafe ? Math.round(baseData * SAFE_RETURN_BONUS_RATE) : 0;
    const fuelBonus = this.dockedSafe ? Math.round(this.ship.fuel * 2) : 0;
    const totalScore = baseData + safeBonus + fuelBonus;

    let grade = "D";
    let rankTitle = "Rim Drifter";
    if (totalScore >= 3200) {
      grade = "S";
      rankTitle = "Chief Cartographer";
    } else if (totalScore >= 2200) {
      grade = "A";
      rankTitle = "Master Navigator";
    } else if (totalScore >= 1400) {
      grade = "B";
      rankTitle = "Senior Surveyor";
    } else if (totalScore >= 700) {
      grade = "C";
      rankTitle = "Field Pilot";
    }

    const reasonText = {
      extracted: "Safe Extraction at Orrery Relay",
      time: "Solar Flare Window Closed (Cycle 0.0)",
      fuel: "Propellant Exhausted in Deep Drift",
      hull: "Hull Integrity Lost in Orbit"
    }[this.endReason || "extracted"];

    const allSites = this.entities.bodies.filter((b) => b.id !== "orrery");
    const distanceUnits = Math.round(this._computeRouteDistance() / 10);

    return {
      seed: this.seed,
      reason: this.endReason,
      reasonText,
      dockedSafe: this.dockedSafe,
      baseData,
      safeBonus,
      fuelBonus,
      totalScore,
      grade,
      rankTitle,
      fuelLeft: Math.round(this.ship.fuel),
      hullLeft: Math.round(this.ship.hull),
      cyclesLeft: this.cyclesLeft.toFixed(1),
      cyclesUsed: Math.max(0, SYSTEM_CONFIG.totalCycles - this.cyclesLeft).toFixed(1),
      distanceUnits,
      upgrades: Array.from(this.upgrades).map((id) => UPGRADE_CATALOG[id]).filter(Boolean),
      counts,
      allSites
    };
  }

  _computeRouteDistance() {
    const pts = this.ship.routePoints;
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    if (pts.length > 0) {
      const last = pts[pts.length - 1];
      total += Math.hypot(this.ship.x - last.x, this.ship.y - last.y);
    }
    return total;
  }

  step(dt) {
    this.time += dt;

    if (this.toast) {
      this.toast.ttl -= dt;
      if (this.toast.ttl <= 0) this.toast = null;
    }

    if (this.screen === "title") {
      advanceOrbits(this.entities, dt * 0.65);
      const vespera = this.getBody("vespera");
      const tx = (vespera ? vespera.x * 0.08 - 110 : -60) + Math.cos(this.time * 0.14) * 24;
      const ty = (vespera ? vespera.y * 0.24 : 40) + Math.sin(this.time * 0.11) * 18;
      this.camera.x += (tx - this.camera.x) * Math.min(1, dt * 1.4);
      this.camera.y += (ty - this.camera.y) * Math.min(1, dt * 1.4);
      this.camera.zoom += (0.62 - this.camera.zoom) * Math.min(1, dt * 2);
      this.audio.setContinuous(false, false, false);
      return;
    }

    if (this.screen === "discovery" || this.screen === "debrief") {
      // Gentle living animation in background while paused for reading
      if (this.surface) {
        this.surface.time += dt * 0.35;
      }
      this.audio.setContinuous(false, false, false);
      return;
    }

    // Active expedition solar cycle countdown (slightly slower on surface so drilling feels fair)
    const cycleRate = this.screen === "surface" ? 0.55 : 1.0;
    this.cyclesLeft = Math.max(0, this.cyclesLeft - (dt * cycleRate) / SYSTEM_CONFIG.secondsPerCycle);
    if (this.cyclesLeft <= 0) {
      this.finishExpedition("time", false);
      return;
    }

    if (this.screen === "orbit") {
      this._stepOrbit(dt);
    } else if (this.screen === "surface" && this.surface) {
      this._stepSurface(dt);
    }
  }

  _stepOrbit(dt) {
    advanceOrbits(this.entities, dt);

    const physEvents = stepShipPhysics(
      this.ship,
      this.controls,
      this.entities,
      this.upgrades,
      this.particles,
      dt
    );
    stepParticles(this.particles, dt);

    for (const ev of physEvents) {
      if (ev.type === "impact") {
        this.audio.playImpact();
        this.pushToast(ev.label, "coral", 2.8);
      } else if (ev.type === "scoop") {
        this.audio.playScoop();
        this.pushToast(ev.label, "teal", 2.8);
      }
    }

    const scanEvents = stepScanner(
      this.scanner,
      this.ship,
      this.entities.bodies,
      this.upgrades,
      dt
    );
    for (const ev of scanEvents) {
      if (ev.type === "revealed") {
        this.audio.playEcho(true);
        this.pushToast(`Deep-rim signal detected: ${ev.body.name}!`, "gold", 4.5);
      } else if (ev.type === "echo") {
        this.audio.playEcho(false);
      } else if (ev.type === "scanned" && !ev.body.resolved) {
        this.openDiscovery(ev.body, false);
        break;
      }
    }

    this.audio.setContinuous(this.ship.thrusting, this.ship.braking, false);

    // Smooth camera follow shifted slightly right so ship centers cleanly left of Field Log rail
    this.camera.zoom += (this.targetZoom - this.camera.zoom) * Math.min(1, dt * 6);
    const railOffsetX = window.innerWidth > 900 ? 105 / this.camera.zoom : 0;
    const lookX = clamp(this.ship.vx * 0.42, -110, 110);
    const lookY = clamp(this.ship.vy * 0.42, -90, 90);
    const targetX = this.ship.x + lookX + railOffsetX;
    const targetY = this.ship.y + lookY;
    this.camera.x += (targetX - this.camera.x) * Math.min(1, dt * 4.5);
    this.camera.y += (targetY - this.camera.y) * Math.min(1, dt * 4.5);

    if (this.ship.hull <= 0) {
      this.finishExpedition("hull", false);
      return;
    }

    const speed = Math.hypot(this.ship.vx, this.ship.vy);
    const nearAction = this.getNearbyAction();
    if (this.ship.fuel <= 0.05 && speed < 8 && nearAction?.kind !== "extract" && nearAction?.kind !== "refuel") {
      this.strandedTimer += dt;
      if (this.strandedTimer >= 2.6) {
        this.finishExpedition("fuel", false);
      }
    } else {
      this.strandedTimer = 0;
    }
  }

  _stepSurface(dt) {
    // Keep planetary system gently advancing while on surface
    advanceOrbits(this.entities, dt * 0.15);

    const events = stepSurfaceSession(this.surface, this.controls, dt);
    const r = this.surface.rover;
    this.audio.setContinuous(r.jumping, false, r.drilling);

    for (const ev of events) {
      if (ev.type === "surfaceSample") {
        const site = ev.site;
        const body = this.surface.body;
        this.dataScore += site.data;
        this.ship.fuel = clamp(this.ship.fuel + site.fuel, 0, SYSTEM_CONFIG.maxFuel);
        this.audio.playSampleCollected();
        this.addLogEntry({
          kind: "sample",
          code: body.code,
          siteName: body.name,
          title: site.title,
          detail: `Rover core · +${site.fuel} Fuel`,
          icon: body.specimenIcon,
          data: site.data,
          cycle: this.cyclesLeft
        });

        const allDone = body.surfaceCollected.every(Boolean);
        if (allDone) {
          this.dataScore += FULL_BIOME_BONUS;
          this.pushToast(
            `${body.name} full biome surveyed! +${FULL_BIOME_BONUS} bonus Data.`,
            "gold",
            4.2
          );
        } else {
          this.pushToast(
            `Collected ${site.title} (+${site.data} Data · +${site.fuel} Fuel)`,
            "teal",
            3.2
          );
        }

        // Open branching planetary discovery right on surface when drilling the monolith or finishing samples
        if (!body.resolved && (site.kind === "monolith" || allDone)) {
          this.openDiscovery(body, true);
          break;
        }
      }
    }
  }
}
