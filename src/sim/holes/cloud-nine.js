// The shortest hole and the smallest green, on a scrap of rock above the clouds. Only a wedge or a short iron,
// but there is nowhere to miss, and the wind has nothing to stop it.
import { sstep } from '../dmath.js';

export default {
  id: 'cloud-nine',
  name: 'Cloud Nine',
  role: 'three',
  hard: true,
  par: 3,
  seed: 999,
  bounds: [-110, 110, -26, 236],
  tee: { x: 0, d: 0, h: 15 },
  fairway: [[0, 6, 6], [0, 11, 6]],
  ground: () => -9,
  sideHills: 0,
  waterLevel: 0,
  water: [{ x: 0, d: 150, rx: 500, rd: 500 }],
  sea: { x: 0, d: 120, rx: 1100, rd: 1100 },
  islands: [
    { x: 0, d: 0, rx: 17, rd: 20, wob: 3, wobScale: 9, h: 14.2 },
    { x: -5, d: 139, rx: 19, rd: 20, wob: 3, wobScale: 9, h: 9.4 },
    { x: 46, d: 96, rx: 9, rd: 11, wob: 2, wobScale: 7, h: 7 },
    { x: -58, d: 172, rx: 13, rd: 11, wob: 3, wobScale: 7, h: 12 },
  ],
  green: { x: -5, d: 139, rx: 11.5, rd: 12.5, cos: 0.95, sin: 0.31, wob: 1, wobScale: 9 },
  greenHeight(x, d) {
    const u = x + 5, v = d - 139;
    // A saddle: high at the back and the front left, draining out to the right.
    return 10 + 0.0022 * v * v * sstep(-2, 6, v) - 0.013 * u + 0.12 * sstep(4, -6, v);
  },
  bunkerDepth: 1.0,
  bunkers: [{ x: -17.5, d: 133, parts: [[0, 0, 2.3]] }],
  pins: [[-5, 137], [-9, 141], [0, 143], [-3, 132]],
  treeKinds: { pine: { trunkR: 0.2, canR: 1.8, canH: 2.6, canY: 3.9 }, round: { trunkR: 0.2, canR: 2.1, canH: 1.9, canY: 3.9 } },
  heroTrees: [[-11, 11, 'round', 0.9], [11.5, -4, 'round', 1.1], [-19, 149, 'round', 1], [46, 97, 'round', 1.2], [-58, 173, 'round', 1.4], [-63, 168, 'round', 0.9]],
  scatterTries: 0,
  route: [[-5, 139]],
};
