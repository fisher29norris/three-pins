// Turns a hole description into the height, surface and obstacles that both the
// physics and the graphics read. Metres. The hole runs along -z, x is to the right,
// and hole data is written as (x, d) with d = distance downrange = -z.
import { sstep, mix, noise, rng, clamp } from './dmath.js';

export const S = { ROUGH: 0, FAIRWAY: 1, GREEN: 2, FRINGE: 3, SAND: 4, WATER: 5, TEE: 6, DEEP: 7, OUT: 8 };
export const SURFACE_NAME = ['Rough', 'Fairway', 'Green', 'Fringe', 'Sand', 'Water', 'Tee', 'Deep rough', 'Out of bounds'];

const SCATTER = ['pine', 'round'];
function blob(e, x, d) {
  // Rounded, slightly wobbly ellipse. Negative inside, roughly metres outside.
  const c = e.cos ?? 1, s = e.sin ?? 0;
  const dx = x - e.x, dd = d - e.d;
  const u = (dx * c + dd * s) / e.rx, v = (-dx * s + dd * c) / e.rd;
  const q = Math.sqrt(u * u + v * v);
  const w = e.wob ? e.wob * noise(x / e.wobScale + e.x, d / e.wobScale, 11) : 0;
  return (q - 1) * Math.min(e.rx, e.rd) + w;
}
/** A winding strip: points are [x, d, half width]. */
function strip(p, x, d) {
  let best = 1e9;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1], ex = b[0] - a[0], ed = b[1] - a[1];
    const t = clamp(((x - a[0]) * ex + (d - a[1]) * ed) / (ex * ex + ed * ed), 0, 1);
    const qx = x - a[0] - ex * t, qd = d - a[1] - ed * t, v = Math.sqrt(qx * qx + qd * qd) - mix(a[2], b[2], t);
    best = i ? smin(best, v, 8) : v;
  }
  return best;
}
function smin(a, b, k) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return mix(b, a, h) - k * h * (1 - h);
}

