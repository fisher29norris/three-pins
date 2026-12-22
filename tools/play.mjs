// Drives the built game in a phone-sized browser and saves screenshots to shots/.
import { chromium, devices } from 'playwright-core';
import { preview } from 'vite';
export async function open({ size = [390, 844], params = 'manual&seed=7', dpr = 2, gfx = process.env.GFX || 'high' } = {}) {
  const srv = await preview({ preview: { port: 0 } });
  const url = srv.resolvedUrls.local[0];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
  if (gfx) await ctx.addInitScript((q) => localStorage.setItem('tp.gfx', q), gfx);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/Driver Message/.test(m.text()) && console.log('console', m.text().slice(0, 400)));
  await page.goto(url + '?' + params);
  await page.waitForFunction(() => window.__tp, null, { timeout: 60000 });
  const run = (sec, dt = 1 / 60) => page.evaluate(([s, d]) => { for (let t = 0; t < s; t += d) __tp.step(d, false); }, [sec, dt]);
  const until = (st, max = 40) => page.evaluate(([s, m]) => { let t = 0; while (__tp.s.state !== s && t < m) { __tp.step(1 / 60, false); t += 1 / 60; } return +t.toFixed(2); }, [st, max]);
  const snap = async (name) => { await page.evaluate(() => { __tp.step(0.0001, true); }); await page.waitForTimeout(420); await page.evaluate(() => __tp.step(0.0001, true)); await page.screenshot({ path: `shots/${name}.jpg`, type: 'jpeg', quality: 82 }); };
  const S = (f) => page.evaluate(f || (() => { const s = __tp.s; return { state: s.state, ball: s.ball, strokes: s.strokes, club: s.clubI, putt: s.putt, dist: s.dist, power: s.power, putMax: s.putMax }; }));
  return { page, run, until, snap, S, close: async () => { await b.close(); await srv.close(); } };
}
