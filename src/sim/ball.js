// The ball. Runs on a fixed 240 Hz clock with no reference to frame rate, time of day
// or graphics settings. The same inputs give the same finish on every phone.
import { dsin, dcos, clamp, mix, rng, TAU, PI } from './dmath.js';
import { S } from './course.js';
import { CLUBS, PUTTER, clubSpeed } from './clubs.js';

export const R = 0.0214;       // ball radius
export const CUP = 0.066;      // cup radius (a touch kinder than real life)
export const PIN_H = 2.3;
export const DT = 1 / 240;
export const REC = 2;          // record every 2nd step, so paths are 120 Hz
const G = 9.81;
const KD = 0.0039, KS = 0.0001, KL = 0.00074, KC = 0.079, SPIN_DECAY = 0.05;
const MAX_STEPS = 240 * 45;

// e bounce, mu grip on landing, soft energy soaked up, roll resistance, slide grip
const P = [];
P[S.ROUGH] = { e: 0.22, mu: 0.5, soft: 0.42, roll: 0.36, slide: 0.55 };
P[S.FAIRWAY] = { e: 0.36, mu: 0.4, soft: 0.38, roll: 0.19, slide: 0.32 };
P[S.GREEN] = { e: 0.3, mu: 0.46, soft: 0.56, roll: 0.056, slide: 0.24 };
P[S.FRINGE] = { e: 0.3, mu: 0.46, soft: 0.5, roll: 0.09, slide: 0.3 };
P[S.SAND] = { e: 0.06, mu: 0.8, soft: 0.8, roll: 0.95, slide: 0.8 };
P[S.WATER] = P[S.SAND];
P[S.TEE] = P[S.FRINGE];
P[S.DEEP] = { e: 0.15, mu: 0.6, soft: 0.6, roll: 0.62, slide: 0.65 };
P[S.OUT] = P[S.DEEP];

const PUTT_ACC = P[S.GREEN].roll * G;
export const PERFECT = 22;     // out of 1000
export const GOOD = 150;

/** Backspin the player can dial in: off, some, lots. Wedges and chips only. */
export const canSpin = (club) => club >= 8 && club < PUTTER;
const SPIN = [1, 2.2, 3.9], CHIP_SPIN = [1, 3.6, 7.5];

/** How the lie changes a shot. Also drives the numbers shown on screen. */
export function lieEffect(surface, club, plugged) {
  const wedge = club >= 9;
  let power = 1, spin = 1;
  if (surface === S.ROUGH) { power = wedge ? 0.94 : 0.87; spin = 0.55; }
  else if (surface === S.DEEP) { power = wedge ? 0.86 : 0.7; spin = 0.35; }
  else if (surface === S.SAND) { power = wedge ? 0.88 : 0.68; spin = 0.7; if (plugged) power *= 0.65; }
  if (club === 0 && surface !== S.TEE) { power *= 0.9; }
  return { power, spin };
}

/**
 * shot: whole numbers only, so it can travel in a link unchanged.
 *   c club, a aim (65536 = full turn, 0 = straight downrange, + = right)
 *   s backspin 0, 1 or 2 (wedges and chips)
 *   p power in thousandths (putter: intended roll in centimetres), k timing -1000..1000
 */