export function buildCourse(def) {
  const [bx0, bx1, bd0, bd1] = def.bounds;

  function path(x, d) {
    // Distance to the fairway centre line, minus its width there.
    let best = 1e9;
    const p = def.fairway;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      const ex = b[0] - a[0], ed = b[1] - a[1];
      const t = clamp(((x - a[0]) * ex + (d - a[1]) * ed) / (ex * ex + ed * ed), 0, 1);
      const qx = x - a[0] - ex * t, qd = d - a[1] - ed * t;
      const v = Math.sqrt(qx * qx + qd * qd) - mix(a[2], b[2], t);
      best = i ? smin(best, v, 8) : v;
    }
    // A second ribbon of fairway, for holes with more than one way round.
    if (def.shortcut) best = Math.min(best, strip(def.shortcut, x, d));
    return best;
  }
  // The gap between tee and fairway, so the framing hills never rise in front of a drive.
  function lead(x, d) {
    const a = def.fairway[0], ex = a[0] - def.tee.x, ed = a[1] - def.tee.d;
    const t = clamp(((x - def.tee.x) * ex + (d - def.tee.d) * ed) / (ex * ex + ed * ed), 0, 1);
    const qx = x - def.tee.x - ex * t, qd = d - def.tee.d - ed * t;
    return Math.sqrt(qx * qx + qd * qd) - 12;
  }
  const sdFair = (x, d) => path(x, d) + 1.6 * noise(x / 14, d / 14, 5);
  const sdGreen = (x, d) => blob(def.green, x, d);
  const sdWater = (x, d) => {
    let v = 1e9;
    for (const w of def.water) v = Math.min(v, w.path ? strip(w.path, x, d) + (w.straight ? 0.25 : 2.2) * noise(x / 17, d / 17, 23) : blob(w, x, d));
    return v;
  };
  const sdSand = (x, d) => {
    let v = 1e9;
    for (const b of def.bunkers) {
      if (Math.abs(x - b.x) > 40 || Math.abs(d - b.d) > 40) continue;
      let q = 1e9;
      for (const p of b.parts) {
        const dx = x - b.x - p[0], dd = d - b.d - p[1];
        q = smin(q, Math.sqrt(dx * dx + dd * dd) - p[2], 1.6);
      }
      v = Math.min(v, q);
    }
    return v;
  };
  const sdTee = (x, d) => Math.max(Math.abs(x - def.tee.x) - 4.2, Math.abs(d - def.tee.d) - 5.5);

  function height(x, z) {
    const d = -z;
    const sf = Math.min(path(x, d), lead(x, d));
    let h = def.ground(x, d);
    h += noise(x / 46, d / 46, def.seed) * 1.7;
    h += noise(x / 17, d / 17, def.seed + 1) * 0.55 * sstep(-14, 8, sf);
    h += sstep(16, 75, sf) * def.sideHills * (def.sideShape ? def.sideShape(x, d) : 1) + sstep(16, 60, sf) * 2.2 * noise(x / 30, d / 30, def.seed + 2);
    const w = sdWater(x, d);
    if (w < 9) h = mix(def.waterLevel - 1.6, h, sstep(-5, 9, w));
    if (def.islands) for (const i of def.islands) { const q = blob(i, x, d); if (q < 9) h = mix(i.h, h, sstep(-3, 9, q)); }
    const g = sdGreen(x, d);
    if (g < 11) h = mix(def.greenHeight(x, d), h, sstep(1, 11, g));
    const t = sdTee(x, d);
    if (t < 12) h = mix(def.tee.h, h, sstep(0.5, 12, t));
    const b = sdSand(x, d);
    if (b < 2.4) {
      h += 0.3 * sstep(2.4, 0.4, b) * sstep(-1.2, 0.2, b);
      h -= def.bunkerDepth * sstep(0.2, -2.6, b);
    }
    return h;
  }

  function surface(x, z) {
    const d = -z;
    if (x < bx0 || x > bx1 || d < bd0 || d > bd1) return S.OUT;
    if (sdWater(x, d) < 6 && height(x, z) < def.waterLevel) return S.WATER;
    if (sdSand(x, d) < 0) return S.SAND;
    const g = sdGreen(x, d);
    if (g < 0) return S.GREEN;
    if (g < 1.8) return S.FRINGE;
    if (sdTee(x, d) < 0) return S.TEE;
    const f = sdFair(x, d);
    if (f < 0) return S.FAIRWAY;
    return f > 22 ? S.DEEP : S.ROUGH;
  }

  const E = 0.05;
  /** Writes slope dh/dx, dh/dz into out. */
  function slope(x, z, out) {
    out[0] = (height(x + E, z) - height(x - E, z)) / (2 * E);
    out[1] = (height(x, z + E) - height(x, z - E)) / (2 * E);
    return out;
  }

  // Trees: hand-placed heroes first, then a seeded scatter that keeps clear of play.
  const trees = [];
  const addTree = (x, d, kind, s) => {
    const k = def.treeKinds[kind];
    trees.push({
      x, z: -d, y: height(x, -d), kind, s,
      trunkR: k.trunkR * s, canR: k.canR * s, canH: k.canH * s, canY: k.canY * s, top: (k.canY + k.canH) * s,
    });
  };
  for (const t of def.heroTrees) addTree(t[0], t[1], t[2], t[3]);
  const R = rng(def.seed * 7919);
  for (let i = 0; i < def.scatterTries; i++) {
    const x = mix(bx0 - 18, bx1 + 18, R()), d = mix(bd0 - 10, bd1 + 30, R());
    const kr = R(), s = 0.8 + R() * 0.5, keep = R();
    const f = sdFair(x, d);
    if (f < 13 || sdGreen(x, d) < 14 || sdWater(x, d) < 8 || sdTee(x, d) < 13 || sdSand(x, d) < 6) continue;
    if (keep > sstep(6, 34, f) + 0.12) continue;
    // Keep the view from the tee and the opening shot clear.
    if (def.clearing && Math.abs(x - def.clearing.x) < def.clearing.rx && Math.abs(d - def.clearing.d) < def.clearing.rd) continue;
    if (d < (def.clearTo ?? 95) && Math.abs(x - d * (def.clearLean ?? 0.08)) < 24) continue;
    let ok = true;
    for (const t of trees) {
      const a = t.x - x, b = t.z + d;
      if (a * a + b * b < 30) { ok = false; break; }
    }
    if (ok) addTree(x, d, (def.scatter || SCATTER)[kr < (def.mix ?? 0.62) ? 0 : 1], s);
  }

  return { def, height, slope, surface, trees, sd: { fair: sdFair, green: sdGreen, water: sdWater, sand: sdSand, tee: sdTee } };
}
