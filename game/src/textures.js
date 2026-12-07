/**
 * Offscreen procedural pixel-shader baker for 3D-lit planetary spheres,
 * flaring star granulation, and a painted deep-space nebula backdrop.
 * Uses seeded 2D fBM noise and Lambertian + Fresnel rim shading (100% offline).
 */

import { clamp, fbm2D, hash2D } from "./rng.js";

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k
  ];
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Bakes a 3D sphere texture with sunlight angle fixed at normalized (lx, ly, lz);
 * caller rotates the sprite toward Sol-Pelagis so lighting always faces the star.
 */
function bakePlanetSphere(body, seed) {
  const pad = Math.ceil(body.radius * 0.42);
  const size = (body.radius + pad) * 2;
  const cx = size / 2;
  const cy = size / 2;
  const r = body.radius;

  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;

  // Sun comes from -X (left in sprite local space), slightly forward (+Z)
  const lx = -0.84;
  const ly = -0.22;
  const lz = 0.49;

  const p = body.palette || {};
  const cBase = hexToRgb(p.base || "#334d68");
  const cMid = hexToRgb(p.mid || "#6d8aa6");
  const cHigh = hexToRgb(p.high || "#dce8f2");
  const cAtmo = hexToRgb(p.atmo || "#7ec8e3");
  const cAccent = hexToRgb(p.vein || p.crack || p.forest || p.band || "#e8b857");

  const bSeed = seed * 17 + body.id.charCodeAt(0) * 131 + body.id.charCodeAt(1) * 41;

  for (let py = 0; py < size; py++) {
    const dy = (py - cy) / r;
    for (let px = 0; px < size; px++) {
      const dx = (px - cx) / r;
      const dist2 = dx * dx + dy * dy;
      const idx = (py * size + px) * 4;

      if (dist2 > 1.0) {
        // Soft atmospheric Rayleigh scatter halo on sunlit side
        const dist = Math.sqrt(dist2);
        if (dist < 1.38) {
          const halo = Math.pow(1 - (dist - 1) / 0.38, 2.5);
          const sunBias = clamp((-dx * 0.8 + -dy * 0.2) * 0.55 + 0.55, 0.14, 1.0);
          d[idx] = cAtmo[0];
          d[idx + 1] = cAtmo[1];
          d[idx + 2] = cAtmo[2];
          d[idx + 3] = Math.round(halo * sunBias * 145);
        }
        continue;
      }

      const dz = Math.sqrt(Math.max(0, 1 - dist2));
      // Spherical projection coordinates for convincing wrap distortion
      const u = Math.atan2(dx, dz) * 1.45 + 3.0;
      const v = Math.asin(clamp(dy, -1, 1)) * 1.55 + 3.0;

      let col = cBase;
      let emissive = 0;
      let specBoost = 0;

      if (body.kind === "volcanic") {
        const n = fbm2D(u * 1.9, v * 1.9, bSeed, 4);
        const ridge = Math.abs(fbm2D(u * 3.1 + 4, v * 3.1 - 2, bSeed + 55, 4) - 0.5) * 2;
        const crater = fbm2D(u * 5.2, v * 5.2, bSeed + 99, 3);
        col = mixRgb(cBase, cMid, clamp(n * 1.35, 0, 1));
        col = mixRgb(col, cHigh, clamp((crater - 0.52) * 2.1, 0, 1));
        if (ridge < 0.12) {
          const lava = Math.pow(1 - ridge / 0.12, 1.8);
          col = mixRgb(col, cAccent, lava * 0.95);
          emissive = lava * 0.92;
        }
      } else if (body.kind === "ringed") {
        const swirl = fbm2D(u * 1.6, v * 2.2, bSeed, 4) * 0.52;
        const bandVal = Math.sin((v * 5.6) + swirl * 3.6) * 0.5 + 0.5;
        const fine = fbm2D(u * 3.5 + swirl, v * 9.0, bSeed + 19, 3);
        col = mixRgb(cBase, cMid, clamp(bandVal * 1.15, 0, 1));
        col = mixRgb(col, cHigh, clamp((bandVal - 0.58) * 2.1 + (fine - 0.5) * 0.35, 0, 1));
        col = mixRgb(col, cAccent, clamp((0.35 - bandVal) * 1.6 * fine, 0, 0.72));
        // Subtle storm oval near southern hemisphere
        const sx = (dx + 0.22) * 2.6;
        const sy = (dy - 0.26) * 5.2;
        const sd = sx * sx + sy * sy;
        if (sd < 0.32) {
          col = mixRgb(col, [242, 186, 128], (1 - sd / 0.32) * 0.75);
        }
      } else if (body.kind === "cryo") {
        const sheet = fbm2D(u * 2.1, v * 2.1, bSeed, 4);
        const crackA = Math.abs(fbm2D(u * 3.8 + 1.5, v * 3.8, bSeed + 71, 4) - 0.5) * 2;
        const crackB = Math.abs(fbm2D(u * 2.4 - 3.0, v * 5.1, bSeed + 141, 3) - 0.5) * 2;
        const crack = Math.min(crackA, crackB);
        col = mixRgb(cBase, cMid, clamp(sheet * 1.15, 0, 1));
        col = mixRgb(col, cHigh, clamp((sheet - 0.38) * 1.85, 0, 1));
        if (crack < 0.09) {
          const glow = Math.pow(1 - crack / 0.09, 1.5);
          col = mixRgb(col, cAccent, glow * 0.85);
          emissive = glow * 0.45;
        }
        specBoost = 0.22;
      } else if (body.kind === "canyon") {
        const cont = fbm2D(u * 1.8, v * 1.8, bSeed, 4);
        const terrace = Math.floor(cont * 6) / 6;
        const detail = fbm2D(u * 4.5, v * 4.5, bSeed + 33, 3);
        const clouds = fbm2D(u * 2.7 + 7.2, v * 2.3 - 4.1, bSeed + 203, 4);
        if (cont < 0.44) {
          col = mixRgb(cBase, [46, 108, 102], cont / 0.44);
          specBoost = 0.16;
        } else {
          col = mixRgb(cMid, cHigh, clamp((terrace - 0.44) * 2.2 + (detail - 0.5) * 0.25, 0, 1));
          if (cont > 0.47 && cont < 0.62 && detail > 0.45) {
            col = mixRgb(col, cAccent, 0.58);
          }
        }
        if (clouds > 0.61) {
          col = mixRgb(col, [245, 240, 224], clamp((clouds - 0.61) * 3.1, 0, 0.72));
        }
      }

      // Lambertian diffuse + soft terminator + night-side ambient + Fresnel rim
      const ndotl = dx * lx + dy * ly + dz * lz;
      const diffuse = clamp(ndotl * 1.15 + 0.14, 0, 1);
      const shade = 0.11 + Math.pow(diffuse, 0.82) * 0.92;
      const rim = Math.pow(1 - dz, 2.7) * clamp(ndotl + 0.52, 0.08, 1.0);
      const spec = specBoost > 0
        ? Math.pow(clamp(dx * -0.45 + dy * -0.14 + dz * 0.88, 0, 1), 16) * specBoost * diffuse
        : 0;

      const lit = [
        col[0] * Math.max(shade, emissive) + cAtmo[0] * rim * 0.78 + 255 * spec,
        col[1] * Math.max(shade, emissive) + cAtmo[1] * rim * 0.78 + 248 * spec,
        col[2] * Math.max(shade, emissive) + cAtmo[2] * rim * 0.78 + 230 * spec
      ];

      // Smooth 1px edge antialias
      const edgeAlpha = clamp((1 - Math.sqrt(dist2)) * r * 1.6, 0, 1);
      d[idx] = clamp(Math.round(lit[0]), 0, 255);
      d[idx + 1] = clamp(Math.round(lit[1]), 0, 255);
      d[idx + 2] = clamp(Math.round(lit[2]), 0, 255);
      d[idx + 3] = Math.round(edgeAlpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Bakes the glowing amber-gold star photosphere (SOL-PELAGIS) with cellular granulation.
 */
function bakeStarSprite(radius, seed) {
  const pad = Math.round(radius * 0.55);
  const size = (radius + pad) * 2;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let py = 0; py < size; py++) {
    const dy = (py - cy) / radius;
    for (let px = 0; px < size; px++) {
      const dx = (px - cx) / radius;
      const dist2 = dx * dx + dy * dy;
      const idx = (py * size + px) * 4;
      const dist = Math.sqrt(dist2);

      if (dist2 > 1.0) {
        if (dist < 1.54) {
          const glow = Math.pow(1 - (dist - 1) / 0.54, 2.3);
          const ray = 0.88 + 0.12 * Math.sin(Math.atan2(dy, dx) * 11 + seed);
          d[idx] = 248;
          d[idx + 1] = Math.round(145 + glow * 75);
          d[idx + 2] = Math.round(52 + glow * 62);
          d[idx + 3] = Math.round(glow * ray * 205);
        }
        continue;
      }

      const dz = Math.sqrt(Math.max(0, 1 - dist2));
      const u = Math.atan2(dx, dz) * 2.2 + 5;
      const v = Math.asin(clamp(dy, -1, 1)) * 2.2 + 5;
      const gran = fbm2D(u * 2.8, v * 2.8, seed + 404, 4);
      const flare = fbm2D(u * 5.6 + 2, v * 5.6 - 1, seed + 707, 3);
      const limb = Math.pow(dz, 0.42);
      const heat = clamp(limb * 0.72 + gran * 0.36 + (flare - 0.5) * 0.24, 0, 1);

      let col = mixRgb([198, 64, 28], [244, 168, 58], clamp(heat * 1.4, 0, 1));
      col = mixRgb(col, [255, 246, 212], clamp((heat - 0.52) * 2.1, 0, 1));

      d[idx] = clamp(Math.round(col[0]), 0, 255);
      d[idx + 1] = clamp(Math.round(col[1]), 0, 255);
      d[idx + 2] = clamp(Math.round(col[2]), 0, 255);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Bakes a rich watercolor/celestial-atlas nebula layer once at 640x400 (upscaled smoothly).
 */
function bakeNebulaBackdrop(seed) {
  const w = 640;
  const h = 400;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const d = img.data;

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const idx = (y * w + x) * 4;
      const n1 = fbm2D(nx * 3.1, ny * 2.4, seed + 11, 4);
      const n2 = fbm2D(nx * 5.4 + n1 * 0.9, ny * 4.2 - n1 * 0.7, seed + 29, 3);
      const band = Math.exp(-Math.pow((ny - 0.52 + (nx - 0.48) * 0.32) * 3.1, 2));
      const grain = (hash2D(x, y, seed + 91) - 0.5) * 5;

      // Deep midnight indigo-slate base with subtle dusty teal and warm amber wisps
      const r = 8 + band * n1 * 38 + Math.max(0, n2 - 0.55) * 54 + grain;
      const g = 13 + band * n1 * 28 + Math.max(0, n1 - 0.45) * 34 + grain;
      const b = 24 + band * (1 - n2 * 0.35) * 36 + n1 * 24 + grain;

      d[idx] = clamp(Math.round(r), 0, 255);
      d[idx + 1] = clamp(Math.round(g), 0, 255);
      d[idx + 2] = clamp(Math.round(b), 0, 255);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function bakeTextureAtlas(bodies, starRadius, seed) {
  const planets = new Map();
  for (const body of bodies) {
    if (body.kind === "volcanic" || body.kind === "ringed" || body.kind === "cryo" || body.kind === "canyon") {
      planets.set(body.id, bakePlanetSphere(body, seed));
    }
  }
  const star = bakeStarSprite(starRadius, seed);
  const nebula = bakeNebulaBackdrop(seed);
  return { planets, star, nebula };
}
