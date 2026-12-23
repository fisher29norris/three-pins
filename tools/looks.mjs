// Pictures of a hole from the start screen, the fly-over, the tee, in the air and further on. looks.mjs <hole numbers> [WxH]
import { open } from './play.mjs';
const size = (process.argv[3] || '390x844').split('x').map(Number);
await Promise.all((process.argv[2] || '0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17').split(',').map(async (h) => {
  const g = await open({ params: `manual&seed=7&hole=${h}`, size, dpr: +process.env.DPR || 1 }), { page, run, until, snap } = g;
  await page.evaluate(() => localStorage.setItem('tp.taught', 31)); await run(0.5); await snap(`h${h}-title`);
  await page.evaluate(() => __tp.flow.G.free()); await run(1.5); await snap(`h${h}-fly`); await run(2.4); await snap(`h${h}-fly2`);
  await until('aim'); await run(0.8); await snap(`h${h}-tee`);
  await page.evaluate(() => { const s = __tp.s; __tp.shoot({ c: s.clubI, a: Math.round((s.aim / 6.283185) * 65536), p: 960, k: 30, s: 0 }); });
  await until('play'); await run(1.6); await snap(`h${h}-air`); await until('aim'); await run(0.8); await snap(`h${h}-next`); await g.close();
}));
