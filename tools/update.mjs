// An old page must replace itself with the newest version, once, and never mid-shot.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
const srv = await preview({ preview: { port: 0 } }), url = srv.resolvedUrls.local[0];
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), page = await ctx.newPage();
let newest = null, loads = 0;
page.on('framenavigated', () => loads++);
await page.route('**/version.json*', (r) => (newest ? r.fulfill({ json: { build: newest } }) : r.continue()));
const go = async (q) => { loads = 0; await page.goto(url + q); await page.waitForTimeout(2500); return `${page.url().replace(url, '/')} loads ${loads}`; };
console.log('same version      ', await go('?seed=7'));
newest = '99999'; console.log('newer one exists  ', await go('?seed=7'));
newest = null; await page.goto(url + '?seed=7&manual'); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 }); await page.click('#bPlay');
await page.evaluate(() => { for (let i = 0; i < 1500 && __tp.s.state !== 'aim'; i++) __tp.step(1 / 60, false); });
newest = '99999'; loads = 0; await page.evaluate(() => __checkUpdate()); await page.waitForTimeout(800); console.log('mid-hole          ', await page.evaluate(() => __tp.s.state), 'loads', loads);
await page.evaluate(() => document.getElementById('bAgain').click()); await page.waitForTimeout(1500); console.log('then play again   ', page.url().replace(url, '/'), 'loads', loads);
await page.route('**/version.json*', (r) => r.abort()); console.log('no answer         ', await go('?seed=7'), await page.evaluate(() => document.getElementById('app').dataset.state));
await b.close(); await srv.close();
