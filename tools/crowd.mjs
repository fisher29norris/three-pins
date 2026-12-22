// Eight ghosts at once: pictures, and what they cost per frame on a slowed-down processor. crowd.mjs [cpu]
import fs from 'node:fs'; import { decode, encode } from '../src/challenge/codec.js'; import { open } from './play.mjs';
const d = decode(JSON.parse(fs.readFileSync(new URL('../tests/sent-links.json', import.meta.url)))[0].link), names = ['Sam', 'Jo', 'Priya', 'Alexandria', 'Wes', 'Dana', 'Lee', 'Mo'];
const eight = names.map((name, i) => ({ ...d.results[i % 5], id: i + 1, t: i + 1, name, color: i, shots: d.results[i % 5].shots.map((h) => h.map((s, k) => (k ? s : [...s]))) })), link = encode(d.round, eight, Infinity);
const g = await open({ params: 'manual#c=' + link, gfx: 'medium' }), { page } = g, cpu = +process.argv[2] || 1; await page.evaluate(() => localStorage.setItem('tp.taught', 31)); await page.reload(); await page.waitForFunction(() => window.__tp);
await page.click('#iGo'); await page.fill('#wName', 'Me'); const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu }); await page.click('#wGo');
const run = (stop) => page.evaluate((stop) => { const a = []; let n = 0; while (__tp.s.state !== stop && n++ < 2500) { const t = performance.now(); __tp.step(1 / 60); a.push(performance.now() - t); } a.sort((x, y) => x - y); return { frames: n, median: +a[a.length >> 1].toFixed(2), p99: +a[Math.floor(a.length * 0.99)].toFixed(2), worst: +a[a.length - 1].toFixed(1) }; }, stop);
console.log('flyover', await run('aim'), await page.evaluate(() => __tp.ghosts.ends().map((e) => e.name + (e.ready ? '' : '?')).join()));
for (let i = 0; i < 3; i++) { await page.evaluate(() => { const s = __tp.s; __tp.shoot({ c: s.clubI, a: Math.round((s.aim / 6.283185) * 65536) - 200, p: s.putt ? Math.round(s.dist * 80) : 900, k: 60, s: 0 }); }); await run('play'); if (cpu === 1) { await g.run(2.2); await g.snap(`crowd-${i}a`); } console.log('flight', await run('aim')); if (cpu === 1) await g.snap(`crowd-${i}b`); }
// Once a hole is over every ghost must sit where its own phone said it did.
await g.close();
