/**
 * Star system cartography, celestial site definitions, branching discoveries,
 * rover surface biomes, and original SVG specimen seals for PELAGIS DRIFT.
 */

import { createRng } from "./rng.js";

export const SYSTEM_CONFIG = {
  starName: "SOL-PELAGIS",
  starRadius: 112,
  starGravity: 92000,
  worldRadius: 2100,
  rings: [
    { id: "inner", label: "INNER AMBER RING", radius: 560, color: "rgba(232, 184, 87, 0.22)" },
    { id: "belt", label: "MID CRYO BELT", radius: 1120, color: "rgba(63, 210, 199, 0.22)" },
    { id: "outer", label: "OUTER DRIFT RIM", radius: 1720, color: "rgba(228, 107, 72, 0.24)" }
  ],
  maxFuel: 100,
  maxHull: 100,
  totalCycles: 12.0,
  secondsPerCycle: 18
};

export const UPGRADE_CATALOG = {
  keplerNozzle: {
    id: "keplerNozzle",
    label: "KEPLER NOZZLE",
    short: "-25% FUEL BURN",
    accent: "#e8b857"
  },
  aetherScoop: {
    id: "aetherScoop",
    label: "AETHER SCOOP",
    short: "+50% COMET & SLING FUEL",
    accent: "#3fd2c7"
  },
  deepPulse: {
    id: "deepPulse",
    label: "HARMONIC ARRAY",
    short: "+45% SCAN RANGE",
    accent: "#72d6ff"
  },
  hullPlating: {
    id: "hullPlating",
    label: "BASALT PLATING",
    short: "-40% IMPACT DAMAGE",
    accent: "#e46b48"
  }
};

