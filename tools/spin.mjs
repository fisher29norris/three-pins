// How far each wedge runs out (+) or spins back (-) after landing on a flat-ish green, by spin setting.
import { buildCourse, SURFACE_NAME } from '../src/sim/course.js'; import hole from '../src/sim/holes/old-oak.js'; import { simulate } from '../src/sim/ball.js'; import { CLUBS, YD } from '../src/sim/clubs.js';
const base = buildCourse(hole);
const mk = (surf) => ({ ...base, height: () => 5, slope: (x, z, o) => { o[0] = o[1] = 0; return o; }, trees: [], surface: (x, z) => (Math.abs(z) < 3 ? surf : 2) });
for (const surf of [1, 0]) for (const [c, ps] of [[8, [1000, 700]], [9, [1000]], [10, [1000, 600]], [11, [1000, 500, 300]], [12, [1000, 500]]]) for (const p of ps) {
  const out = [0, 1, 2].map((s) => { const r = simulate(mk(surf), { x: 0, z: 0 }, { c, a: 0, p, k: 60, s }, { pin: { x: 99, z: 99 }, wind: { x: 0, z: 0 } }); const l = -r.path[Math.round(r.carryT * 120) * 3 + 2], e = -r.end.z; let m = 0; for (let i = 2; i < r.path.length; i += 3) m = Math.max(m, -r.path[i]); return `carry ${(l / YD).toFixed(0)} runs ${((e - l) / YD).toFixed(1)} back ${((m - e) / YD).toFixed(1)}`; });
  console.log(SURFACE_NAME[surf].padEnd(8), CLUBS[c].name.padEnd(15), p / 10 + '%', out.join('  |  '));
}
