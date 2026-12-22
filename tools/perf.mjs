// Real-time run at phone size: real touches, frame times, load size. CPU slowed by THROTTLE.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
const rate = +process.argv[2] || 1, size = (process.argv[3] || '390x844').split('x').map(Number), target = process.argv[4];
const srv = target ? null : await preview({ preview: { port: 0 } });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable'); let bytes = 0; cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
if (!target) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 70, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 });
await cdp.send('Emulation.setCPUThrottlingRate', { rate });
const t0 = Date.now(); await page.goto((target || srv.resolvedUrls.local[0]) + '?seed=7'); await page.waitForFunction(() => window.__tp && __tp.s.state === 'title', null, { timeout: 60000 }); const load = Date.now() - t0;
// JS cost per frame without waiting for the software-drawn picture, which a real phone's graphics chip would handle.
const cost = await page.evaluate(() => { document.getElementById('bPlay').click(); const T = {}; const timeit = (name, n, f) => { const a = []; for (let i = 0; i < n; i++) { const t = performance.now(); f(); a.push(performance.now() - t); } a.sort((x, y) => x - y); T[name] = { median: +a[n >> 1].toFixed(2), p95: +a[Math.floor(n * .95)].toFixed(2) }; }; for (let i = 0; i < 900 && __tp.s.state !== 'aim'; i++) __tp.step(1 / 60, false);
  timeit('aim frame', 80, () => __tp.step(1 / 60, false)); timeit('aim + draw calls', 30, () => __tp.step(1 / 60, true));
  const t = performance.now(); __tp.shoot({ c: 0, a: 0, p: 950, k: 90 }); T.shotPlanning = +(performance.now() - t).toFixed(1);
  timeit('flight frame', 200, () => __tp.step(1 / 60, false)); T.info = { ...__tp.renderer.info.render }; return T; });
console.log(JSON.stringify(await page.evaluate(() => window.__boot)));
console.log('cpu x' + rate, size.join('x'), 'load ms', load, 'KB', (bytes / 1024).toFixed(0), JSON.stringify(cost));
await b.close(); if (srv) await srv.close();