export const SITE_BLUEPRINTS = [
  {
    id: "orrery",
    name: "Orrery Relay",
    code: "STN-00",
    kind: "station",
    zone: "INNER RING",
    orbitRadius: 340,
    baseAngle: -2.42,
    orbitSpeed: 0.004,
    radius: 30,
    gravity: 0,
    scanRadius: 115,
    landable: false,
    hidden: false,
    value: 0,
    tagline: "Home Dock & Extraction Beacon",
    summary: "Return here before Cycle 0.0 to bank your Field Log with a +25% Safe Extraction bonus."
  },
  {
    id: "cinder",
    name: "Cinder-V",
    code: "PLT-01",
    kind: "volcanic",
    zone: "INNER RING",
    orbitRadius: 495,
    baseAngle: -0.78,
    orbitSpeed: 0.0085,
    radius: 44,
    gravity: 24000,
    scanRadius: 145,
    landable: true,
    hidden: false,
    value: 200,
    palette: {
      base: "#4c2b23",
      mid: "#7d3d29",
      high: "#b56a41",
      vein: "#ff9e43",
      atmo: "#e46b48",
      skyTop: "#160c0f",
      skyMid: "#4a1e1a",
      skyLow: "#c45b33",
      groundTop: "#5e2f23",
      groundMid: "#361a15",
      groundDeep: "#1b0d0b",
      hazard: "#ff7d2c",
      crystal: "#ffcf66"
    },
    tagline: "Volcanic Basalt Forge",
    specimenTitle: "Solar Condenser Coil",
    specimenIcon: "coil",
    lore: "Magma vents power an ancient brass condenser humming in tune with Sol-Pelagis.",
    choices: [
      {
        id: "siphon",
        label: "Siphon Thermal Cells",
        effect: "+30 Fuel · +200 Data",
        fuel: 30,
        hull: 0,
        cycles: 0,
        data: 200,
        upgrade: null,
        revealId: null
      },
      {
        id: "kepler",
        label: "Fit Kepler Nozzle",
        effect: "-25% Fuel Burn · +260 Data",
        fuel: 8,
        hull: 0,
        cycles: -0.3,
        data: 260,
        upgrade: "keplerNozzle",
        revealId: null
      }
    ],
    surfaceSites: [
      { x: 0.27, title: "Basalt Core Sample", data: 90, fuel: 10, kind: "vent" },
      { x: 0.56, title: "Ignited Brass Relay", data: 120, fuel: 8, kind: "monolith" },
      { x: 0.81, title: "Obsidian Glass Geode", data: 100, fuel: 12, kind: "crystal" }
    ]
  },
  {
    id: "vespera",
    name: "Vespera",
    code: "GAS-02",
    kind: "ringed",
    zone: "INNER-MID",
    orbitRadius: 745,
    baseAngle: -0.14,
    orbitSpeed: 0.0055,
    radius: 68,
    gravity: 48000,
    scanRadius: 195,
    landable: false,
    hasRings: true,
    ringTilt: -0.34,
    ringInner: 92,
    ringOuter: 158,
    hidden: false,
    value: 260,
    palette: {
      base: "#334d68",
      mid: "#c9965b",
      high: "#ecd2a4",
      band: "#6c4f44",
      atmo: "#88c2d8",
      ringA: "#e6cfa4",
      ringB: "#8ea8bc"
    },
    tagline: "Ringed Ochre Giant",
    specimenTitle: "Tide-Arch Shepherd Buoy",
    specimenIcon: "ring",
    lore: "Hidden inside Vespera's shadowed ring gap drifts a buoy riding magnetic gravity tides.",
    choices: [
      {
        id: "scoop",
        label: "Mount Aether Scoop",
        effect: "+50% Comet & Slingshot Fuel · +280 Data",
        fuel: 14,
        hull: 0,
        cycles: 0,
        data: 280,
        upgrade: "aetherScoop",
        revealId: null
      },
      {
        id: "skim",
        label: "Skim Ring Hydrogen",
        effect: "+34 Fuel · +220 Data · -6 Hull",
        fuel: 34,
        hull: -6,
        cycles: 0,
        data: 220,
        upgrade: null,
        revealId: null
      }
    ]
  },
  {
    id: "glacies",
    name: "Glacies-9",
    code: "ICE-03",
    kind: "cryo",
    zone: "MID BELT",
    orbitRadius: 1030,
    baseAngle: 0.48,
    orbitSpeed: 0.0044,
    radius: 50,
    gravity: 27000,
    scanRadius: 155,
    landable: true,
    hasGeysers: true,
    hidden: false,
    value: 340,
    palette: {
      base: "#214e5d",
      mid: "#5c9dae",
      high: "#e2f3f5",
      crack: "#5ef2e6",
      atmo: "#3fd2c7",
      skyTop: "#06131f",
      skyMid: "#113148",
      skyLow: "#3c8598",
      groundTop: "#cbe8ec",
      groundMid: "#4d8696",
      groundDeep: "#183645",
      hazard: "#5ef2e6",
      crystal: "#e8b857"
    },
    tagline: "Fractured Cryo-Ocean Moon",
    specimenTitle: "Cryo-Obelisk Beta",
    specimenIcon: "crystal",
    lore: "Nitrogen geysers vent harmonic pulses from a warm saltwater sea beneath translucent ice.",
    choices: [
      {
        id: "isotopes",
        label: "Siphon Ice Isotopes",
        effect: "+30 Fuel · +15 Hull Patch · +310 Data",
        fuel: 30,
        hull: 15,
        cycles: 0,
        data: 310,
        upgrade: null,
        revealId: null
      },
      {
        id: "triangulate",
        label: "Triangulate Deep Signal",
        effect: "Reveals Aurelia Vault · +410 Data",
        fuel: 6,
        hull: 0,
        cycles: -0.2,
        data: 410,
        upgrade: "deepPulse",
        revealId: "aurelia"
      }
    ],
    surfaceSites: [
      { x: 0.25, title: "Nitrogen Plume Spore", data: 120, fuel: 10, kind: "vent" },
      { x: 0.54, title: "Cryo-Obelisk Core", data: 170, fuel: 12, kind: "monolith" },
      { x: 0.80, title: "Sub-Glacial Amber Shard", data: 140, fuel: 10, kind: "crystal" }
    ]
  },
  {
    id: "archivist",
    name: "Archivist-II",
    code: "DRL-04",
    kind: "derelict",
    zone: "MID BELT",
    orbitRadius: 1185,
    baseAngle: -1.42,
    orbitSpeed: 0.0036,
    radius: 32,
    gravity: 0,
    scanRadius: 145,
    landable: false,
    hidden: false,
    value: 390,
    palette: {
      base: "#a68544",
      high: "#f2dfab",
      atmo: "#e8b857"
    },
    tagline: "Drifting Survey Wreckage",
    specimenTitle: "Star-Log Tape Reel #09",
    specimenIcon: "reel",
    lore: "A century-old cartography probe still broadcasting encrypted bearings to the outer rim.",
    choices: [
      {
        id: "decode",
        label: "Decode Vault Bearings",
        effect: "Reveals Aurelia Vault · +450 Data",
        fuel: 10,
        hull: 0,
        cycles: 0,
        data: 450,
        upgrade: null,
        revealId: "aurelia"
      },
      {
        id: "salvage",
        label: "Salvage Hull & Reserves",
        effect: "+26 Fuel · +25 Hull · Basalt Plating",
        fuel: 26,
        hull: 25,
        cycles: 0,
        data: 300,
        upgrade: "hullPlating",
        revealId: null
      }
    ]
  },
  {
    id: "verdant",
    name: "Verdant-K",
    code: "BIO-05",
    kind: "canyon",
    zone: "OUTER RIM",
    orbitRadius: 1510,
    baseAngle: 2.18,
    orbitSpeed: 0.0028,
    radius: 54,
    gravity: 31000,
    scanRadius: 165,
    landable: true,
    hasMoon: true,
    hidden: false,
    value: 490,
    palette: {
      base: "#284d40",
      mid: "#a56445",
      high: "#d9b07c",
      forest: "#3c8b6d",
      atmo: "#6dc79e",
      skyTop: "#0a171c",
      skyMid: "#1e4548",
      skyLow: "#c49464",
      groundTop: "#b8744e",
      groundMid: "#5b3b2d",
      groundDeep: "#241914",
      hazard: "#7de6b3",
      crystal: "#f2d06b"
    },
    tagline: "Terraced Lichen Canyon World",
    specimenTitle: "Fossilized Compass Fern",
    specimenIcon: "spire",
    lore: "Copper-rich plateaus shelter bioluminescent moss growing along ancient surveyor trenches.",
    choices: [
      {
        id: "catalog",
        label: "Archive Bio-Spire Map",
        effect: "+560 Data · +1.0 Solar Cycle Time",
        fuel: 8,
        hull: 0,
        cycles: 1.0,
        data: 560,
        upgrade: null,
        revealId: "aurelia"
      },
      {
        id: "harvest",
        label: "Refine Bio-Distillate",
        effect: "+38 Fuel · +390 Data",
        fuel: 38,
        hull: 10,
        cycles: 0,
        data: 390,
        upgrade: null,
        revealId: null
      }
    ],
    surfaceSites: [
      { x: 0.24, title: "Copper Lichen Mat", data: 160, fuel: 12, kind: "crystal" },
      { x: 0.52, title: "Surveyor's Sundial", data: 210, fuel: 10, kind: "monolith" },
      { x: 0.79, title: "Spore Chimney Vent", data: 180, fuel: 14, kind: "vent" }
    ]
  },
  {
    id: "aurelia",
    name: "Aurelia Vault",
    code: "ANM-06",
    kind: "vault",
    zone: "OUTER RIM",
    orbitRadius: 1765,
    baseAngle: 1.14,
    orbitSpeed: 0.0021,
    radius: 46,
    gravity: 36000,
    scanRadius: 185,
    landable: false,
    hidden: true,
    value: 780,
    palette: {
      base: "#241c33",
      mid: "#7d55a0",
      high: "#f4cf72",
      atmo: "#f0c259"
    },
    tagline: "Hidden Deep-Rim Megastructure",
    specimenTitle: "The Golden Pelagis Plate",
    specimenIcon: "vault",
    lore: "Three counter-rotating brass astrolabe rings guard a star chart of a neighboring galaxy.",
    choices: [
      {
        id: "record",
        label: "Transcribe Full Star Plate",
        effect: "+880 Data · Master Discovery",
        fuel: 18,
        hull: 0,
        cycles: 0.5,
        data: 880,
        upgrade: null,
        revealId: null
      },
      {
        id: "overdrive",
        label: "Tap Vault Capacitor",
        effect: "+55 Fuel · +650 Data · Safe Return Boost",
        fuel: 55,
        hull: 20,
        cycles: 1.2,
        data: 650,
        upgrade: null,
        revealId: null
      }
    ]
  }
];

