import { open } from './play.mjs';
const shots = JSON.parse(process.argv[2]);
for (const c of shots) {
  const g = await open({ params: `manual&seed=${c.seed ?? 7}&at=${c.at}`, size: c.size || [390, 844] }); const { page, run, until, snap, S } = g;
  await page.evaluate((h) => localStorage.setItem('tp.taught', h), c.hints ?? 3); await page.reload(); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 }); await page.evaluate(()=>{window.__film=1});
  await page.click('#bPlay'); await until('aim'); await run(1.2); await snap(c.n + '-0');
  const s = await S(); console.log(c.n, JSON.stringify(s));
  if (c.pow) {
    await page.evaluate(([p, k, da]) => { const s = __tp.s; const a = Math.round(s.aim / (Math.PI * 2) * 65536) + (da || 0); __tp.shoot({ c: s.clubI, a, p: s.putt ? Math.round(p * s.dist * 100) : Math.round(p * 1000), k }); }, [c.pow, c.k ?? 60, c.da]);
    await until('play'); let i = 1; for (const t of c.t) { await run(t); await snap(c.n + '-' + i++); }
    await until('rest'); await run(.4); await snap(c.n + '-' + i++);
    const r = await page.evaluate(() => { const q = __tp.s.shot; return [q.events.map((e) => e.type).join(), q.holed, q.closest, q.path.length / 360]; }); console.log(r);
    if (c.end) { await until('done'); await run(1); await snap(c.n + '-' + i++); }
  }
  await g.close();
}
