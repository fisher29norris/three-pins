// Opener. Safe drive goes left of the pond; the bold line carries its far corner
// and leaves a short pitch. The old oak blocks anyone who bails out too far left.
import { sstep } from '../dmath.js';

export default {
  id: 'old-oak',
  name: 'The Old Oak',
  par: 4,
  seed: 21,
  bounds: [-92, 142, -28, 448],
  tee: { x: 0, d: 0, h: 8.4 },
  // [x, d, half width]
  fairway: [[0, 84, 13], [-3, 170, 19], [0, 256, 24], [18, 317, 21], [43, 372, 13]],
  ground: (x, d) => 5.8 - 3.8 * sstep(10, 195, d) + 2.6 * sstep(262, 392, d),
  sideHills: 9,
  waterLevel: 0.35,
  water: [{ x: 56, d: 219, rx: 29, rd: 51, cos: 0.985, sin: 0.17, wob: 3.6, wobScale: 15 }],
  green: { x: 51, d: 395, rx: 13.5, rd: 16, cos: 0.94, sin: 0.34, wob: 1.6, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 51, v = d - 395;
    return 4.9 + v * 0.02 - u * 0.011 + 0.34 * sstep(0, 9, v + u * 0.35) - 0.00055 * u * u;
  },
  bunkerDepth: 1.05,
  bunkers: [
    { x: 34, d: 383, parts: [[0, 0, 3.8], [-2.6, 4, 3.2], [2, -3, 2.8]] },
    { x: 69.5, d: 390, parts: [[0, 0, 3.4], [1.2, 5, 3.6], [0.6, 9.5, 2.5]] },
    { x: -30, d: 262, parts: [[0, 0, 4.4], [1.6, 6.2, 3.9]] },
  ],
  pins: [[50, 389], [46, 398], [57, 396], [53, 404]],
  treeKinds: {
    pine: { trunkR: 0.24, canR: 2.3, canH: 4.6, canY: 6.2 },
    round: { trunkR: 0.28, canR: 3.1, canH: 3.0, canY: 6.0 },
    oak: { trunkR: 0.95, canR: 8.6, canH: 5.2, canY: 10.2 },
  },
  heroTrees: [[-11, 328, 'oak', 1.2]],
  scatterTries: 800,
  // Where the camera and default aim look for each part of the hole: [x, d]
  route: [[-2, 268], [51, 395]],
};