export function createSystemEntities(seed) {
  const rng = createRng(seed);
  const angleOffset = (seed % 7) * 0.14;

  const bodies = SITE_BLUEPRINTS.map((bp) => {
    const angle = bp.baseAngle + (bp.id === "orrery" ? 0 : angleOffset);
    return {
      ...bp,
      angle,
      x: Math.cos(angle) * bp.orbitRadius,
      y: Math.sin(angle) * bp.orbitRadius,
      revealed: !bp.hidden,
      pingGlow: 0,
      scanProgress: bp.id === "orrery" ? 1 : 0,
      scanned: bp.id === "orrery",
      resolved: bp.id === "orrery",
      chosenLabel: null,
      surfaceCollected: bp.surfaceSites ? bp.surfaceSites.map(() => false) : []
    };
  });

  // Asteroid rift cluster in the mid belt (1080-1310 radius)
  const asteroids = [];
  for (let i = 0; i < 48; i++) {
    const a = rng() * Math.PI * 2;
    const r = 870 + rng() * 510;
    const size = 6 + rng() * 14;
    const verts = [];
    const sides = 7 + Math.floor(rng() * 3);
    for (let s = 0; s < sides; s++) {
      const va = (s / sides) * Math.PI * 2;
      const vr = size * (0.72 + rng() * 0.42);
      verts.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr });
    }
    asteroids.push({
      id: i,
      angle: a,
      orbitRadius: r,
      orbitSpeed: (0.002 + rng() * 0.003) * (rng() > 0.15 ? 1 : -1),
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      rot: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 0.6,
      radius: size * 0.85,
      verts,
      rich: rng() < 0.24
    });
  }

  // Fuel-rich comets sweeping elliptical ribbons across inner-to-outer orbits
  const comets = [
    { id: "c1", a: 940, b: 640, tilt: 0.45, phase: 0.22, speed: 0.042, cooldown: 0, name: "Halcyon-1" },
    { id: "c2", a: 1480, b: 1020, tilt: -0.9, phase: 2.05, speed: 0.028, cooldown: 0, name: "Vesper-Tail" }
  ].map((cm) => {
    const px = Math.cos(cm.phase) * cm.a;
    const py = Math.sin(cm.phase) * cm.b;
    const ct = Math.cos(cm.tilt);
    const st = Math.sin(cm.tilt);
    return { ...cm, x: px * ct - py * st, y: px * st + py * ct, trail: [] };
  });

  // Parallax star layers (screen/world blended)
  const stars = [];
  const tints = ["#fffdf5", "#f6e4bc", "#cbe7f5", "#f8ccb5", "#d9ecff"];
  for (let i = 0; i < 340; i++) {
    stars.push({
      x: (rng() - 0.5) * 5200,
      y: (rng() - 0.5) * 5200,
      size: 0.7 + Math.pow(rng(), 2.6) * 2.4,
      alpha: 0.3 + rng() * 0.7,
      twinkle: rng() * Math.PI * 2,
      parallax: 0.18 + (i % 3) * 0.14,
      color: tints[i % tints.length]
    });
  }

  return { bodies, asteroids, comets, stars };
}

