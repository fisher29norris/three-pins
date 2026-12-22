// A real first-time run with real touches in real time: title to a finished first shot.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
const srv = await preview({ preview: { port: 0 } });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const size of [[320, 568], [375, 553], [430, 932]]) {
  const ctx = await b.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const st = () => page.evaluate(() => ({ s: __tp.s.state, p: __tp.s.power, a: __tp.s.aim, st: __tp.s.strokes }));
  await page.goto(srv.resolvedUrls.local[0] + '?seed=7'); await page.waitForFunction(() => window.__tp && __tp.s.state === 'title'); const n = size.join('x'), pic = (k) => page.screenshot({ path: `shots/t-${n}-${k}.jpg`, type: 'jpeg', quality: 80 }); await pic(0);
  await page.tap('#bPlay'); await page.waitForTimeout(800); await page.touchscreen.tap(size[0] / 2, size[1] / 2);
  await page.waitForFunction(() => __tp.s.state === 'aim', null, { timeout: 20000 }); await page.waitForTimeout(500); await pic(1); const a0 = await st();
  const cx = size[0] / 2, y0 = size[1] * .72; await touch('touchStart', cx, size[1] * .5); for (let i = 1; i < 10; i++) await touch('touchMove', cx + i * 6, size[1] * .5); await touch('touchEnd'); const a1 = await st();
  await touch('touchStart', cx, y0); for (let i = 1; i < 60; i++) { await touch('touchMove', cx, Math.min(size[1] - 6, y0 + i * 5)); } await page.waitForTimeout(150); await pic(2); const a2 = await st(); await touch('touchEnd'); await page.waitForTimeout(500); const a3 = await st(); await pic(3);
  await touch('touchStart', cx, y0); await touch('touchEnd'); await page.waitForTimeout(700); const a4 = await st(); await pic(4);
  console.log(n, 'aim', a0.a.toFixed(3), '->', a1.a.toFixed(3), 'max power', a2.p.toFixed(2), a2.s, a3.s, a4.s, 'strokes', a4.st); await ctx.close();
}
await b.close(); await srv.close();
