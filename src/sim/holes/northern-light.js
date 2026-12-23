// A long par 3 on a winter night. The green is a thin finger between black water and a deep bunker, turned so the
// front is the only easy way in. There is dry land short and left for anyone who would take a four.
import { sstep } from '../dmath.js';

export default {
  id: 'northern-light',
  name: 'Northern Light',
  role: 'three',
  hard: true,
  par: 3,
  seed: 733,
  bounds: [-100, 118, -24, 282],
  tee: { x: 0, d: 0, h: 15 },
  fairway: [[0, 9, 6], [0, 14, 6]],
  shortcut: [[-30, 146, 9], [-26, 168, 9]],
  ground: (x, d) => 11 - 7.6 * sstep(12, 90, d) + 4 * sstep(205, 270, d) + 11 * sstep(52, 16, Math.sqrt((x + 14) * (x + 14) + (d - 312) * (d - 312))), // the observatory's hill
  sideHills: 10,
  waterLevel: 0,
  water: [{ x: 38, d: 118, rx: 62, rd: 62, wob: 6, wobScale: 22 }, { x: 40.5, d: 190, rx: 35, rd: 44, wob: 3, wobScale: 15 }],
  sea: { x: 40, d: 146, rx: 80, rd: 106 },
  green: { x: -6, d: 188, rx: 8.7, rd: 16.5, cos: 0.97, sin: -0.24, wob: 1, wobScale: 9 },
  greenHeight(x, d) {
    const u = x + 6, v = d - 188;
    // Runs away to the water on the right, with a back shelf.
    return 3.5 - 0.0125 * u + 0.008 * v + 0.2 * sstep(0, 10, v);
  },
  bunkerDepth: 1.5,
  bunkers: [{ x: -21, d: 186, parts: [[0, 0, 3], [0.6, 5.4, 3], [1, -5, 2.7]] }, { x: -4, d: 212, parts: [[0, 0, 3]] }],
  pins: [[-7, 181], [-3, 188], [-6, 195], [-4, 200]],
  treeKinds: { pine: { trunkR: 0.24, canR: 2.3, canH: 4.9, canY: 6.4 }, round: { trunkR: 0.28, canR: 2.6, canH: 3.4, canY: 6.0 } },
  heroTrees: [],
  scatterTries: 700,
  mix: 1,
  clearing: { x: -14, d: 282, rx: 13, rd: 42 }, // so the observatory shows from the green
  route: [[-6, 188]],
};
