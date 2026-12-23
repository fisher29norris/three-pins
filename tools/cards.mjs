// Draws the small pictures for the hole picker (public/holes) from each hole's start-screen view.
import { mkdirSync } from 'node:fs'; import { open } from './play.mjs'; import { HOLES } from '../src/sim/holes/index.js';
mkdirSync('public/holes', { recursive: true });
const aim = { 'old-oak': [38, -4], 'lantern-island': [38, 5], 'redleaf-river': [40, 9], 'salt-wind': [40, 9], 'copper-canyon': [46, 14], snowline: [48, 26], stormkeep: [44, 2], 'northern-light': [50, 10], 'sunken-temple': [44, 2], 'ember-crater': [50, 12], millwater: [44, 2], 'giants-hollow': [52, 14], 'cloud-nine': [46, 6], 'vintners-bend': [44, 4], 'castaway-cove': [46, 8], 'white-quarry': [50, 10], 'organ-pipes': [48, 12], 'harbor-lights': [54, -15] };
await Promise.all(HOLES.map(async (h, i) => {
  const g = await open({ params: `manual&seed=7&hole=${i}`, size: [228, 228], dpr: 2 }); await g.run(0.5);
  const url = await g.page.evaluate(([fov, up]) => { const { camera: c, renderer: r, scene: s } = __tp, v = __tp.s; c.fov = fov; c.aspect = 1; c.updateProjectionMatrix(); c.lookAt(v.look[0], v.look[1] - 10 + up * 0.6, v.look[2]); c.updateMatrixWorld(); r.render(s, c); const o = document.createElement('canvas'); o.width = o.height = 228; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, 228, 228); return o.toDataURL('image/jpeg', 0.8); }, aim[h.id]);
  (await import('node:fs')).writeFileSync(`public/holes/${h.id}.jpg`, Buffer.from(url.split(',')[1], 'base64')); await g.close();
}));
