// The longest hole. Water crosses twice and there is a small island on the direct line. Hit the island and the
// green is one long shot away; go round and it takes three careful ones, the last over the temple pool.
import { sstep } from '../dmath.js';

export default {
  id: 'sunken-temple',
  name: 'Sunken Temple',
  role: 'five',
  hard: true,
  par: 5,
  seed: 904,
  bounds: [-186, 118, -28, 500],
  tee: { x: 0, d: 0, h: 19 },
  fairway: [[4, 92, 12], [18, 170, 15], [25, 246, 16], [16, 298, 12], [2, 362, 11.5], [-22, 398, 13], [-60, 412, 11]],
  shortcut: [[-45, 220, 13], [-50, 272, 14], [-84, 346, 8], [-111, 410, 9]],
  ground: (x, d) => 7.6 - 3.2 * sstep(14, 120, d) + 2.2 * sstep(400, 490, d),
  sideHills: 12,
  waterLevel: 0.4,
  water: [
    { x: -56, d: 246, rx: 52, rd: 88, wob: 6, wobScale: 24 },
    { x: 60, d: 330, rx: 100, rd: 30, path: [[-40, 318, 10], [10, 330, 9], [70, 336, 9], [170, 322, 12]] },
    { x: -92, d: 424, rx: 10.5, rd: 20, cos: 0.94, sin: -0.34, wob: 2, wobScale: 12 },
  ],
  islands: [{ x: -48, d: 248, rx: 25, rd: 44, cos: 1, sin: 0.1, wob: 2, wobScale: 11, h: 2.6 }],
  green: { x: -122, d: 438, rx: 15, rd: 12.5, cos: 0.88, sin: 0.47, wob: 1.4, wobScale: 9 },
  greenHeight(x, d) {
    const u = x + 122, v = d - 438;
    // A ridge runs through the middle, so the wrong half is a real putt.
    return 6.4 + 0.02 * v + 0.004 * u + 0.34 * sstep(5, 0, Math.abs(u + 1));
  },
  bunkerDepth: 1.3,
  bunkers: [
    { x: 44, d: 262, parts: [[0, 0, 3.6], [-1.4, 6, 3.2]] },
    { x: 4, d: 264, parts: [[0, 0, 2.9]] },
    { x: -46, d: 427, parts: [[0, 0, 3]] },
    { x: -110, d: 452, parts: [[0, 0, 3], [-1.6, 5, 2.8]] },
    { x: -141, d: 434, parts: [[0, 0, 3]] },
  ],
  pins: [[-116, 435], [-128, 440], [-114, 441], [-127, 433]],
  treeKinds: { palm: { trunkR: 0.24, canR: 3.6, canH: 1.7, canY: 8.2 }, round: { trunkR: 0.3, canR: 3.3, canH: 2.9, canY: 5.6 } },
  scatter: ['palm', 'round'],
  heroTrees: [[-71, 226, 'palm', 1.0]],
  scatterTries: 900,
  mix: 0.68,
  clearLean: -0.05,
  route: [[24, 244], [-20, 402], [-122, 438]],
};