export function simulate(course, from, shot, env, opts) {
  const it = simulateSteps(course, from, shot, env, opts); let r; do r = it.next(); while (!r.done); return r.value;
}
/** The same shot, worked out in small slices so a slow phone never freezes at the tap. */
export function* simulateSteps(course, from, shot, env, opts) {
  const { height, slope, surface, trees } = course;
  const club = CLUBS[shot.c];
  const putt = shot.c === PUTTER;
  const flat = opts && opts.flat; // calibration only
  const lie = flat ? S.TEE : surface(from.x, from.z);
  const eff = lieEffect(lie, shot.c, from.plug);
  const g2 = [0, 0];
  const k = shot.k / 1000, ak = Math.abs(k);
  const perfect = !putt && Math.abs(shot.k) <= PERFECT;
  const miss = perfect ? 0 : k * (0.25 + 0.75 * ak);

  const H = flat ? () => 0 : height;
  let ang = (shot.a / 65536) * TAU;
  let x = from.x, z = from.z, y = H(x, z) + R;
  let vx, vy = 0, vz, wx = 0, wy = 0, wz = 0;
  let mode; // 0 air, 1 roll
  let bite = 1; // how much of the turf's softness also kills the spin
  let boost = 1; // added backspin. It bites on landing but does not change the carry, so the target stays honest
  let qx = 0, qz = 0; // while rolling: speed the ball's spin would carry it

  if (putt) {
    const sp = Math.sqrt(2 * PUTT_ACC * (shot.p / 100));
    vx = dsin(ang) * sp; vz = -dcos(ang) * sp;
    qx = vx; qz = vz; mode = 1;
  } else {
    let loft = (club.loft * PI) / 180, tilt = miss * 0.5;
    if (!flat) {
      slope(x, z, g2);
      const fx = dsin(ang), fz = -dcos(ang);
      const rise = g2[0] * fx + g2[1] * fz, side = -g2[0] * fz + g2[1] * fx;
      loft += clamp(rise, -0.35, 0.35) * 0.55;
      tilt -= clamp(side, -0.35, 0.35) * 0.45;
    }
    if (lie === S.SAND) loft += 0.05;
    if (shot.c === 0 && lie !== S.TEE) loft -= 0.05;
    let pw = (shot.p / 1000) * eff.power * (1 - 0.2 * miss * miss) * (perfect ? 1.025 : 1);
    if (ak > 0.72) { const m = (ak - 0.72) / 0.28; loft *= 1 - 0.45 * m; pw *= 1 - 0.25 * m; }
    loft = clamp(loft, 0.06, 1.15);
    ang += miss * 0.085;
    const full = clubSpeed(shot.c, 1);
    const sp = clubSpeed(shot.c, clamp(pw, 0.004, 1.1));
    const fx = dsin(ang), fz = -dcos(ang);
    const cl = dcos(loft);
    vx = fx * cl * sp; vz = fz * cl * sp; vy = dsin(loft) * sp;
    const w = club.spin * (sp / full) * eff.spin * (perfect ? 1.06 : 1);
    const ct = dcos(tilt), st = dsin(tilt);
    if (canSpin(shot.c) && shot.s) boost = 1 + ((shot.c === PUTTER - 1 ? CHIP_SPIN : SPIN)[shot.s === 2 ? 2 : 1] - 1) * eff.spin * (1 - clamp(ak * 1.6, 0, 1));
    // right-hand vector is (-fz, 0, fx)
    wx = -fz * w * ct; wz = fx * w * ct; wy = -w * st;
    mode = 0;
    y += lie === S.TEE && shot.c < 3 ? 0.04 : 0.002;
  }

  const px = env.pin.x, pz = env.pin.z, wdx = env.wind.x, wdz = env.wind.z;
  const rand = rng(Math.imul(shot.a, 31) ^ Math.imul(shot.p, 7919) ^ shot.k);
  const path = [];
  const events = [];
  const ev = (type, step, extra) => events.push(Object.assign({ type, t: step * DT, x, y, z }, extra));
  let near = [];
  let ground = 0, peek = 0, sNow = -1;

  let step = 0, holed = false, penalty = 0, plug = false, stick = 0, inLeaf = -1, inCup = false;
  let firstLand = -1, apex = y, bounces = 0, closest = 1e9, closestT = 0;
  path.push(x, y, z);

  for (step = 1; step < MAX_STEPS; step++) {
    if ((step & 127) === 0) yield;
    const ox = x, oy = y, oz = z;
    if (mode === 0) {
      // High up, the ground only needs a glance every few steps.
      if (--peek <= 0) { ground = H(x, z); peek = y - ground > 5 ? 8 : 1; }
      const hAbove = y - ground;
      const wf = clamp(0.35 + hAbove * 0.045, 0, 1.25);
      const rx = vx - wdx * wf, ry = vy, rz = vz - wdz * wf;
      const rs = Math.sqrt(rx * rx + ry * ry + rz * rz);
      const wm = Math.sqrt(wx * wx + wy * wy + wz * wz);
      const kd = KD * rs + KS * Math.min(wm, 900), kl = KL / (1 + (KC * wm) / (rs + 0.01));
      let ax = -kd * rx, ay = -G - kd * ry, az = -kd * rz;
      ax += kl * (wy * rz - wz * ry);
      ay += kl * (wz * rx - wx * rz);
      az += kl * (wx * ry - wy * rx);
      vx += ax * DT; vy += ay * DT; vz += az * DT;
      const sd = 1 - SPIN_DECAY * DT;
      wx *= sd; wy *= sd; wz *= sd;
      x += vx * DT; y += vy * DT; z += vz * DT;
      if (y > apex) apex = y;

      // Trees
      if (!flat) {
        if (step % 60 === 1) {
          near = [];
          for (const t of trees) { const a = t.x - x, b = t.z - z; if (a * a + b * b < 1225) near.push(t); }
        }
        let leaf = -1;
        for (let i = 0; i < near.length; i++) {
          const t = near[i], tx = x - t.x, tz = z - t.z, d2 = tx * tx + tz * tz;
          if (d2 > t.canR * t.canR && d2 > 4) continue;
          const up = y - t.y;
          if (up > t.top) continue;
          const tr = t.trunkR + R;
          if (up < t.canY && d2 < tr * tr) {
            const dl = Math.sqrt(d2) || 1, nx = tx / dl, nz = tz / dl, vn = vx * nx + vz * nz;
            if (vn < 0) {
              vx -= 1.42 * vn * nx; vz -= 1.42 * vn * nz; vx *= 0.7; vz *= 0.7; vy *= 0.7;
              x = t.x + nx * tr; z = t.z + nz * tr;
              wx *= 0.2; wy = 0; wz *= 0.2;
              ev('trunk', step, { v: -vn });
            }
          }
          const cy = (up - t.canY) / t.canH;
          if (d2 / (t.canR * t.canR) + cy * cy < 1) leaf = i;
        }
        if (leaf >= 0) {
          const sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
          if (inLeaf !== leaf) ev('leaves', step, { v: sp });
          const dr = 1 - clamp(0.13 * sp + 0.6, 0, 9) * DT * 1.6;
          vx *= dr; vy *= dr; vz *= dr;
          const j = Math.min(sp, 14) * 0.16;
          vx += (rand() - 0.5) * j; vy += (rand() - 0.5) * j; vz += (rand() - 0.5) * j;
          wx *= 0.96; wy *= 0.96; wz *= 0.96;
        }
        inLeaf = leaf;
      }

      // Flagstick, tested along the whole step so a fast ball can't skip past it
      if (stick > 0) stick--;
      else if (!flat && Math.abs(x - px) < 1 && Math.abs(z - pz) < 1 && y - H(px, pz) < PIN_H) {
        const sx = x - ox, sz = z - oz, sl = sx * sx + sz * sz;
        const t = sl > 0 ? clamp(((px - ox) * sx + (pz - oz) * sz) / sl, 0, 1) : 0;
        const nx0 = ox + sx * t - px, nz0 = oz + sz * t - pz, dd = Math.sqrt(nx0 * nx0 + nz0 * nz0);
        if (dd < R + 0.013) {
          const v = Math.sqrt(vx * vx + vz * vz);
          let nx = nx0, nz = nz0;
          if (dd > 1e-6) { nx /= dd; nz /= dd; } else { nx = -vx / v; nz = -vz / v; }
          const vn = vx * nx + vz * nz;
          vx = (vx - vn * nx) * 0.45 - vn * nx * 0.16;
          vz = (vz - vn * nz) * 0.45 - vn * nz * 0.16;
          vy *= 0.35;
          wx *= 0.2; wy *= 0.2; wz *= 0.2;
          x = px + nx * (R + 0.015); z = pz + nz * (R + 0.015);
          stick = 60;
          ev('pin', step, { v });
        }
      }

      const h = peek > 1 ? ground : H(x, z);
      if (peek <= 1 && y <= h + R) {
        const f = clamp((oy - (h + R)) / (oy - y || 1), 0, 1);
        x = mix(ox, x, f); z = mix(oz, z, f);
        const gh = H(x, z);
        y = gh + R;
        if (flat) { if (firstLand < 0) firstLand = step; break; }
        if (boost !== 1) { wx *= boost; wy *= boost; wz *= boost; boost = 1; bite = 0.45; }
        const sf = surface(x, z);
        if (firstLand < 0) firstLand = step;
        if (sf === S.WATER) { y = course.def.waterLevel; ev('splash', step, { v: Math.abs(vy) }); penalty = 1; break; }
        if (sf === S.OUT) { ev('out', step); penalty = 1; break; }
        slope(x, z, g2);
        const nl = 1 / Math.sqrt(1 + g2[0] * g2[0] + g2[1] * g2[1]);
        const nx = -g2[0] * nl, ny = nl, nz = -g2[1] * nl;
        const vn = vx * nx + vy * ny + vz * nz;
        const m = P[sf];
        const vhs = Math.sqrt(vx * vx + vz * vz);
        const cd = Math.sqrt((x - px) * (x - px) + (z - pz) * (z - pz));
        if (cd < CUP && vhs < 5 && (vy < -1.5 || vhs < 1.5)) { holed = true; ev('cup', step, { v: Math.abs(vy), slam: true }); break; }
        if (vn < 0) {
          let tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz;
          // speed of the ball's skin against the turf
          const ux = tx - R * (wy * nz - wz * ny), uy = ty - R * (wz * nx - wx * nz), uz = tz - R * (wx * ny - wy * nx);
          const u = Math.sqrt(ux * ux + uy * uy + uz * uz);
          const e = m.e * (1 - clamp(-vn * 0.018, 0, 0.45));
          const jn = (1 + e) * -vn;
          let gripped = true;
          if (u > 1e-6) {
            gripped = (u * 2) / 7 <= m.mu * jn;
            const jt = Math.min(m.mu * jn, (u * 2) / 7);
            const ix = ux / u, iy = uy / u, iz = uz / u;
            tx -= ix * jt; ty -= iy * jt; tz -= iz * jt;
            const kk = (jt * 2.5) / R;
            wx += (ny * iz - nz * iy) * kk; wy += (nz * ix - nx * iz) * kk; wz += (nx * iy - ny * ix) * kk;
          }
          const keep = 1 - m.soft * clamp(-vn / 13, 0, 1);
          tx *= keep; ty *= keep; tz *= keep;
          const ks = 1 - (1 - keep) * (gripped ? 1 : bite);
          wx *= ks; wy *= ks; wz *= ks;
          const up = -vn * e;
          ev('bounce', step, { v: -vn, vh: vhs, surface: sf, n: bounces });
          bounces++;
          vx = tx + nx * up; vy = ty + ny * up; vz = tz + nz * up;
          if (sf === S.SAND && -vn > 9) { plug = -vn > 17; if (plug) { ev('plug', step); break; } }
          if (up < 0.45) {
            mode = 1; sNow = -1;
            vx = tx; vz = tz; vy = 0;
            qx = R * (wy * nz - wz * ny); qz = R * (wx * ny - wy * nx);
            ev('roll', step, { surface: sf, v: Math.sqrt(vx * vx + vz * vz) });
          }
        }
      }
    } else {
      if (sNow < 0) { sNow = surface(x, z); slope(x, z, g2); }
      const sf = sNow, m = P[sf];
      const ovy = vx * g2[0] + vz * g2[1];
      vx -= (5 / 7) * G * g2[0] * DT; vz -= (5 / 7) * G * g2[1] * DT;
      const sx = vx - qx, sz = vz - qz, sl = Math.sqrt(sx * sx + sz * sz);
      const f = m.slide * G * DT;
      if (sl > f * 3.5) {
        vx -= (sx / sl) * f; vz -= (sz / sl) * f;
        qx += (sx / sl) * f * 2.5; qz += (sz / sl) * f * 2.5;
      } else {
        const cx = (5 * vx + 2 * qx) / 7, cz = (5 * vz + 2 * qz) / 7;
        vx = qx = cx; vz = qz = cz;
      }
      let sp = Math.sqrt(vx * vx + vz * vz);
      const res = m.roll * G * DT;
      const steep = Math.sqrt(g2[0] * g2[0] + g2[1] * g2[1]) * (5 / 7);
      if (sp <= res + 0.012 && sl < 0.15 && steep * (5 / 7) < m.roll * 1.25) { vx = vz = 0; ev('stop', step); break; }
      if (sp > 0) {
        const kk = Math.max(0, sp - res) / sp;
        vx *= kk; vz *= kk; qx *= kk; qz *= kk; sp *= kk;
      }
      x += vx * DT; z += vz * DT;
      const h = H(x, z);
      slope(x, z, g2);
      const nvy = vx * g2[0] + vz * g2[1];
      if (ovy - G * DT > nvy + 0.55) {
        mode = 0; vy = ovy; y = oy + vy * DT;
        wx = 0; wy = 0; wz = 0; peek = 0; sNow = -1;
      } else y = h + R;

      const s2 = surface(x, z);
      if (mode === 1) sNow = s2;
      if (s2 === S.WATER) { y = course.def.waterLevel; ev('splash', step, { v: 1 }); penalty = 1; break; }
      if (s2 === S.OUT) { ev('out', step); penalty = 1; break; }
      if (s2 !== sf) ev('surface', step, { surface: s2, v: sp });

      const dx = x - px, dz = z - pz, cd = Math.sqrt(dx * dx + dz * dz);
      if (cd < closest) { closest = cd; closestT = step * DT; }
      if (cd >= CUP) inCup = false;
      else if (!inCup && mode === 1 && sp > 0) {
        inCup = true;
        const ux = vx / sp, uz = vz / sp;
        const along = -(dx * ux + dz * uz);             // distance to the closest point
        const off = dx * uz - dz * ux;                  // signed miss from dead centre
        const chord = along + Math.sqrt(Math.max(0, CUP * CUP - off * off));
        let v = sp;
        if (!putt && Math.abs(off) < R + 0.013 && sp > 1) {
          ev('pin', step, { v: sp });
          v = sp * 0.3;
        }
        const time = chord / v, drop = 0.5 * G * time * time;
        if (drop > 1.55 * R) { holed = true; vx = ux * v; vz = uz * v; ev('cup', step, { v, slam: false }); break; }
        if (drop > 0.2 * R) {
          // Catches the edge: swings round the rim and loses pace.
          const catchy = clamp((drop / R - 0.2) / 1.35, 0, 1), side = off > 0 ? 1 : -1;
          const turn = side * (0.25 + 1.5 * (Math.abs(off) / CUP)) * catchy;
          const n = Math.max(2, Math.ceil(time / DT));
          const c = dcos(turn / n), s = dsin(turn / n);
          const loss = 1 - (0.45 * catchy) / n;
          ev('lip', step, { v: sp, bite: catchy });
          for (let i = 1; i <= n && step < MAX_STEPS; i++) {
            const a = vx * c - vz * s; vz = vx * s + vz * c; vx = a;
            vx *= loss; vz *= loss;
            x += vx * DT; z += vz * DT;
            const q = i / n;
            y = H(x, z) + R - catchy * 0.9 * R * 4 * q * (1 - q);
            if (step % REC === 0) path.push(x, y, z);
            step++;
          }
          qx = vx; qz = vz;
          y = H(x, z) + R;
          sNow = -1;
        }
      }
    }
    if (step % REC === 0) path.push(x, y, z);
  }
  if (holed) {
    // Drop and settle, for show. The result is already decided.
    const base = H(px, pz);
    const k0 = clamp(1 - (CUP - R) / (Math.sqrt((x - px) * (x - px) + (z - pz) * (z - pz)) || 1), 0, 1);
    const tx = px + (x - px) * k0 * 0.6, tz = pz + (z - pz) * k0 * 0.6;
    let fy = y, fv = 0;
    for (let i = 0; i < 60; i++) {
      fv -= G * DT * REC; fy += fv * DT * REC;
      if (fy < base - 0.1) { fy = base - 0.1; fv = -fv * 0.35; }
      const q = Math.min(1, i / 14);
      path.push(mix(x, tx, q), fy, mix(z, tz, q));
    }
    x = px; z = pz;
  } else path.push(x, y, z);

  let end = { x, z, plug };
  if (penalty) end = findDrop(course, from, path);
  return {
    path: new Float32Array(path), dt: DT * REC, events, holed, penalty, end,
    perfect, putt, club: shot.c, carryT: firstLand * DT, apex, closest, closestT,
    rest: { x: path[path.length - 3], y: path[path.length - 2], z: path[path.length - 1] },
    surface: holed ? S.GREEN : flat ? S.TEE : surface(end.x, end.z),
  };
}


/** After water or out of bounds: back along the flight to the last safe dry ground. */
function findDrop(course, from, path) {
  const n = path.length / 3;
  const g = [0, 0];
  const good = (x, z) => {
    const s = course.surface(x, z);
    if (s === S.WATER || s === S.OUT || s === S.SAND || s === S.DEEP) return false;
    course.slope(x, z, g);
    if (g[0] * g[0] + g[1] * g[1] > 0.05) return false;
    if (course.def.waterLevel !== null && course.height(x, z) < course.def.waterLevel + 0.25) return false;
    for (const t of course.trees) {
      const a = x - t.x, b = z - t.z, r = t.kind === 'oak' ? 5 : t.canR + 1;
      if (a * a + b * b < r * r) return false;
    }
    return true;
  };
  for (let i = n - 1; i >= 0; i -= 6) {
    const x = path[i * 3], z = path[i * 3 + 2];
    if (good(x, z)) return { x, z, plug: false };
    // Look either side of the flight for the nearest bank.
    for (const s of [3, -3, 7, -7, 12, -12]) if (good(x + s, z)) return { x: x + s, z, plug: false };
  }
  return { x: from.x, z: from.z, plug: false };
}
