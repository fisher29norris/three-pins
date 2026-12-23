// A hard par 4 on the moor. Deep pot bunkers pinch the fairway exactly where a full drive lands, and a cold burn
// crosses in front of the green. Lay back and it is a long iron over the water; go for it and there are five yards to spare.
import { sstep, noise } from '../dmath.js';

export default {
  id: 'stormkeep',
  name: 'Stormkeep',
  role: 'open',
  hard: true,
  par: 4,
  seed: 512,
  bounds: [-110, 134, -28, 458],
  tee: { x: 0, d: 0, h: 13 },
  fairway: [[0, 92, 11], [-9, 170, 13], [-11, 226, 13.5], [-5, 276, 11], [10, 312, 10]],
  ground: (x, d) => 7.5 - 2.6 * sstep(20, 150, d) + 1.2 * sstep(200, 260, d) - 1.6 * sstep(290, 340, d) + 5.4 * sstep(350, 404, d) + 1.3 * noise(x / 23, d / 29, 91) * sstep(16, 40, x < -6 ? -6 - x : x + 6),
  sideHills: 13,
  // Open ground round the green; the hill the castle stands on starts behind it.
  sideShape: (x, d) => 1 - 0.9 * sstep(100, 48, Math.sqrt((x - 36) * (x - 36) + (d - 388) * (d - 388))),
  waterLevel: 1.1,
  water: [{ x: 10, d: 350, rx: 150, rd: 40, path: [[-150, 330, 5], [-70, 352, 4.5], [-16, 346, 5], [30, 354, 5.5], [72, 378, 5], [150, 396, 5]] }],
  green: { x: 36, d: 400, rx: 13.5, rd: 12.5, cos: 0.93, sin: 0.36, wob: 1.4, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 36, v = d - 400;
    // Tilted hard towards the burn, with a step up to the back tier.
    return 9.2 + 0.019 * v - 0.005 * u + 0.24 * sstep(-2, 7, v - u * 0.2);
  },
  bunkerDepth: 1.75,
  bunkers: [
    { x: -27, d: 240, parts: [[0, 0, 3.6], [2.4, 6, 3.2]] },
    { x: 9, d: 252, parts: [[0, 0, 3.5], [1, 6, 3.2]] },
    { x: -18, d: 281, parts: [[0, 0, 3.4]] },
    { x: 20, d: 389, parts: [[0, 0, 2.8]] },
    { x: 53, d: 398, parts: [[0, 0, 2.8], [0.6, 5, 2.5]] },
  ],
  pins: [[34, 396], [41, 401], [33, 406], [39, 408]],
  treeKinds: { pine: { trunkR: 0.24, canR: 2.4, canH: 4.4, canY: 6.0 }, round: { trunkR: 0.26, canR: 2.7, canH: 2.4, canY: 4.6 } },
  heroTrees: [[-46, 286, 'pine', 1.3]],
  scatterTries: 260,
  mix: 0.7,
  route: [[-10, 224], [36, 400]],
};
