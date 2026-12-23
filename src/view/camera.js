import { themeOf } from './themes.js';
import * as THREE from 'three';

const V = () => new THREE.Vector3();
const TAN = Math.tan((50 * Math.PI) / 360);

/** Where the camera stands for a shot. */
export function setupPose(ball, dirx, dirz, putt, dist, ground) {
  const back = putt ? 2.0 + Math.min(dist, 18) * 0.09 : 3.3, up = putt ? 1.15 + Math.min(dist, 18) * 0.075 : 1.45;
  const pos = V().set(ball.x - dirx * back, 0, ball.z - dirz * back);
  pos.y = Math.max(ball.y + up, ground(pos.x, pos.z) + 0.55);
  // Pitch so the ball always sits at the same height on screen, whatever the slope.
  const down = Math.atan2(pos.y - ball.y, back), pitch = Math.min(down - Math.atan((putt ? 0.42 : 0.3) * TAN), putt ? 0.4 : 0.27);
  const look = V().set(pos.x + dirx * 30, pos.y - Math.tan(pitch) * 30, pos.z + dirz * 30);
  return { pos, look, fov: 50 };
}

/** Standing high and short of the landing spot, looking down at it. */
export function overviewPose(x, z, dirx, dirz, len, ground) {
  const back = Math.min(40, 12 + len * 0.22), pos = V().set(x + dirx * (len - back), 0, z + dirz * (len - back));
  const gy = ground(x + dirx * len, z + dirz * len);
  pos.y = Math.max(gy, ground(pos.x, pos.z)) + back * 0.82;
  return { pos, look: V().set(x + dirx * len, gy - back * 0.1, z + dirz * len), fov: 50 };
}

/**
 * The whole shot is known before the ball moves, so the camera path is planned in one go,
 * lifted over trees and hills, then smoothed. That is why it never jerks.
 */
