// A par 5 along a broken beach. The sea cuts in twice, and between the cuts lies a sandbar of fairway with a wreck on
// it. Skip from bar to bar and it is two shots home. Stay up on the grass and the hole bends the long way round.
import { sstep, noise } from '../dmath.js';

export default {
  id: 'castaway-cove',
  name: 'Castaway Cove',
  role: 'five',
  hard: true,
  par: 5,
  seed: 377,
  bounds: [-128, 130, -28, 548],
  tee: { x: 0, d: 0, h: 11 },
  fairway: [[-4, 86, 11], [-26, 168, 13], [-50, 242, 13], [-58, 326, 11.5], [-42, 402, 11], [-10, 442, 10.5]],
  shortcut: [[24, 224, 9.5], [30, 276, 10.5], [28, 318, 8.5]],
  ground: (x, d) => 5 - 1.4 * sstep(20, 150, d) + 1.6 * noise(x / 19, d / 25, 77) * sstep(24, 50, -34 - x) + 1.4 * sstep(450, 505, d),
  sideHills: 8,
  sideShape: (x) => 1 - sstep(-46, -10, x),
  waterLevel: 0,
  water: [
    { x: 660, d: 240, rx: 604, rd: 1500, wob: 10, wobScale: 34 },
    { x: 34, d: 150, rx: 34, rd: 31, wob: 5, wobScale: 17 },
    { x: 30, d: 398, rx: 41, rd: 34, cos: 0.94, sin: 0.34, wob: 5, wobScale: 17 },
    { x: 0, d: 276, rx: 12, rd: 118, path: [[14, 176, 8], [-5, 236, 7], [-6, 300, 7], [4, 380, 8]] },
  ],
  sea: { x: 480, d: 400, rx: 780, rd: 1000 },
  islands: [{ x: 28, d: 270, rx: 19, rd: 66, wob: 3, wobScale: 13, h: 2.7 }],
  green: { x: 40, d: 474, rx: 13, rd: 12, cos: 0.92, sin: -0.39, wob: 1.4, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 40, v = d - 474;
    // Slopes to the sea on the right.
    return 4.6 - 0.019 * u + 0.013 * v + 0.16 * noise(x / 8, d / 8, 31);
  },
  bunkerDepth: 1.25,
  bunkers: [
    { x: 23, d: 470, parts: [[0, 0, 3.2], [0.4, 5.4, 3]] },
    { x: 44, d: 492, parts: [[0, 0, 3], [4.6, -1, 2.8]] },
    { x: -74, d: 250, parts: [[0, 0, 3.6], [2, 6, 3.2]] },
    { x: -30, d: 260, parts: [[0, 0, 3]] },
  ],
  pins: [[39, 472], [45, 469], [35, 479], [43, 478]],
  treeKinds: { palm: { trunkR: 0.24, canR: 3.6, canH: 1.7, canY: 7.6 }, round: { trunkR: 0.28, canR: 2.6, canH: 2.0, canY: 3.6 } },
  scatter: ['palm', 'round'],
  heroTrees: [[24, 334, 'palm', 1]],
  scatterTries: 330,
  mix: 0.75,
  route: [[-42, 236], [-16, 436], [40, 474]],
};
