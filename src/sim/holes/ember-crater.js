// A par 3 across a crater of lava. The green is a black shelf, wide but shallow, so distance is everything.
// The smaller shelf short and left is dry, and leaves a chip up over the rim.
import { sstep } from '../dmath.js';

export default {
  id: 'ember-crater',
  name: 'Ember Crater',
  role: 'three',
  hard: true,
  par: 3,
  seed: 418,
  bounds: [-104, 112, -24, 250],
  tee: { x: 0, d: 0, h: 21 },
  fairway: [[0, 9, 6], [0, 14, 6]],
  shortcut: [[-26, 126, 7.5], [-20, 134, 7]],
  ground: (x, d) => 16 - 7 * sstep(12, 60, d) + 9 * sstep(178, 236, d),
  sideHills: 20,
  waterLevel: 0,
  water: [{ x: 4, d: 124, rx: 70, rd: 74, wob: 9, wobScale: 20 }],
  islands: [{ x: 8, d: 162, rx: 27, rd: 19, cos: 0.98, sin: 0.17, wob: 3, wobScale: 10, h: 4.4 }, { x: -23, d: 130, rx: 13, rd: 12, wob: 2, wobScale: 8, h: 2.6 }],
  green: { x: 9, d: 162, rx: 16.5, rd: 9.6, cos: 0.97, sin: 0.24, wob: 1.1, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 9, v = d - 162;
    // Two levels, high on the right.
    return 5 + 0.012 * v + 0.42 * sstep(-3, 6, u);
  },
  bunkerDepth: 1.1,
  bunkers: [{ x: 3, d: 176, parts: [[0, 0, 2.6], [4.6, 0.8, 2.6]] }],
  pins: [[1, 160], [7, 160], [14, 163], [19, 165]],
  treeKinds: { pine: { trunkR: 0.2, canR: 1.9, canH: 3.6, canY: 5.0 }, round: { trunkR: 0.2, canR: 1.9, canH: 3.6, canY: 5.0 } },
  heroTrees: [],
  scatterTries: 90,
  mix: 1,
  route: [[8, 162]],
};
