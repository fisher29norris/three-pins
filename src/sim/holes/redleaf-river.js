// Par 5 round a river gorge. The safe way bends left and takes three good shots. The shelf across the river
// is a long, narrow carry, but from there the green is one iron away.
import { sstep } from '../dmath.js';

export default {
  id: 'redleaf-river',
  name: 'Redleaf River',
  role: 'five',
  par: 5,
  seed: 118,
  bounds: [-112, 158, -28, 492],
  tee: { x: 0, d: 0, h: 11.4 },
  fairway: [[-6, 92, 13], [-26, 170, 18], [-42, 250, 22], [-32, 330, 19], [4, 396, 16], [48, 432, 13]],
  shortcut: [[52, 214, 11], [58, 252, 13.5], [62, 286, 10]],
  ground: (x, d) => 8 - 2.4 * sstep(20, 190, d) + 1.6 * sstep(300, 430, d) + 1.4 * sstep(30, 80, x) * sstep(180, 230, d) * (1 - sstep(300, 350, d)),
  sideHills: 10,
  waterLevel: -3.2,
  water: [{ x: 60, d: 230, rx: 140, rd: 180, path: [[176, 84, 8], [96, 104, 8], [44, 142, 9], [12, 196, 10], [8, 262, 10], [22, 322, 10], [58, 360, 9.5], [104, 378, 9], [180, 380, 9]] }],
  green: { x: 90, d: 440, rx: 15, rd: 13.5, cos: 0.9, sin: -0.43, wob: 1.5, wobScale: 10 },
  greenHeight(x, d) {
    const u = x - 90, v = d - 440;
    // Two levels: a lower front left, and a shelf at the back right.
    return 6.6 + 0.014 * v - 0.006 * u + 0.42 * sstep(-3, 5, v * 0.8 + u * 0.6);
  },
  bunkerDepth: 1.1,
  bunkers: [
    { x: -66, d: 262, parts: [[0, 0, 4.2], [1.4, 6, 3.6]] },
    { x: 71, d: 428, parts: [[0, 0, 3.4], [3.6, -2.8, 3]] },
    { x: 98, d: 460, parts: [[0, 0, 3.6], [-5, 0.8, 3]] },
    { x: 79, d: 262, parts: [[0, 0, 3.2], [0.8, 4.6, 2.8]] },
  ],
  pins: [[86, 435], [93, 445], [97, 440], [84, 443]],
  treeKinds: {
    pine: { trunkR: 0.24, canR: 2.3, canH: 4.6, canY: 6.2 },
    round: { trunkR: 0.28, canR: 3.1, canH: 3.0, canY: 6.0 },
    oak: { trunkR: 0.95, canR: 8.6, canH: 5.2, canY: 10.2 },
  },
  heroTrees: [[-5, 372, 'round', 1.6]],
  scatterTries: 1150,
  mix: 0.24,
  clearLean: -0.05,
  route: [[-42, 254], [-6, 382], [90, 440]],
};