export function getSpecimenSvg(icon) {
  switch (icon) {
    case "coil":
      return `<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="11" fill="none" stroke="#ff9e43" stroke-width="2"/><path d="M9 18c0-6 10-2 10-8M9 10c0 6 10 2 10 8" fill="none" stroke="#f2ead7" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="14" r="2.5" fill="#ffcf66"/></svg>`;
    case "ring":
      return `<svg viewBox="0 0 28 28" aria-hidden="true"><ellipse cx="14" cy="14" rx="12" ry="4.5" transform="rotate(-22 14 14)" fill="none" stroke="#e6cfa4" stroke-width="2"/><circle cx="14" cy="14" r="6" fill="#5e87a1" stroke="#f2ead7" stroke-width="1.5"/></svg>`;
    case "crystal":
      return `<svg viewBox="0 0 28 28" aria-hidden="true"><polygon points="14,3 22,12 18,24 10,24 6,12" fill="#2b6e7d" stroke="#5ef2e6" stroke-width="2"/><line x1="14" y1="3" x2="14" y2="24" stroke="#e2f3f5" stroke-width="1.4"/></svg>`;
    case "reel":
      return `<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="10" fill="none" stroke="#e8b857" stroke-width="2"/><circle cx="14" cy="14" r="3.5" fill="#e8b857"/><line x1="14" y1="4" x2="14" y2="10" stroke="#f2ead7" stroke-width="2"/><line x1="6" y1="19" x2="11" y2="16" stroke="#f2ead7" stroke-width="2"/><line x1="22" y1="19" x2="17" y2="16" stroke="#f2ead7" stroke-width="2"/></svg>`;
    case "spire":
      return `<svg viewBox="0 0 28 28" aria-hidden="true"><polygon points="14,3 19,23 9,23" fill="#3c8b6d" stroke="#d9b07c" stroke-width="1.8"/><circle cx="14" cy="11" r="2.2" fill="#f2d06b"/><line x1="6" y1="23" x2="22" y2="23" stroke="#f2ead7" stroke-width="1.8"/></svg>`;
    case "vault":
      return `<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="11" fill="none" stroke="#f4cf72" stroke-width="1.8"/><circle cx="14" cy="14" r="7" fill="none" stroke="#a67be0" stroke-width="1.8"/><polygon points="14,6 18,14 14,22 10,14" fill="#f4cf72"/></svg>`;
    default:
      return `<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="9" fill="none" stroke="#3fd2c7" stroke-width="2"/><circle cx="14" cy="14" r="3" fill="#f2ead7"/></svg>`;
  }
}
