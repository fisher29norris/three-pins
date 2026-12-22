// What each graphics level draws, and how it looks from the same spot.
import { open } from './play.mjs';
const q = process.argv[2], g = await open({ params: 'manual&seed=7&at=' + (process.argv[3] || '30,300'), gfx: q }); await g.page.evaluate(() => localStorage.setItem('tp.taught', 31)); await g.page.reload(); await g.page.waitForFunction(() => window.__tp, null, { timeout: 60000 });
await g.page.click('#bPlay'); await g.until('aim'); await g.run(1); await g.snap('l-' + q); console.log(q, JSON.stringify(await g.page.evaluate(() => ({ ...__tp.s.info, scale: __tp.s.scale, level: __tp.quality.level, gpu: __tp.quality.gpu.slice(0, 40) })))); await g.close();
