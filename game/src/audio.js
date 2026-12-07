/**
 * Procedural Web Audio synthesizer for PELAGIS DRIFT.
 * Generates zero-asset tactile sounds: filtered thruster hum, harmonic LIDAR
 * ping and echo, rover laser shimmer, hydrogen scoop chimes, impact thuds,
 * discovery chords, and safe-extraction fanfare. Unlocks cleanly on user input.
 */

export class ExpeditionAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrusterGain = null;
    this.thrusterFilter = null;
    this.drillGain = null;
    this.drillOsc = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this._initContinuousBeds();
    } catch {
      this.ctx = null;
    }
  }

  _initContinuousBeds() {
    const ctx = this.ctx;
    if (!ctx) return;

    // Looping pink-ish noise buffer for soft rocket/RCS bed
    const len = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.96 * b0 + white * 0.04;
      b1 = 0.82 * b1 + white * 0.18;
      data[i] = (b0 + b1) * 0.6;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 180;
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.thrusterFilter = filter;
    this.thrusterGain = gain;

    // Continuous rover core survey laser shimmer
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = 260;

    const dGain = ctx.createGain();
    dGain.gain.value = 0.0001;

    osc.connect(dGain);
    dGain.connect(ctx.destination);
    osc.start();

    this.drillOsc = osc;
    this.drillGain = dGain;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.setContinuous(false, false, false);
    }
    return this.muted;
  }

  setContinuous(thrusting, braking, drilling) {
    const ctx = this.ctx;
    if (!ctx || !this.thrusterGain || !this.drillGain) return;
    const now = ctx.currentTime;

    const active = !this.muted && (thrusting || braking);
    const targetThrust = active ? (thrusting ? 0.095 : 0.045) : 0.0001;
    const targetFreq = thrusting ? 230 : 480;
    this.thrusterGain.gain.setTargetAtTime(targetThrust, now, 0.06);
    this.thrusterFilter.frequency.setTargetAtTime(targetFreq, now, 0.06);

    const targetDrill = !this.muted && drilling ? 0.06 : 0.0001;
    this.drillGain.gain.setTargetAtTime(targetDrill, now, 0.04);
    if (drilling) {
      const wobble = 255 + Math.sin(now * 26) * 28;
      this.drillOsc.frequency.setTargetAtTime(wobble, now, 0.03);
    }
  }

  playScanPing() {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.55);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  playEcho(isHidden = false) {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = isHidden ? [784, 1046.5, 1318.5] : [880, 1174.6];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(isHidden ? 0.095 : 0.055, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.38);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  playScoop() {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.25);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  playImpact() {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playDiscovery() {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((freq, idx) => {
      const t = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.72);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  playSampleCollected() {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [440, 659.25, 880].forEach((freq, idx) => {
      const t = now + idx * 0.06;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  playTransition() {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.22);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.07, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.3);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playExtraction(safe) {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const chord = safe ? [293.66, 440, 587.33, 739.99, 880] : [261.63, 293.66, 220];
    chord.forEach((freq, idx) => {
      const t = now + idx * 0.095;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.0);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.05);
    });
  }
}
