// A short par 4 on top of a sea cliff made of stone columns. The sea bites deep into the land between the tee and the
// green. Go round with an iron and it is a wedge home, or hit driver over the whole bay and putt for eagle.
import { sstep } from '../dmath.js';

export default {
  id: 'organ-pipes',
  name: 'Organ Pipes',
  role: 'open',
  hard: true,
  par: 4,
  seed: 291,
  bounds: [-118, 128, -28, 370],
  tee: { x: 0, d: 0, h: 27 },
  fairway: [[-14, 74, 9], [-37, 126, 11.5], [-50, 186, 13], [-42, 246, 10]],
  shortcut: [[37, 266, 7.5], [44, 276, 8]],
  ground: (x, d) => 20 - 3.5 * sstep(20, 130, d) + 1.5 * sstep(225, 285, d),
  sideHills: 12,
  sideShape: (x) => 1 - sstep(-74, -40, x),
  waterLevel: 0,
  water: [
    { x: 660, d: 120, rx: 584, rd: 1500, wob: 8, wobScale: 30 },
    { x: 60, d: 160, rx: 73, rd: 87, cos: 0.96, sin: 0.28, wob: 7, wobScale: 21 },
  ],
  sea: { x: 480, d: 300, rx: 780, rd: 1000 },
  green: { x: 46, d: 295, rx: 13.5, rd: 12.5, cos: 0.95, sin: -0.31, wob: 1.3, wobScale: 9 },
  greenHeight(x, d) {
    const u = x - 46, v = d - 295;
    // A bowl on the left that gathers, and a crown on the right that throws the ball at the sea.
    return 18.2 + 0.014 * v + 0.0021 * u * u * sstep(1, -4, u) - 0.022 * u * sstep(2, 8, u);
  },
  bunkerDepth: 1.7,
  bunkers: [
    { x: 26, d: 284, parts: [[0, 0, 3], [-1.6, 4.8, 2.8]] },
    { x: 42, d: 314, parts: [[0, 0, 3], [4.8, 0.4, 2.7]] },
    { x: -27, d: 204, parts: [[0, 0, 3.2]] },
    { x: -63, d: 208, parts: [[0, 0, 3.4], [1.6, 5.6, 3]] },
  ],
  pins: [[43, 294], [48, 290], [41, 300], [52, 298]],
  treeKinds: { juniper: { trunkR: 0.22, canR: 2.3, canH: 1.8, canY: 3.0 }, round: { trunkR: 0.22, canR: 2.3, canH: 1.7, canY: 3.1 } },
  scatter: ['juniper', 'round'],
  heroTrees: [],
  scatterTries: 90,
  clearing: { x: 2, d: 250, rx: 46, rd: 40 },
  mix: 0.7,
  route: [[-48, 190], [46, 295]],
};
