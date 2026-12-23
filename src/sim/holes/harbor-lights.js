// The last par 5, played at night around a city harbor. The fairway runs along the waterfront the long way round.
// An old pier stands in the middle of the water: drive on to it, and one more long carry reaches the green.
import { sstep } from '../dmath.js';

export default {
  id: 'harbor-lights',
  name: 'Harbor Lights',
  role: 'five',
  hard: true,
  par: 5,
  seed: 640,
  bounds: [-128, 142, -28, 540],
  tee: { x: 0, d: 0, h: 11 },
  fairway: [[20, 88, 11], [52, 156, 13], [76, 226, 13], [80, 300, 12], [62, 368, 12], [28, 418, 11]],
  shortcut: [[-8, 214, 8.5], [-10, 262, 9]],
  ground: (x, d) => 5.4 - 1.4 * sstep(20, 120, d) + 1.6 * sstep(420, 480, d),
  sideHills: 5,
  waterLevel: 0,
  water: [
    { x: -40, d: 272, rx: 92, rd: 136, cos: 0.99, sin: 0.1, wob: 6, wobScale: 30 },
    { x: -300, d: 300, rx: 220, rd: 320, wob: 6, wobScale: 30 },
  ],
  sea: { x: -60, d: 300, rx: 760, rd: 1000 },
  islands: [{ x: -9, d: 238, rx: 17, rd: 45, cos: 0.999, sin: 0.04, wob: 1.2, wobScale: 13, h: 3 }],
  green: { x: -22, d: 448, rx: 14.5, rd: 12.5, cos: 0.96, sin: 0.28, wob: 1.3, wobScale: 9 },
  greenHeight(x, d) {
    const u = x + 22, v = d - 448;
    // Three soft levels, stepping up from the water.
    return 5 + 0.007 * v + 0.16 * sstep(-6, -1, v + u * 0.25) + 0.16 * sstep(3, 8, v + u * 0.25) - 0.006 * u;
  },
  bunkerDepth: 1.3,
  bunkers: [
    { x: -3, d: 452, parts: [[0, 0, 3.2], [0.8, 5.4, 2.9]] },
    { x: -30, d: 466, parts: [[0, 0, 3], [4.8, 1.2, 2.8]] },
    { x: 97, d: 236, parts: [[0, 0, 3.6], [1, 6, 3.2]] },
    { x: 44, d: 377, parts: [[0, 0, 3.2]] },
  ],
  pins: [[-22, 446], [-29, 445], [-17, 453], [-25, 454]],
  treeKinds: { round: { trunkR: 0.24, canR: 2.6, canH: 2.2, canY: 4.2 }, palm: { trunkR: 0.22, canR: 3.2, canH: 1.6, canY: 7.4 } },
  scatter: ['round', 'palm'],
  heroTrees: [],
  scatterTries: 160,
  mix: 0.7,
  route: [[66, 200], [60, 366], [-22, 448]],
};
