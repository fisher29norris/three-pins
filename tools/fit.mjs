// The club card must never cut off its words: every club, from every kind of ground, at three phone sizes.
import { open } from './play.mjs';
for (const size of [[320, 568], [375, 667], [390, 844]]) {
  const g = await open({ params: 'manual&seed=7&at=0,0' }), { page } = g; await page.setViewportSize({ width: size[0], height: size[1] });
  await page.evaluate(() => localStorage.setItem('tp.taught', 31)); await page.reload(); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 }); await page.click('#bPlay'); await g.until('aim'); await g.run(1);
  const bad = await page.evaluate(() => {
    const n = document.getElementById('cName'), i = document.getElementById('cInfo'), card = document.getElementById('club'), out = [];
    const fits = (what) => { const c = card.getBoundingClientRect(); for (const e of [n, i]) { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); if (b.right > c.right - 3 || b.bottom > c.bottom - 2 || b.top < c.top + 1) out.push(what + ': ' + e.textContent); } };
    for (const name of ['Driver', '3 Wood', 'Hybrid', 'Pitching Wedge', 'Gap Wedge', 'Sand Wedge', 'Lob Wedge', 'Putter']) for (const t of ['287 of 300 yd · 96%', '187 of 198 yd · Deep rough 62%', '104 yd · Plugged lie 45%', 'Green · 115 ft to hole']) {
      n.textContent = name; i.textContent = t; __tp.fitCard(); fits(name);
    }
    return out;
  });
  console.log(size.join('x'), bad.length ? bad : 'all club names and distances fit'); await page.screenshot({ path: `shots/fit-${size[0]}.jpg`, type: 'jpeg', clip: { x: 0, y: size[1] - 110, width: size[0], height: 110 } }); await g.close();
}
