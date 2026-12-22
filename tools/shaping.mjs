// Drives target moving, the gold mark, the timing zone and spin with real touches.
import { open } from './play.mjs';
const g = await open({ params: 'manual&seed=7&at=22,318', size: (process.argv[2] || '390x844').split('x').map(Number) }); const { page, run, until, snap } = g, tag = process.argv[3] || 'z';
await page.evaluate(() => localStorage.setItem('tp.taught', 31)); await page.reload(); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 });
const q = () => page.evaluate(() => { const s = __tp.s; return { state: s.state, club: s.drawn, target: +(s.tgt / .9144).toFixed(1), full: +(s.full / .9144).toFixed(0), aim: +s.aim.toFixed(3), power: +s.power.toFixed(3), locked: s.locked, zone: +s.zone.toFixed(2), speed: s.v && +s.v.toFixed(2), spin: s.spin }; });
const [W, H] = [page.viewportSize().width, page.viewportSize().height];
const drag = async (x0, y0, x1, y1, up = true) => { await page.mouse.move(x0, y0); await page.mouse.down(); for (let i = 1; i <= 20; i++) { await page.mouse.move(x0 + (x1 - x0) * i / 20, y0 + (y1 - y0) * i / 20); await run(1 / 60); } if (up) await page.mouse.up(); };
await page.click('#bPlay'); await until('aim'); await run(1); console.log('start', JSON.stringify(await q())); await snap(tag + '0');
await page.tap('#bLook'); await run(1.2); await snap(tag + '1');
await drag(W / 2, H * .45, W / 2 - 30, H * .57); await run(1); console.log('nearer', JSON.stringify(await q())); await snap(tag + '2');
await drag(W / 2, H * .55, W / 2 + 20, H * .5); await run(.6); console.log('farther', JSON.stringify(await q()));
await page.tap('#cPrev'); await run(.6); console.log('longer club', JSON.stringify(await q())); await page.tap('#cNext'); await run(.5);
await page.tap('#bLook'); await run(1); await page.tap('#bSpin'); await page.tap('#bSpin'); await run(.3); await snap(tag + '3');
// pull until locked
await page.mouse.move(W / 2, H * .66); await page.mouse.down(); let y = H * .66; for (let i = 0; i < 400; i++) { y += 1; await page.mouse.move(W / 2, y); if (i % 6 === 0) await run(1 / 60); if ((await q()).locked) break; } await run(.2); console.log('pulled', JSON.stringify(await q())); await snap(tag + '4');
await page.mouse.up(); await run(.7); console.log('timing', JSON.stringify(await q())); await snap(tag + '5');
await page.evaluate(() => { let i = 0; while (Math.abs(__tp.needle()) > .02 && i++ < 2000) __tp.step(1 / 480); }); await page.mouse.down(); await page.mouse.up(); await run(.9); await snap(tag + '6');
await until('rest'); await run(.3); await snap(tag + '7'); console.log(await page.evaluate(() => { const s = __tp.s.shot; return [JSON.stringify(s.input), s.events.map((e) => e.type).join()]; })); await g.close();
