// The results picture on every kind of last hole, and the hole picker. results.mjs [WxH]
import { open } from './play.mjs'; import { writeFileSync } from 'node:fs';
const size = (process.argv[2] || '390x844').split('x').map(Number);
await Promise.all([0, 1, 2, 3, 4, 5].map(async (h) => {
  const g = await open({ params: `manual&seed=7&hole=${h}`, size }), { page } = g; await g.run(0.3);
  const url = await page.evaluate(async () => { const { drawPicture } = __tp.flow.lab; const pl = [['Sam', 0, [4, 3, 4]], ['Riley', 1, [4, 2, 6]], ['Jo', 3, [5, 4, 5]]].map(([name, color, scores], id) => ({ id, name, color, scores, t: id, shots: [[], [], []] })); return drawPicture({ photo: __tp.flow.G.photo(), rows: __tp.flow.lab.standings(pl), pars: [4, 3, 5], par: 12, mine: [0] }).toDataURL('image/jpeg', 0.9); });
  writeFileSync(`shots/res${h}.jpg`, Buffer.from(url.split(',')[1], 'base64')); if (h === 0) { await page.click('#bFree'); await g.run(0.6); await page.waitForTimeout(600); await g.snap('picker'); } await g.close();
}));
