// A par 4 that turns hard right around a terraced hill. Follow the lower fairway and it is a mid iron in. Carry the
// corner on to the top terrace and it is a wedge, but the terrace is thin, with a wall of vines on one side.
import { sstep } from '../dmath.js';

export default {
  id: 'vintners-bend',
  name: "Vintner's Bend",
  role: 'open',
  hard: true,
  par: 4,
  seed: 1204,
  bounds: [-86, 190, -28, 426],
  tee: { x: 0, d: 0, h: 12 },
  fairway: [[-2, 82, 11], [-8, 150, 14], [-4, 214, 12.5], [18, 268, 12], [64, 312, 10.5]],
  shortcut: [[44, 190, 8], [72, 232, 9], [94, 272, 8]],
  // The hill rises in steps between the tee and the green.
  ground: (x, d) => 6 - 1.6 * sstep(20, 140, d) + 3.2 * sstep(20, 27, x - (d - 150) * 0.25) * sstep(70, 120, d) * sstep(330, 280, d) + 3 * sstep(40, 47, x - (d - 210) * 0.3) * sstep(90, 140, d) * sstep(340, 300, d) + 3.4 * sstep(74, 82, x - (d - 200) * 0.35) * sstep(60, 120, d) * sstep(300, 260, d) + 5.4 * sstep(270, 335, d),
  sideHills: 9,
  waterLevel: -40,
  water: [],
  green: { x: 124, d: 342, rx: 13, rd: 11, cos: 0.86, sin: 0.51, wob: 1.2, wobScale: 9 },
  greenHeight(x, d) {
    // Perched, with a false front that rolls a short ball back down the hill.
    const s = (x - 124) * 0.86 + (d - 342) * 0.51;
    return 13.6 + 0.021 * s - 0.6 * sstep(-6, -14, s);
  },
  bunkerDepth: 1.7,
  bunkers: [
    { x: 112, d: 355, parts: [[0, 0, 3.2], [3.8, 3, 2.9]] },
    { x: 125, d: 325, parts: [[0, 0, 3.1], [4.4, 0.6, 2.8]] },
    { x: -20, d: 226, parts: [[0, 0, 3.6], [2, 5.8, 3.3]] },
    { x: 15, d: 236, parts: [[0, 0, 3.2]] },
    { x: 62, d: 238, parts: [[0, 0, 2.6]] },
  ],
  pins: [[125, 343], [119, 340], [130, 348], [128, 340]],
  treeKinds: { cypress: { trunkR: 0.2, canR: 1.25, canH: 5.4, canY: 6.4 }, round: { trunkR: 0.3, canR: 2.7, canH: 2.0, canY: 4.2 } },
  scatter: ['cypress', 'round'],
  heroTrees: [[28, 152, 'cypress', 1.2], [31, 160, 'cypress', 1.1], [34, 168, 'cypress', 1.25], [144, 357, 'cypress', 1.2], [148, 349, 'cypress', 1.1]],
  scatterTries: 110,
  mix: 0.6,
  route: [[4, 224], [124, 342]],
};
