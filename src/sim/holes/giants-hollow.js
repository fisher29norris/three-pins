// A par 5 through trees too tall to fly. One stands in the middle of the first landing area. The fairway swings wide
// to the left; the straight line home runs between two more giants and over the creek.
import { sstep } from '../dmath.js';

export default {
  id: 'giants-hollow',
  name: 'Giants Hollow',
  role: 'five',
  hard: true,
  par: 5,
  seed: 871,
  bounds: [-112, 134, -28, 524],
  tee: { x: 0, d: 0, h: 11 },
  fairway: [[0, 84, 13], [-8, 170, 17], [-20, 244, 19], [-30, 318, 13], [-10, 384, 12.5], [22, 418, 12]],
  shortcut: [[6, 300, 7], [40, 396, 8]],
  ground: (x, d) => 6.5 - 2.4 * sstep(20, 150, d) + 1.4 * sstep(230, 310, d) + 3 * sstep(430, 500, d),
  sideHills: 12,
  waterLevel: 0.6,
  water: [{ x: 20, d: 400, rx: 150, rd: 60, path: [[-150, 344, 4.5], [-70, 350, 4], [-28, 352, 4], [4, 362, 4], [34, 412, 4.5], [70, 446, 5.5], [150, 456, 5]] }],
  green: { x: 60, d: 478, rx: 15, rd: 13, cos: 0.8, sin: 0.6, wob: 1.4, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 60, v = d - 478;
    return 6.6 + 0.017 * v - 0.008 * u + 0.22 * sstep(0, 8, u * 0.6 + v);
  },
  bunkerDepth: 1.3,
  bunkers: [
    { x: 42, d: 474, parts: [[0, 0, 3.2], [1.4, 5, 2.8]] },
    { x: 78, d: 470, parts: [[0, 0, 3]] },
    { x: 8, d: 436, parts: [[0, 0, 3.2]] },
  ],
  pins: [[58, 475], [65, 481], [55, 481], [63, 473]],
  treeKinds: { giant: { trunkR: 1.7, canR: 6.4, canH: 9, canY: 31 }, elder: { trunkR: 7, canR: 23, canH: 19, canY: 63 }, pine: { trunkR: 0.24, canR: 2.4, canH: 4.4, canY: 6.0 } },
  scatter: ['giant', 'pine'],
  heroTrees: [[-13, 214, 'giant', 1.05], [6, 352, 'giant', 1.1], [36, 344, 'giant', 1.15], [-46, 262, 'giant', 1.0], [16, 262, 'giant', 1.0], [82, 546, 'elder', 1]],
  scatterTries: 520,
  mix: 0.42,
  route: [[-26, 246], [-8, 386], [60, 478]],
};
