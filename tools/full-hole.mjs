import { open } from './play.mjs';
const g = await open({ params: 'manual&seed=1234' }); const { page, run, until, snap, S } = g;
await page.evaluate(() => { localStorage.setItem('tp.taught', 3); }); await page.reload(); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 });
await page.click('#bPlay'); await until('settle'); await run(1.35); await snap('f-peek'); await until('aim'); await run(.5);
await page.click('#bLook'); await run(1.5); await snap('f-look'); await page.click('#bLook'); await run(1);
const plan = [[1.0, 700], [.9, 120], [.9, 40], [1.1, 0], [1.1, 0], [1.1, 0], [1.1, 0], [1.1, 0]]; let i = 0;
while ((await S()).state === 'aim' && i < 8) {
  const [p, k] = plan[i]; const s = await S();
  await page.evaluate(([p, k]) => { const s = __tp.s, Y = .9144, C = [230,208,188,170,157,144,131,118,104,86,68,48,24]; const pw = s.putt ? Math.round(p * s.dist * 100 + 25) : Math.min(1000, Math.round(1000 * p * s.dist / Y / C[s.clubI])); __tp.shoot({ c: s.clubI, a: Math.round(s.aim / 6.283185 * 65536), p: pw, k }); }, [p, k]);
  await until('play'); if (i < 2) { await run(1.6); await snap(`f-${i}-air`); await run(3.2); await snap(`f-${i}-land`); }
  await page.evaluate(() => { let t = 0; while (!['aim', 'done'].includes(__tp.s.state) && t++ < 3000) __tp.step(1 / 60, false); });
  const e = await page.evaluate(() => __tp.s.shot.events.map((q) => q.type).join()); await run(.8); await snap(`f-${i}-next`); console.log(i, JSON.stringify(s), e); i++;
}
console.log((await S()).state, (await S()).strokes); await g.close();
