// Par 5 round a mountain lake. Aim as far right over the water as you dare: every yard you cut off is a yard
// you don't have to walk, and a big enough bite leaves the green in reach.
import { sstep } from '../dmath.js';

export default {
  id: 'snowline',
  name: 'Snowline',
  role: 'five',
  par: 5,
  seed: 301,
  bounds: [-120, 190, -28, 498],
  tee: { x: 0, d: 0, h: 12 },
  fairway: [[-18, 84, 14], [-36, 160, 20], [-32, 240, 22], [0, 316, 20], [50, 378, 17], [106, 414, 14]],
  ground: (x, d) => 6.4 - 2.2 * sstep(20, 140, d) + 3.4 * sstep(320, 450, d),
  sideHills: 17,
  waterLevel: 0.6,
  water: [{ x: 78, d: 226, rx: 76, rd: 122, cos: 0.92, sin: -0.39, wob: 7, wobScale: 26 }],
  green: { x: 140, d: 428, rx: 14.5, rd: 13.5, cos: 0.92, sin: 0.39, wob: 1.4, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 140, v = d - 428;
    return 7.4 + 0.019 * v - 0.004 * u + 0.3 * sstep(0, 8, u * 0.7 - v * 0.7);
  },
  bunkerDepth: 1.05,
  bunkers: [
    { x: -60, d: 218, parts: [[0, 0, 4], [1.2, 6, 3.6]] },
    { x: 22, d: 358, parts: [[0, 0, 3.4], [3.4, 3.4, 3.2]] },
    { x: 130, d: 408, parts: [[0, 0, 3.2], [5, 0.6, 3]] },
    { x: 158, d: 438, parts: [[0, 0, 3.2], [-1, 4.8, 2.8]] },
  ],
  pins: [[138, 424], [145, 431], [134, 430], [142, 435]],
  treeKinds: { pine: { trunkR: 0.24, canR: 2.3, canH: 4.9, canY: 6.4 }, round: { trunkR: 0.28, canR: 2.6, canH: 3.4, canY: 6.0 } },
  heroTrees: [],
  scatterTries: 1050,
  mix: 0.93,
  clearLean: -0.1,
  route: [[-32, 246], [60, 384], [140, 428]],
};
