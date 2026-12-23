// A par 3 from the rim of a marble quarry down to its floor. A flooded pit fills the left half and the green hangs
// over it. Right is dry, but it leaves a chip back down towards the water. The long drop makes every club a guess.
import { sstep } from '../dmath.js';

// The quarry is cut in steps. Distance out from the middle of the pit, in metres past the first step.
const out = (x, d) => {
  const u = (x - 2) / 1.02, v = (d - 138) / 1.45;
  return Math.sqrt(u * u + v * v);
};

export default {
  id: 'white-quarry',
  name: 'White Quarry',
  role: 'three',
  hard: true,
  par: 3,
  seed: 733,
  bounds: [-108, 112, -26, 268],
  tee: { x: 0, d: 0, h: 38 },
  fairway: [[0, 8, 6], [0, 13, 6]],
  shortcut: [[34, 160, 7], [36, 176, 7.5]],
  ground: (x, d) => { const q = out(x, d); return 4 + 8.5 * sstep(54, 57, q) + 8.5 * sstep(66, 69, q) + 9 * sstep(78, 81, q) + 7 * sstep(90, 93, q); },
  sideHills: 0,
  waterLevel: 0,
  water: [{ x: -9, d: 139, rx: 31, rd: 57, cos: 0.98, sin: -0.2, wob: 4, wobScale: 15 }],
  green: { x: 12, d: 188, rx: 10.5, rd: 15, cos: 0.94, sin: 0.34, wob: 1.2, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 12, v = d - 188;
    // Falls towards the water, with a shelf at the back.
    return 3.6 + 0.017 * u + 0.006 * v + 0.34 * sstep(1, 8, v);
  },
  bunkerDepth: 1.3,
  bunkers: [{ x: 26, d: 194, parts: [[0, 0, 3], [-0.6, 5, 2.8]] }, { x: 0, d: 204, parts: [[0, 0, 2.7]] }],
  pins: [[10, 182], [14, 180], [12, 194], [8, 189]],
  treeKinds: { cypress: { trunkR: 0.18, canR: 1.0, canH: 3.8, canY: 4.6 }, round: { trunkR: 0.22, canR: 2.2, canH: 1.7, canY: 3.6 } },
  scatter: ['cypress', 'round'],
  heroTrees: [[47, 184, 'round', 1], [40, 210, 'cypress', 1], [-101, 92, 'cypress', 1.3], [-103, 104, 'cypress', 1.1], [-100, 176, 'round', 1.2], [103, 84, 'cypress', 1.2], [105, 97, 'cypress', 1.4], [102, 188, 'round', 1.3], [-26, 12, 'cypress', 1.2], [27, 8, 'cypress', 1.3], [30, 0, 'round', 1.1]],
  scatterTries: 0,
  route: [[12, 188]],
};
