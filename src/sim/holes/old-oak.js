// Opener. Safe drive goes left of the pond; the bold line carries its far corner
// and leaves a short pitch. The old oak blocks anyone who bails out too far left.
import { sstep } from '../dmath.js';

export default {
  id: 'old-oak',
  name: 'The Old Oak',
  par: 4,
  seed: 21,
  bounds: [-78, 118, -28, 352],
  tee: { x: 0, d: 0, h: 7.2 },
  // [x, d, half width]
  fairway: [[0, 62, 11], [-2, 130, 16], [0, 195, 20], [14, 243, 18], [33, 284, 12]],
  ground: (x, d) => 5.4 - 3.4 * sstep(10, 150, d) + 2.2 * sstep(200, 300, d),
  sideHills: 8,
  waterLevel: 0.35,
  water: [{ x: 43, d: 168, rx: 23, rd: 40, cos: 0.985, sin: 0.17, wob: 3.2, wobScale: 13 }],
  green: { x: 39, d: 303, rx: 13, rd: 15.5, cos: 0.94, sin: 0.34, wob: 1.6, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 39, v = d - 303;
    return 4.5 + v * 0.02 - u * 0.011 + 0.34 * sstep(0, 9, v + u * 0.35) - 0.00055 * u * u;
  },
  bunkerDepth: 1.05,
  bunkers: [
    { x: 23, d: 291, parts: [[0, 0, 3.6], [-2.6, 4, 3], [2, -3, 2.6]] },
    { x: 57, d: 298, parts: [[0, 0, 3.2], [1.2, 5, 3.4], [0.6, 9.5, 2.4]] },
    { x: -25, d: 196, parts: [[0, 0, 3.8], [1.4, 5.4, 3.4]] },
  ],
  pins: [[38, 297], [34, 306], [45, 304], [41, 312]],
  treeKinds: {
    pine: { trunkR: 0.24, canR: 2.3, canH: 4.6, canY: 6.2 },
    round: { trunkR: 0.28, canR: 3.1, canH: 3.0, canY: 6.0 },
    oak: { trunkR: 0.95, canR: 8.6, canH: 5.2, canY: 10.2 },
  },
  heroTrees: [[-6, 250, 'oak', 1]],
  scatterTries: 520,
  // Where the camera and default aim look for each part of the hole: [x, d]
  route: [[-1, 206], [39, 303]],
};
