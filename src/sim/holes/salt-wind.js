// A seaside opener with room to miss on the left. The bold drive hugs the shore and carries the cross bunkers,
// leaving a flick to the green. The safe one stops short of them.
import { sstep, noise } from '../dmath.js';

export default {
  id: 'salt-wind',
  name: 'Salt Wind',
  role: 'open',
  par: 4,
  seed: 240,
  bounds: [-88, 112, -28, 500],
  tee: { x: 0, d: 0, h: 10.5 },
  fairway: [[4, 78, 14], [6, 160, 22], [2, 232, 21], [10, 296, 15], [22, 340, 13]],
  ground: (x, d) => 5.4 - 1.6 * sstep(20, 160, d) + 1.8 * sstep(280, 360, d) + 1.5 * noise(x / 21, d / 26, 77) * sstep(18, 40, (x < 4 ? 4 - x : x - 4)),
  sideHills: 6,
  sideShape: (x, d) => (1 - sstep(-12, 26, x)) * (1 - 0.75 * sstep(376, 420, d)),
  waterLevel: 0,
  water: [{ x: 646, d: 190, rx: 600, rd: 1500, wob: 13, wobScale: 38 }, { x: 150, d: 656, rx: 330, rd: 230, wob: 12, wobScale: 34 }],
  sea: { x: 480, d: 500, rx: 760, rd: 900 },
  islands: [{ x: 76, d: 452, rx: 19, rd: 14, cos: 1, sin: 0, wob: 4, wobScale: 9, h: 4.6 }],
  green: { x: 25, d: 364, rx: 14, rd: 15, cos: 0.96, sin: 0.28, wob: 1.6, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 25, v = d - 364;
    return 6.2 + 0.016 * v - 0.013 * u + 0.18 * noise(x / 9, d / 9, 31);
  },
  bunkerDepth: 1.45,
  bunkers: [
    { x: -5, d: 246, parts: [[0, 0, 3], [3.4, 1.4, 2.8]] },
    { x: 14, d: 252, parts: [[0, 0, 3.1], [2.6, 3, 2.6]] },
    { x: 6, d: 346, parts: [[0, 0, 3], [-0.6, 4.4, 2.8]] },
    { x: 42, d: 354, parts: [[0, 0, 2.9]] },
    { x: -26, d: 188, parts: [[0, 0, 3.4], [-3, 3.4, 2.8]] },
  ],
  pins: [[25, 362], [20, 368], [30, 369], [27, 355]],
  treeKinds: { round: { trunkR: 0.28, canR: 3.1, canH: 3.0, canY: 6.0 } },
  heroTrees: [],
  scatterTries: 0,
  route: [[3, 226], [25, 364]],
};
