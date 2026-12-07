/**
 * DOM telemetry HUD, docked Field Log specimen panel, circular minimap refresh,
 * surface rover HUD, branching discovery card, title overlay, and debrief atlas.
 */

import { renderStarChart } from "./spaceRenderer.js";
import { SYSTEM_CONFIG, UPGRADE_CATALOG, getSpecimenSvg } from "./worldData.js";

function el(id) {
  return document.getElementById(id);
}

export class HudController {
  constructor(state) {
    this.state = state;
    this.lastScreen = null;
    this.lastLogVersion = -1;
    this.lastUpgradeKey = "";
    this.lastDiscoveryId = null;
    this.minimapCtx = el("minimap-canvas")?.getContext("2d") || null;
    this.debriefMapCtx = el("debrief-map")?.getContext("2d") || null;

    this._bindButtons();
  }

  _bindButtons() {
    el("btn-launch")?.addEventListener("click", () => {
      this.state.startExpedition(this.state.seed);
      this.sync(true);
    });
    el("btn-seed-prev")?.addEventListener("click", () => {
      this.state.cycleSeed(false);
      this.sync(true);
    });
    el("btn-seed-next")?.addEventListener("click", () => {
      this.state.cycleSeed(true);
      this.sync(true);
    });
    el("btn-mute")?.addEventListener("click", () => {
      this.state.audio.unlock();
      this.state.audio.toggleMute();
      this._syncMuteLabel();
    });
    el("btn-scan")?.addEventListener("click", () => {
      this.state.pulseScan();
    });
    el("btn-zoom-in")?.addEventListener("click", () => {
      this.state.adjustZoom(0.14);
    });
    el("btn-zoom-out")?.addEventListener("click", () => {
      this.state.adjustZoom(-0.14);
    });
    el("btn-context-action")?.addEventListener("click", () => {
      this.state.interactNearby();
      this.sync(true);
    });
    el("btn-beacon-end")?.addEventListener("click", () => {
      this.state.finishExpedition("fuel", false);
      this.sync(true);
    });
    el("btn-surface-launch")?.addEventListener("click", () => {
      this.state.launchToOrbit();
      this.sync(true);
    });

    const drillBtn = el("btn-surface-drill");
    if (drillBtn) {
      const startDrill = (ev) => {
        ev.preventDefault();
        this.state.audio.unlock();
        this.state.controls.pointerDrill = true;
      };
      const stopDrill = () => {
        this.state.controls.pointerDrill = false;
      };
      drillBtn.addEventListener("pointerdown", startDrill);
      window.addEventListener("pointerup", stopDrill);
      window.addEventListener("pointercancel", stopDrill);
    }

    // Mobile / touch surface steering buttons
    this._bindHoldButton("btn-rover-left", "left");
    this._bindHoldButton("btn-rover-right", "right");
    this._bindHoldButton("btn-rover-jump", "up");

    el("btn-choice-0")?.addEventListener("click", () => {
      this.state.resolveDiscoveryChoice(0);
      this.sync(true);
    });
    el("btn-choice-1")?.addEventListener("click", () => {
      this.state.resolveDiscoveryChoice(1);
      this.sync(true);
    });
    el("btn-replay-seed")?.addEventListener("click", () => {
      this.state.startExpedition(this.state.seed);
      this.sync(true);
    });
    el("btn-new-seed")?.addEventListener("click", () => {
      this.state.pickNextRandomSeed();
      this.sync(true);
    });
  }