export function planShot(...a) { const it = planSteps(...a); let r; do r = it.next(); while (!r.done); return r.value; }
/** The same plan, in slices. */
export function* planSteps(shot, from, start, dirx, dirz, pin, course, ground) {
  const HZ = 30, path = shot.path, T = (path.length / 3 - 1) * shot.dt, tail = 1.2;
  const n = Math.ceil((T + tail) * HZ) + 2;
  const P = new Float32Array(n * 3), L = new Float32Array(n * 3);
  const ballAt = (t, o) => {
    const f = Math.min(Math.max(t, 0) / shot.dt, path.length / 3 - 1), i = Math.min(Math.floor(f), path.length / 3 - 2), u = f - i;
    return o.set(path[i * 3] + (path[i * 3 + 3] - path[i * 3]) * u, path[i * 3 + 1] + (path[i * 3 + 4] - path[i * 3 + 1]) * u, path[i * 3 + 2] + (path[i * 3 + 5] - path[i * 3 + 2]) * u);
  };
  const b = V(), ahead = V(), p = start.pos.clone(), v = V(), l = start.look.clone(), lv = V(), tgt = V(), lt = V();
  // Bring the first look-at point near the ball's line at a distance the springs can handle.
  const end = V().set(shot.rest.x, shot.rest.y, shot.rest.z), full = Math.hypot(end.x - from.x, end.z - from.z);
  let hx = dirx, hz = dirz;
  if (full > 3) { hx = (end.x - from.x) / full; hz = (end.z - from.z) / full; }
  let tLow = Infinity;
  if (shot.putt) for (let t = 0; t < T; t += 1 / 60) {
    ballAt(t, b);
    if (Math.hypot(b.x - pin.x, b.z - pin.z) < 1.9) { tLow = t - 0.25; break; }
  }
  const long = !shot.putt && full > 40;
  const sub = 4, dt = 1 / (HZ * sub);
  const spring = (x, vel, to, w) => {
    for (const k of ['x', 'y', 'z']) { const a = w * w * (to[k] - x[k]) - 2 * w * vel[k]; vel[k] += a * dt; x[k] += vel[k] * dt; }
  };
  let ox = dirx, oz = dirz;
  for (let i = 0; i < n; i++) {
    const t = i / HZ;
    if ((i & 15) === 0) yield;
    P.set([p.x, p.y, p.z], i * 3); L.set([l.x, l.y, l.z], i * 3);
    for (let s = 0; s < sub; s++) {
      const tt = t + s * dt;
      ballAt(tt, b);
      const gy = ground(b.x, b.z);
      if (shot.putt) {
        if (tt > tLow) {
          // Lower for the last few feet, looking past the ball at the cup. Always behind the ball: passing it would make it balloon.
          const dx = pin.x - from.x, dz = pin.z - from.z, d = Math.hypot(dx, dz) || 1;
          const back = 2.15, sx = -dz / d, sz = dx / d;
          tgt.set(b.x - (dx / d) * back + sx * 0.35, 0, b.z - (dz / d) * back + sz * 0.35);
          tgt.y = ground(tgt.x, tgt.z) + 0.78;
          lt.set((b.x + pin.x) / 2, ground(pin.x, pin.z) + 0.02, (b.z + pin.z) / 2);
          spring(p, v, tgt, 2.3); spring(l, lv, lt, 3.2);
        } else {
          tgt.set(b.x - dirx * 2.3, gy + 1.05, b.z - dirz * 2.3);
          lt.set(b.x + dirx * 1.6, gy, b.z + dirz * 1.6);
          spring(p, v, tgt, 1.7); spring(l, lv, lt, 2.4);
        }
        continue;
      }
      const hi = b.y - gy, near = tt / T;
      const settle = THREE.MathUtils.smoothstep(tt, shot.carryT - 0.6, shot.carryT + 1.8);
      const gap = long ? 13 - 6.5 * settle : 6 - 1.2 * settle;
      const q = THREE.MathUtils.smoothstep(near, 0.1, 0.6);
      ox = dirx + (hx - dirx) * q; oz = dirz + (hz - dirz) * q;
      tgt.set(b.x - ox * gap, gy + hi * 0.62 + (long ? 4.6 - 1.7 * settle : 2.2), b.z - oz * gap);
      ballAt(tt + 0.12, ahead);
      lt.copy(ahead);
      lt.x += ox * 5 * settle; lt.z += oz * 5 * settle;
      // Once it's down, ease the flag into frame as well.
      if (settle > 0) { const f = 0.16 * settle * (Math.hypot(pin.x - b.x, pin.z - b.z) < 45 ? 1 : 0); lt.x += (pin.x - b.x) * f; lt.z += (pin.z - b.z) * f; }
      const wait = long ? THREE.MathUtils.smoothstep(tt, 0.12, 0.9) : 1;
      spring(p, v, tgt, 0.4 + 2.6 * wait); spring(l, lv, lt, long ? 5 : 4.6);
    }
  }
  // Clearance pass: find the lift each moment needs, spread it out, then smooth it.
  if (!shot.putt) {
    const lift = new Float32Array(n), a = V(), c = V();
    const arch = (themeOf(course.def).arch || []).map(([x, y, r]) => ({ x: 4 + x, z: -246, y: ground(4, -246) - 3, canY: y, canR: r, canH: r })), near = [...course.trees, ...arch].filter((t) => { for (let i = 0; i < n; i += 6) if (Math.hypot(P[i * 3] - t.x, P[i * 3 + 2] - t.z) < 28) return true; return false; });
    for (let i = 0; i < n; i++) {
      if ((i & 15) === 0) yield;
      a.fromArray(P, i * 3); ballAt(i / HZ, c);
      let up = Math.max(0, ground(a.x, a.z) + 1.4 - a.y);
      for (; up < 16; up += 1.2) {
        let hit = false;
        for (let s = 0; s <= 0.85 && !hit; s += 0.17) {
          const x = a.x + (c.x - a.x) * s, y = a.y + up + (c.y - a.y - up) * s, z = a.z + (c.z - a.z) * s;
          if (s && y < ground(x, z) + 0.15) { hit = true; break; }
          for (const t of near) {
            const m = s === 0 ? 1.8 : 0.3, dx = x - t.x, dz = z - t.z, rr = t.canR + m;
            if (dx * dx + dz * dz > rr * rr) continue;
            const cy = (y - t.y - t.canY) / (t.canH + m);
            if ((dx * dx + dz * dz) / (rr * rr) + cy * cy < 1) { hit = true; break; }
          }
        }
        if (!hit) break;
      }
      lift[i] = up >= 16 ? Math.max(0, ground(a.x, a.z) + 1.4 - a.y) : up;
    }
    const wide = new Float32Array(n), w = 16;
    for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w + 10); j++) m = Math.max(m, lift[j]); wide[i] = m; }
    for (let pass = 0; pass < 2; pass++) {
      const src = wide.slice();
      for (let i = 0; i < n; i++) { let m = 0, k = 0; for (let j = -8; j <= 8; j++) { m += src[Math.min(n - 1, Math.max(0, i + j))]; k++; } wide[i] = m / k; }
    }
    // A spring rides the smoothed lift, so even a sudden climb starts and ends softly.
    for (let i = 0, y = 0, vy = 0; i < n; i++) { P[i * 3 + 1] += y; for (let s = 0; s < sub; s++) { vy += (9 * (wide[i] - y) - 6 * vy) * dt; y += vy * dt; } }
    // Steep banks: whatever still dips too close to the ground is raised, spread over the moments either side so it stays smooth.
    const need = new Float32Array(n), r = 14; let any = false; for (let i = 0; i < n; i++) { need[i] = Math.max(0, ground(P[i * 3], P[i * 3 + 2]) + 0.8 - P[i * 3 + 1]); any ||= need[i] > 0; }
    if (any) {
      let a = need.map((_, i) => { let m = 0; for (let j = Math.max(0, i - r * 2); j <= Math.min(n - 1, i + r * 2); j++) m = Math.max(m, need[j]); return m; });
      for (let q = 0; q < 2; q++) a = a.map((_, i) => { let m = 0; for (let j = -r; j <= r; j++) m += a[Math.min(n - 1, Math.max(0, i + j))]; return m / (2 * r + 1); });
      for (let i = 0; i < n; i++) P[i * 3 + 1] += a[i];
    }
  } else for (let i = 0; i < n; i++) P[i * 3 + 1] = Math.max(P[i * 3 + 1], ground(P[i * 3], P[i * 3 + 2]) + 0.22);
  const at = (A, t, o) => {
    const f = Math.min(Math.max(t * HZ, 0), n - 1.001), i = Math.floor(f), u = f - i;
    // Catmull-Rom between samples keeps motion smooth at 120 Hz too.
    const g = (j, k) => A[Math.min(n - 1, Math.max(0, j)) * 3 + k];
    const cr = (k) => { const p0 = g(i - 1, k), p1 = g(i, k), p2 = g(i + 1, k), p3 = g(i + 2, k); return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); };
    return o.set(cr(0), cr(1), cr(2));
  };
  return { T, ballAt, pose(t, o) { at(P, t, o.pos); at(L, t, o.look); o.fov = 50; return o; } };
}
