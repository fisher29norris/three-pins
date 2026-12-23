// Par 3 off a red cliff. A pond guards the straight line. Land it on the shoulder to the left and the slope
// carries the ball round to the cup.
import { sstep } from '../dmath.js';

export default {
  id: 'copper-canyon',
  name: 'Copper Canyon',
  role: 'three',
  par: 3,
  seed: 87,
  bounds: [-84, 96, -24, 262],
  tee: { x: 0, d: 0, h: 34 },
  fairway: [[0, 9, 6], [0, 14, 6]],
  shortcut: [[-14, 128, 9], [-13, 162, 13], [0, 184, 13]],
  ground: (x, d) => 31 - 26.5 * sstep(14, 62, d) + 1.2 * sstep(170, 215, d),
  sideHills: 22,
  waterLevel: 1.6,
  water: [{ x: 17, d: 139, rx: 17, rd: 13, cos: 0.94, sin: -0.34, wob: 2.4, wobScale: 11 }],
  green: { x: 6, d: 171, rx: 14.5, rd: 13.5, cos: 0.95, sin: 0.3, wob: 1.2, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 6, v = d - 171;
    // High on the left, easing to a flat pocket by the right-hand pins.
    return 4.5 + (u < 6 ? 0.0032 * (u - 6) * (u - 6) : 0.0011 * (u - 6) * (u - 6)) + 0.013 * v;
  },
  bunkerDepth: 1.15,
  bunkers: [{ x: 26, d: 172, parts: [[0, 0, 3.2], [0.4, 5, 2.8]] }, { x: 4, d: 191, parts: [[0, 0, 3.2], [-5, -0.4, 2.8]] }],
  pins: [[11, 171], [9, 176], [13, 166], [4, 169]],
  treeKinds: { cactus: { trunkR: 0.34, canR: 0.9, canH: 1.5, canY: 3.4 }, juniper: { trunkR: 0.3, canR: 2.2, canH: 1.7, canY: 2.6 } },
  scatter: ['cactus', 'juniper'],
  heroTrees: [[-24, 186, 'cactus', 1.7]],
  scatterTries: 260,
  mix: 0.62,
  route: [[6, 171]],
};