  _bindHoldButton(id, key) {
    const btn = el(id);
    if (!btn) return;
    btn.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      this.state.audio.unlock();
      this.state.controls[key] = true;
    });
    const release = () => {
      this.state.controls[key] = false;
    };
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);
  }

  _syncMuteLabel() {
    const btn = el("btn-mute");
    if (!btn) return;
    const muted = this.state.audio.muted;
    btn.textContent = muted ? "SOUND: OFF [M]" : "SOUND: ON [M]";
    btn.setAttribute("aria-pressed", String(muted));
  }

  sync(force = false) {
    const s = this.state;
    const app = el("app");
    if (app) {
      app.dataset.screen = s.screen;
    }

    const screenChanged = force || s.screen !== this.lastScreen;
    if (screenChanged) {
      this.lastScreen = s.screen;
      this._toggle("title-overlay", s.screen === "title");
      this._toggle("hud-top", s.screen === "orbit" || s.screen === "surface" || s.screen === "discovery");
      this._toggle("field-log-rail", s.screen === "orbit" || (s.screen === "discovery" && s.returnScreen === "orbit"));
      this._toggle("minimap-wrap", s.screen === "orbit");
      this._toggle("orbit-bottom-bar", s.screen === "orbit");
      this._toggle("surface-bottom-bar", s.screen === "surface" || (s.screen === "discovery" && s.returnScreen === "surface"));
      this._toggle("discovery-overlay", s.screen === "discovery");
      this._toggle("debrief-overlay", s.screen === "debrief");

      const discOverlay = el("discovery-overlay");
      if (discOverlay) {
        discOverlay.classList.toggle("on-surface", s.returnScreen === "surface");
      }

      if (s.screen === "debrief") {
        this._renderDebrief();
      }
      this._syncMuteLabel();
    }

    if (s.screen === "title") {
      const seedEl = el("title-seed-val");
      if (seedEl) seedEl.textContent = `SECTOR-${s.seed}`;
      return;
    }

    if (s.screen === "orbit" || s.screen === "surface" || s.screen === "discovery") {
      this._updateTelemetry();
      this._updateToast();
    }

    if (s.screen === "orbit") {
      this._updateOrbitControls();
      this._updateFieldLog(force);
      if (this.minimapCtx) {
        renderStarChart(this.minimapCtx, 158, s, false);
      }
    } else if (s.screen === "surface" && s.surface) {
      this._updateSurfaceHud();
    } else if (s.screen === "discovery") {
      this._updateDiscoveryModal(force);
      if (s.returnScreen === "orbit") {
        this._updateFieldLog(force);
      } else if (s.surface) {
        this._updateSurfaceHud();
      }
    }
  }

  _toggle(id, visible) {
    const node = el(id);
    if (!node) return;
    node.hidden = !visible;
  }

  _updateTelemetry() {
    const s = this.state;
    const fuelPct = Math.round((s.ship.fuel / SYSTEM_CONFIG.maxFuel) * 100);
    const hullPct = Math.round((s.ship.hull / SYSTEM_CONFIG.maxHull) * 100);
    const cyclePct = Math.min(100, Math.round((s.cyclesLeft / SYSTEM_CONFIG.totalCycles) * 100));
    const counts = s.getSurveyCounts();

    const fuelBar = el("bar-fuel");
    if (fuelBar) fuelBar.style.width = `${fuelPct}%`;
    const fuelVal = el("val-fuel");
    if (fuelVal) fuelVal.textContent = `${fuelPct}%`;
    el("meter-fuel")?.classList.toggle("is-low", fuelPct <= 22);

    const cycleBar = el("bar-cycle");
    if (cycleBar) cycleBar.style.width = `${cyclePct}%`;
    const cycleVal = el("val-cycle");
    if (cycleVal) cycleVal.textContent = s.cyclesLeft.toFixed(1);
    el("meter-cycle")?.classList.toggle("is-low", s.cyclesLeft <= 2.5);

    const hullBar = el("bar-hull");
    if (hullBar) hullBar.style.width = `${hullPct}%`;
    const hullVal = el("val-hull");
    if (hullVal) hullVal.textContent = `${hullPct}%`;
    el("meter-hull")?.classList.toggle("is-low", hullPct <= 30);

    const dataVal = el("val-data");
    if (dataVal) dataVal.textContent = s.dataScore.toLocaleString();

    const sitesVal = el("val-sites");
    if (sitesVal) sitesVal.textContent = `${counts.resolved}/${counts.totalSites}`;

    const modeBadge = el("hud-mode-badge");
    if (modeBadge) {
      if (s.surface && (s.screen === "surface" || s.returnScreen === "surface")) {
        modeBadge.textContent = `SURFACE · ${s.surface.body.name.toUpperCase()}`;
        modeBadge.className = "mode-badge is-surface";
      } else {
        modeBadge.textContent = `ORBIT · SECTOR-${s.seed}`;
        modeBadge.className = "mode-badge";
      }
    }

    const upKey = Array.from(s.upgrades).sort().join(",");
    if (upKey !== this.lastUpgradeKey) {
      this.lastUpgradeKey = upKey;
      const tray = el("upgrade-chips");
      if (tray) {
        if (s.upgrades.size === 0) {
          tray.innerHTML = `<span class="chip chip-empty">No modules fitted</span>`;
        } else {
          tray.innerHTML = Array.from(s.upgrades)
            .map((id) => {
              const u = UPGRADE_CATALOG[id];
              return `<span class="chip" style="border-color:${u.accent};color:${u.accent}" title="${u.short}">${u.label}</span>`;
            })
            .join("");
        }
      }
    }
  }

  _updateToast() {
    const box = el("hud-toast");
    if (!box) return;
    if (this.state.toast && this.state.screen !== "discovery") {
      box.hidden = false;
      box.textContent = this.state.toast.text;
      box.dataset.tone = this.state.toast.tone;
    } else {
      box.hidden = true;
    }
  }

  _updateOrbitControls() {
    const s = this.state;
    const scanBtn = el("btn-scan");
    if (scanBtn) {
      const ready = s.scanner.cooldown <= 0.02;
      scanBtn.disabled = !ready;
      scanBtn.textContent = ready
        ? "PULSE LIDAR [SPACE]"
        : `RECHARGING ${s.scanner.cooldown.toFixed(1)}s`;
    }

    const speedEl = el("val-speed");
    if (speedEl) {
      const spd = Math.round(Math.hypot(s.ship.vx, s.ship.vy));
      speedEl.textContent = `${spd} m/s`;
    }

    const actBtn = el("btn-context-action");
    const action = s.getNearbyAction();
    if (actBtn) {
      if (action) {
        actBtn.hidden = false;
        actBtn.textContent = `[${action.key}] ${action.label.toUpperCase()}`;
        actBtn.dataset.tone = action.tone;
      } else {
        actBtn.hidden = true;
      }
    }

    const beaconBtn = el("btn-beacon-end");
    if (beaconBtn) {
      beaconBtn.hidden = !(s.ship.fuel <= 0.1 && action?.kind !== "extract" && action?.kind !== "refuel");
    }
  }

  _updateFieldLog(force) {
    const s = this.state;
    if (!force && s.logVersion === this.lastLogVersion) return;
    this.lastLogVersion = s.logVersion;

    const list = el("field-log-list");
    const countEl = el("field-log-count");
    const counts = s.getSurveyCounts();
    if (countEl) {
      countEl.textContent = `${counts.resolved}/${counts.totalSites} SITES · ${counts.samplesDone}/${counts.samplesTotal} CORES`;
    }
    if (!list) return;

    if (s.log.length === 0) {
      list.innerHTML = `
        <div class="log-empty">
          <div class="log-empty-title">Log Awaiting First Scan</div>
          <p>Burn toward Cinder-V or Vespera. Pulse <strong>Space</strong> to echo nearby sites and hold orbit to lock on.</p>
          <p class="log-empty-tip">Land on Cinder-V, Glacies-9, or Verdant-K with <strong>E</strong> to drill core samples.</p>
        </div>`;
      return;
    }

    list.innerHTML = s.log
      .slice(0, 7)
      .map(
        (entry) => `
      <article class="log-entry ${entry.kind === "sample" ? "is-sample" : ""}">
        <div class="log-icon">${getSpecimenSvg(entry.icon)}</div>
        <div class="log-body">
          <div class="log-head">
            <span class="log-code">${entry.code} · ${entry.siteName}</span>
            <span class="log-pts">+${entry.data}</span>
          </div>
          <div class="log-title">${entry.title}</div>
          <div class="log-detail">${entry.detail}</div>
        </div>
      </article>`
      )
      .join("");
  }

  _updateSurfaceHud() {
    const surf = this.state.surface;
    if (!surf) return;
    const done = surf.sites.filter((x) => x.collected).length;
    const total = surf.sites.length;

    const planetEl = el("surf-planet-name");
    if (planetEl) planetEl.textContent = `${surf.body.name.toUpperCase()} · MOTH-6 ROVER`;

    const samplesEl = el("surf-samples");
    if (samplesEl) samplesEl.textContent = `CORES ${done}/${total}`;

    const battEl = el("surf-battery");
    if (battEl) battEl.textContent = `JETS ${Math.round(surf.rover.battery)}%`;

    const inRange = surf.sites.find((x) => !x.collected && Math.abs(surf.rover.x - x.x) < 125);
    const drillBtn = el("btn-surface-drill");
    if (drillBtn) {
      if (inRange) {
        const pct = Math.round(inRange.drillProgress * 100);
        drillBtn.disabled = false;
        drillBtn.textContent = pct > 0
          ? `DRILLING ${pct}% [SPACE]`
          : `HOLD TO DRILL: ${inRange.title.toUpperCase()} [SPACE]`;
      } else {
        drillBtn.disabled = true;
        drillBtn.textContent = done === total
          ? "ALL CORES COLLECTED · LAUNCH [L]"
          : "DRIVE NEAR ANOMALY TO DRILL";
      }
    }
  }

  _updateDiscoveryModal(force) {
    const pending = this.state.pendingDiscovery;
    if (!pending) return;
    const { body } = pending;
    if (!force && this.lastDiscoveryId === body.id) return;
    this.lastDiscoveryId = body.id;

    el("disc-icon").innerHTML = getSpecimenSvg(body.specimenIcon);
    el("disc-code").textContent = `${body.code} · ${body.name.toUpperCase()} · ${body.zone}`;
    el("disc-title").textContent = body.specimenTitle;
    el("disc-lore").textContent = body.lore;

    body.choices.forEach((ch, idx) => {
      const btn = el(`btn-choice-${idx}`);
      if (!btn) return;
      btn.querySelector(".choice-label").textContent = ch.label;
      btn.querySelector(".choice-effect").textContent = ch.effect;
    });

    const note = el("disc-surface-note");
    if (note) {
      if (body.landable && !pending.fromSurface) {
        note.hidden = false;
        note.textContent = `Landable biome detected: press E near ${body.name} after logging to deploy MOTH-6 rover.`;
      } else {
        note.hidden = true;
      }
    }
  }

  _renderDebrief() {
    const sum = this.state.lastSummary || this.state.getFinalSummary();
    el("debrief-status-tag").textContent = sum.dockedSafe
      ? "EXPEDITION ARCHIVED · SAFE EXTRACTION"
      : "EXPEDITION TERMINATED · DRIFT RECOVERY";
    el("debrief-status-tag").classList.toggle("is-safe", sum.dockedSafe);
    el("debrief-reason").textContent = sum.reasonText;
    el("debrief-grade").textContent = sum.grade;
    el("debrief-rank").textContent = sum.rankTitle;
    el("debrief-total").textContent = sum.totalScore.toLocaleString();

    el("debrief-base").textContent = `${sum.baseData.toLocaleString()} DATA`;
    el("debrief-bonus").textContent = sum.dockedSafe
      ? `+${sum.safeBonus.toLocaleString()} (+25%)`
      : "0 (NO DOCK)";
    el("debrief-fuel-bonus").textContent = sum.dockedSafe
      ? `+${sum.fuelBonus.toLocaleString()}`
      : "0";

    el("stat-sites").textContent = `${sum.counts.resolved}/${sum.counts.totalSites}`;
    el("stat-cores").textContent = `${sum.counts.samplesDone}/${sum.counts.samplesTotal}`;
    el("stat-fuel").textContent = `${sum.fuelLeft}%`;
    el("stat-cycles").textContent = `${sum.cyclesLeft}`;
    el("stat-dist").textContent = `${sum.distanceUnits}u`;
    el("stat-hull").textContent = `${sum.hullLeft}%`;

    const upWrap = el("debrief-upgrades");
    if (upWrap) {
      upWrap.innerHTML = sum.upgrades.length
        ? sum.upgrades
            .map((u) => `<span class="chip" style="border-color:${u.accent};color:${u.accent}">${u.label}</span>`)
            .join("")
        : `<span class="chip chip-empty">Standard hull configuration</span>`;
    }

    const grid = el("debrief-catalog");
    if (grid) {
      grid.innerHTML = sum.allSites
        .map((b) => {
          const surfTotal = b.surfaceSites?.length || 0;
          const surfDone = b.surfaceCollected?.filter(Boolean).length || 0;
          const status = b.resolved
            ? (b.chosenLabel || "Logged")
            : b.revealed
              ? "Uncharted"
              : "Hidden signal";
          const surfTag = surfTotal > 0 ? ` · ${surfDone}/${surfTotal} cores` : "";
          return `
            <div class="catalog-card ${b.resolved ? "is-done" : ""}">
              <div class="catalog-icon">${getSpecimenSvg(b.specimenIcon)}</div>
              <div class="catalog-info">
                <div class="catalog-name">${b.name} <span>${b.code}</span></div>
                <div class="catalog-spec">${b.resolved ? b.specimenTitle : b.tagline}</div>
                <div class="catalog-meta">${status}${surfTag}</div>
              </div>
            </div>`;
        })
        .join("");
    }

    if (this.debriefMapCtx) {
      renderStarChart(this.debriefMapCtx, 310, this.state, true);
    }
  }
}
