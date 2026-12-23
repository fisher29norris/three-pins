// Plays a whole hole and pictures every shot: over the ball, in the air, landing. walk.mjs <holes> [WxH]. Output shots/w<hole>-<n>.jpg
import { open } from './play.mjs';
const size = (process.argv[3] || '390x844').split('x').map(Number);
await Promise.all((process.argv[2] || '0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17').split(',').map(async (h) => {
  const g = await open({ params: `manual&seed=${process.env.SEED || 9}&hole=${h}`, size, dpr: +process.env.DPR || 1 }), { page, run, until, snap } = g; await page.evaluate((h) => { localStorage.setItem('tp.taught', 31); __tp.flow.G.free(+h); }, h);
  let n = 0; const pic = () => snap(`w${h}-${String(n++).padStart(2, '0')}`);
  for (let i = 0; i < 6; i++) {
    await until('aim'); await run(0.8); const s = await page.evaluate(() => { const s = __tp.s; return { state: s.state, putt: s.putt, dist: s.dist, tgt: s.tgt }; }); if (s.state !== 'aim') break; await pic();
    if (i < 3 && !s.putt) { await page.click('#bLook'); await run(1.2); await pic(); await page.click('#bLook'); await run(1); }
    await page.evaluate((i) => { const s = __tp.s; __tp.shoot({ c: s.clubI, a: Math.round((s.aim / 6.283185) * 65536) + (i % 2 ? 90 : -120), p: s.putt ? Math.round(s.dist * 103 + 20) : Math.min(1000, Math.round((1000 * s.tgt) / s.full)), k: i % 2 ? 20 : -30, s: 0 }); }, i);
    await until('play'); const T = await page.evaluate(() => __tp.s.T); if (!s.putt) { await run(T * 0.33); await pic(); await run(T * 0.3); await pic(); } await until('rest'); await run(0.5); await pic();
  }
  console.log(h, n, await page.evaluate(() => __tp.s.state)); await g.close();
}));
