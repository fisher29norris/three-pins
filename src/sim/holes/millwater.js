// A flat par 4 cut up by canals. One runs down the middle and splits the fairway: the left side is narrow but looks
// straight up the green, the right side is wide and leaves a shot over the bunkers. Another canal crosses in front.
import { sstep } from '../dmath.js';

export default {
  id: 'millwater',
  name: 'Millwater',
  role: 'open',
  hard: true,
  par: 4,
  seed: 655,
  bounds: [-74, 88, -28, 446],
  tee: { x: 0, d: 0, h: 10 },
  fairway: [[4, 84, 13], [12, 140, 12], [23, 188, 13.5], [27, 256, 14], [23, 322, 12]],
  shortcut: [[2, 128, 9], [-18, 186, 8.5], [-23, 256, 9], [-21, 320, 9.5]],
  ground: (x, d) => 3.2 - 0.9 * sstep(20, 130, d) + 0.8 * sstep(356, 390, d),
  sideHills: 2.2,
  waterLevel: 0.6,
  water: [
    { x: 0, d: 250, rx: 20, rd: 110, straight: true, path: [[0, 164, 2], [1, 184, 5], [2, 256, 5.5], [1, 345, 5.5]] },
    { x: 5, d: 346, rx: 150, rd: 22, straight: true, path: [[-160, 338, 6], [0, 346, 6], [160, 354, 6]] },
    { x: -56, d: 220, rx: 24, rd: 200, straight: true, path: [[-60, 60, 5.5], [-54, 338, 5.5]] },
  ],
  green: { x: -8, d: 384, rx: 13, rd: 15.5, cos: 0.9, sin: -0.44, wob: 1.2, wobScale: 9 },
  greenHeight(x, d) {
    const u = x + 8, v = d - 384;
    // Falls gently from back left to front right.
    return 4.1 + 0.014 * v - 0.012 * u + 0.16 * sstep(2, 9, v);
  },
  bunkerDepth: 1.4,
  bunkers: [
    { x: 8.5, d: 372, parts: [[0, 0, 3.1], [2.6, 4.4, 3]] },
    { x: -26, d: 388, parts: [[0, 0, 2.9]] },
    { x: 44, d: 238, parts: [[0, 0, 3.4], [-0.8, 5.6, 3.1]] },
    { x: -35, d: 226, parts: [[0, 0, 2.8]] },
  ],
  pins: [[-8, 381], [-4, 377], [-12, 389], [-5, 387]],
  treeKinds: { round: { trunkR: 0.24, canR: 2.5, canH: 3.0, canY: 5.6 }, pine: { trunkR: 0.2, canR: 1.25, canH: 5.6, canY: 7.2 } },
  heroTrees: [],
  scatterTries: 80,
  mix: 0.5,
  route: [[25, 234], [-8, 384]],
};
