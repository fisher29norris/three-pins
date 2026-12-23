// Plays a hole with imaginary players of different skill, and checks the camera on every shot. bots.mjs [hole number] (N=rounds, LINE=x,d to try another first target)
import { buildCourse, S } from '../src/sim/course.js';
import { HOLES } from '../src/sim/holes/index.js';
import { simulate, lieEffect } from '../src/sim/ball.js';
import { CLUBS, PUTTER, YD } from '../src/sim/clubs.js';
import { planShot, setupPose } from '../src/view/camera.js';
import * as THREE from 'three';
const hole = HOLES[+process.argv[2] || 0], MAX = hole.par * 2, LINE = process.env.LINE && process.env.LINE.split(',').map(Number); console.log('---', hole.name, 'par', hole.par);
const c = buildCourse(hole), FT = .3048, TAU = Math.PI * 2;
const gauss = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-12)) * Math.cos(TAU * Math.random());
const cam = { n: 0, under: 0, tree: 0, treeFrames: 0, maxTurn: 0, turns: [], acc: [] };
function checkCam(shot, from, dir, putt, dist, pin) {
  const g = (x, z) => c.height(x, z), b = new THREE.Vector3(from.x, g(from.x, from.z) + .0214, from.z);
  const st = setupPose(b, dir[0], dir[1], putt, dist, g), pl = planShot(shot, from, st, dir[0], dir[1], pin, c, g);
  const o = { pos: new THREE.Vector3(), look: new THREE.Vector3() }, prev = new THREE.Vector3(), f = new THREE.Vector3(), pp = [];
  let hit = 0, mt = 0; cam.n++;
  for (let i = 0, t = 0; t < pl.T + 1; t += 1 / 60, i++) {
    pl.pose(t, o); f.subVectors(o.look, o.pos).normalize();
    if (i) mt = Math.max(mt, f.angleTo(prev) * 60 * 57.3); prev.copy(f); pp.push(o.pos.clone());
    if (o.pos.y < g(o.pos.x, o.pos.z) + .12) cam.under++;
    for (const tr of c.trees) { const dx = o.pos.x - tr.x, dz = o.pos.z - tr.z, dy = (o.pos.y - tr.y - tr.canY) / tr.canH; if ((dx * dx + dz * dz) / tr.canR ** 2 + dy * dy < 1) { hit = 1; cam.treeFrames++; } }
  }
  let ma = 0; for (let i = 3; i < pp.length - 3; i++) ma = Math.max(ma, pp[i + 1].clone().add(pp[i - 1]).sub(pp[i].clone().multiplyScalar(2)).length() * 3600);
  cam.tree += hit; cam.turns.push([mt, shot.input]); cam.acc.push(ma); if (ma > 150 || mt > 85) { let k = 0; pp.forEach((p, i) => { if (!k && i > 2 && i < pp.length - 3 && pp[i + 1].clone().add(pp[i - 1]).sub(pp[i].clone().multiplyScalar(2)).length() * 3600 > 150) k = i; }); if ((cam.log = (cam.log || 0) + 1) < 9) console.log(ma.toFixed(0), mt.toFixed(0), "at", (k / 60).toFixed(2), "of", pl.T.toFixed(2), pp.slice(k - 1, k + 3).map((p) => p.toArray().map((v) => v.toFixed(2)).join()).join(" | "), JSON.stringify([from, shot.input, shot.events.map((e) => e.type + e.t.toFixed(1)).join()])); }
}
function round(sk, stats) {
  const p = hole.pins[Math.floor(Math.random() * hole.pins.length)], pin = { x: p[0], z: -p[1] }, mph = 2 + Math.random() * 12, wa = Math.random() * TAU;
  const env = { pin, wind: { x: Math.sin(wa) * mph * .447, z: -Math.cos(wa) * mph * .447 } };
  let b = { x: 0, z: 0, plug: false }, n = 0, putts = 0, time = 0, first = true;
  while (n < MAX) {
    const s = c.surface(b.x, b.z), dist = Math.hypot(pin.x - b.x, pin.z - b.z), putt = s === S.GREEN || (s === S.FRINGE && dist < 14);
    let tx = pin.x, tz = pin.z, d = dist, i, shot;
    const far = CLUBS[s === S.TEE ? 0 : 1].carry * lieEffect(s, 1, b.plug).power * YD, wet = !putt && dist > 130 && dist > far * .97 && [.86, .93, 1, 1.05].some((k) => c.surface(b.x + (pin.x - b.x) * far * k / dist, b.z + (pin.z - b.z) * far * k / dist) === S.WATER);
    if (!putt && (dist > 245 || wet)) for (const r of first && LINE ? [LINE] : hole.route) { const q = Math.hypot(r[0] - b.x, -r[1] - b.z); if (q > 90 && Math.hypot(r[0] - pin.x, -r[1] - pin.z) < dist - 60) { tx = r[0]; tz = -r[1]; d = q; break; } } first = false;
    let aim = Math.atan2(tx - b.x, -(tz - b.z));
    if (putt) {
      // Good readers find the break; everyone misjudges pace and line a bit.
      let best = [1e9]; const reads = sk.read ? 9 : 1;
      for (let q = 0; q < reads; q++) for (const m of sk.read ? [1.05, 1.2] : [1.12]) { const a = aim + (q - (reads - 1) / 2) * .03, r = simulate(c, b, { c: PUTTER, a: Math.round(a / TAU * 65536), p: Math.round((dist + .25) * m * 100), k: 0 }, env); const v = r.holed ? 0 : r.closest + Math.hypot(r.end.x - pin.x, r.end.z - pin.z) * .3; if (v < best[0]) best = [v, a, m]; }
      const a = (sk.read ? best[1] : aim) + gauss() * sk.line; shot = { c: PUTTER, a: Math.round(a / TAU * 65536), p: Math.max(10, Math.round((dist + .25) * best[2] * (1 + gauss() * sk.pace) * 100)), k: 0 }; putts++; time += 4.5;
    } else {
      const want = d / YD; i = 0;
      if (d < 26 && s !== S.SAND) i = PUTTER - 1; else for (let q = 0; q < PUTTER - 1; q++) if (CLUBS[q].carry * lieEffect(s, q, b.plug).power >= want - 6) i = q;
      if (s === S.SAND) i = Math.max(i, d > 125 ? 5 : 9); if (s !== S.TEE && i === 0) i = 1;
      const full = CLUBS[i].carry * lieEffect(s, i, b.plug).power, frac = i === PUTTER - 1 ? .55 : .94;
      const pw = Math.min(1, want * frac / full) * (1 + gauss() * sk.pow);
      shot = { c: i, a: Math.round((aim + gauss() * sk.aim) / TAU * 65536), p: Math.round(Math.max(.05, Math.min(1.1, pw)) * 1000), k: Math.round(Math.max(-1, Math.min(1, gauss() * sk.ms / 1000 * 2.25)) * 1000) };
      stats.swings++; if (Math.abs(shot.k) <= 22) stats.perfect++; time += 6;
    }
    const r = simulate(c, b, shot, env); r.input = shot; n++; stats.ev[r.penalty ? 'penalty' : 'ok'] = (stats.ev[r.penalty ? 'penalty' : 'ok'] || 0) + 1;
    if (r.events.some((e) => e.type === 'lip')) stats.lips++; if (r.events.some((e) => e.type === 'pin')) stats.pin++;
    if (stats.cam && cam.n < 700) checkCam(r, b, [Math.sin(shot.a / 65536 * TAU), -Math.cos(shot.a / 65536 * TAU)], putt, dist, pin);
    time += r.path.length / 360 / (putt ? 1 : 1.32) + 3.2;
    if (r.holed) break; n += r.penalty; b = r.end; if (n >= MAX) n = MAX;
  }
  stats.score.push(n); stats.putts += putts; stats.time += time;
}
const SK = { first_timer: { ms: 95, pow: .1, aim: .03, line: .03, pace: .22 }, regular: { ms: 45, pow: .05, aim: .015, line: .012, pace: .12, read: 1 }, expert: { ms: 20, pow: .02, aim: .007, line: .005, pace: .06, read: 1 } };
const N = +process.env.N || 150;
for (const k in SK) { const st = { score: [], putts: 0, swings: 0, perfect: 0, lips: 0, pin: 0, time: 0, ev: {}, cam: 1 }; for (let i = 0; i < N; i++) round(SK[k], st); const h = {}; st.score.forEach((s) => (h[s] = (h[s] || 0) + 1)); console.log(k.padEnd(12), 'avg', (st.score.reduce((a, b) => a + b) / N).toFixed(2), JSON.stringify(h), 'putts', (st.putts / N).toFixed(2), 'perfect%', (st.perfect / st.swings * 100).toFixed(0), 'lips', st.lips, 'stick', st.pin, 'secs/hole', (st.time / N).toFixed(0), JSON.stringify(st.ev)); }
cam.turns.sort((a, b) => b[0] - a[0]); cam.acc.sort((a, b) => b - a);
console.log('camera: shots', cam.n, 'below ground frames', cam.under, 'shots entering a tree', cam.tree, 'frames', cam.treeFrames, 'fastest turn deg/s', cam.turns.slice(0, 4).map((t) => t[0].toFixed(0) + JSON.stringify(t[1])).join(' '), 'median', cam.turns[cam.turns.length >> 1][0].toFixed(0), 'peak accel m/s2', cam.acc.slice(0, 3).map((v) => v.toFixed(0)), 'median', cam.acc[cam.acc.length >> 1].toFixed(0));
