// Short par 3 to an island green at dusk. The green is a saucer: its back slope feeds the ball down to the cup,
// so the brave line is long and spinning back. Short is wet. Long and left leaves a slippery putt.
import { sstep } from '../dmath.js';

export default {
  id: 'lantern-island',
  name: 'Lantern Island',
  role: 'three',
  par: 3,
  seed: 63,
  bounds: [-96, 104, -24, 246],
  tee: { x: 0, d: 0, h: 9.6 },
  fairway: [[0, 12, 7], [1, 24, 8]],
  shortcut: [[2, 140, 13], [6, 160, 13]],
  ground: (x, d) => 7.2 - 5.4 * sstep(8, 48, d) + 3.5 * sstep(180, 240, d),
  sideHills: 15,
  waterLevel: 0,
  water: [{ x: 4, d: 128, rx: 72, rd: 84, wob: 7, wobScale: 24 }],
  islands: [{ x: 3, d: 151, rx: 27, rd: 27, h: 1.15, wob: 3, wobScale: 12 }],
  green: { x: 5, d: 150, rx: 14, rd: 15.5, cos: 0.97, sin: -0.24, wob: 1.2, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 5, v = d - 150, q = v + 2;
    // A shallow bowl, open at the front, with a shoulder at the back that sends the ball home.
    return 1.75 + 0.0019 * u * u + (q > 0 ? 0.0042 * q * q : 0.0004 * q * q) + 0.1 * sstep(5, 12, q);
  },
  bunkerDepth: 0.95,
  bunkers: [{ x: -13.5, d: 146, parts: [[0, 0, 3.1], [0.6, 4.6, 2.7]] }, { x: 21.5, d: 158, parts: [[0, 0, 2.8], [-1.6, 3.8, 2.6]] }],
  pins: [[5, 148], [1, 151], [9.5, 150], [5, 141]],
  treeKinds: {
    pine: { trunkR: 0.24, canR: 2.3, canH: 4.6, canY: 6.2 },
    round: { trunkR: 0.28, canR: 3.1, canH: 3.0, canY: 6.0 },
    oak: { trunkR: 0.95, canR: 8.6, canH: 5.2, canY: 10.2 },
  },
  heroTrees: [[-11, 169, 'oak', 0.62]],
  scatterTries: 760,
  mix: 0.55,
  route: [[5, 150]],
};
