// Plays a round frame by frame and lists every frame that does something a phone would trip over:
// building shaders, sending big textures or meshes, reading the screen back, sudden camera jumps. audit.mjs [dist folder] [holes]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright-core';
const dir = path.resolve(process.argv[2] || 'dist'), holes = +process.argv[3] || 2, ghosts = process.argv.includes('ghosts'), only = process.env.HOLE, MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', woff2: 'font/woff2', svg: 'image/svg+xml', jpg: 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(dir, q.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[f.split('.').pop()] || 'text/plain' }); r.end(b); }); }).listen(0); await new Promise((r) => srv.on('listening', r));
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), page = await ctx.newPage(); page.on('pageerror', (e) => console.log('ERR', e.message));
await page.addInitScript(() => {
  try { localStorage.setItem('tp.gfx', 'high'); localStorage.setItem('tp.taught', 31); } catch {} const E = (window.__ev = []); const P = WebGL2RenderingContext.prototype;
  const wrap = (n, f) => { const o = P[n]; P[n] = function (...a) { const m = f(a); if (m) E.push(m); return o.apply(this, a); }; };
  wrap('linkProgram', () => 'shader'); wrap('readPixels', () => 'readback'); wrap('generateMipmap', () => 'mipmap');
  for (const n of ['texImage2D', 'texSubImage2D', 'texStorage2D']) wrap(n, (a) => { const s = a[a.length - 1], w = n === 'texSubImage2D' ? (a.length > 7 ? a[4] : s?.width) : n === 'texStorage2D' ? a[3] : a.length > 6 ? a[3] : s?.width; return w >= 128 ? `${n} ${w}` : ''; });
  wrap('renderbufferStorageMultisample', (a) => 'buffer ' + a[3]); wrap('bufferData', (a) => { const n = a[1]?.byteLength ?? a[1]; return n > 60000 ? `mesh ${Math.round(n / 1024)}KB` : ''; }); wrap('bufferSubData', (a) => { const n = a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : a[2]?.byteLength; return n > 40000 ? `update ${Math.round(n / 1024)}KB` : ''; });
});
let hash = ''; if (ghosts) hash = '#c=' + JSON.parse(fs.readFileSync(new URL('../tests/sent-links.json', import.meta.url)))[0].link;
await page.goto(`http://localhost:${srv.address().port}/?manual&seed=7${only ? '&hole=' + only : ''}${hash}`); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 });
const out = await page.evaluate(async ([holes, ghosts, only]) => {
  const log = [], $ = (i) => document.getElementById(i), cam = []; let f = 0, last = null, lastState = '';
  const frame = () => { __ev.length = 0; const t = performance.now(); __tp.step(1 / 60, f % 2 === 0 || __tp.s.state !== lastState); const js = performance.now() - t, s = __tp.s, ev = {}; __ev.forEach((e) => (ev[e] = (ev[e] || 0) + 1)); const list = Object.entries(ev).map(([k, n]) => (n > 1 ? `${k} x${n}` : k));
    const c = s.cam, l = s.look, d = [l[0] - c[0], l[1] - c[1], l[2] - c[2]], n = Math.hypot(...d), dir = d.map((v) => v / n); if (last) { const mv = Math.hypot(c[0] - last.c[0], c[1] - last.c[1], c[2] - last.c[2]), tn = Math.acos(Math.min(1, dir[0] * last.dir[0] + dir[1] * last.dir[1] + dir[2] * last.dir[2])) * 57.3; if (mv > 2.2) list.push(`camera moves ${mv.toFixed(1)}m`); if (tn > 3) list.push(`camera turns ${tn.toFixed(1)}deg`); } last = { c, dir };
    if (list.length) log.push([f, s.state, list.join(', ')]); lastState = s.state; f++; };
  const until = (q, m = 3000) => { while (!q(__tp.s.state) && m--) frame(); };
  for (let i = 0; i < 90; i++) frame(); // a quick player: a second and a half on the start screen
  if (ghosts) { $('iGo').click(); $('wName').value = 'Me'; $('wName').dispatchEvent(new Event('input')); for (let i = 0; i < 60; i++) frame(); $('wGo').click(); } else if (only) __tp.flow.G.free(+only); else $('bPlay').click();
  for (let h = 0; h < holes; h++) {
    for (let k = 0; k < 9; k++) { until((s) => s === 'aim' || s === 'done'); if (__tp.s.state !== 'aim') break; for (let i = 0; i < 30; i++) frame(); if (!k) { $('cNext').click(); for (let i = 0; i < 25; i++) frame(); $('cPrev').click(); for (let i = 0; i < 25; i++) frame(); }
      const s = __tp.s, C = [300, 265, 240, 210, 196, 182, 168, 154, 140, 122, 104, 84, 24]; __tp.shoot({ c: s.clubI, a: Math.round((s.aim / 6.283185) * 65536) + 60, p: s.putt ? Math.round(s.dist * 100 + 30) : Math.min(1000, Math.round((1000 * s.tgt) / 0.9144 / C[s.clubI])), k: s.putt ? 0 : 60, s: 0 }); until((q) => q === 'rest'); }
    for (let i = 0; i < 60; i++) frame(); $('bAgain').click(); for (let i = 0; i < 40; i++) frame();
  } return { log, f };
}, [holes, ghosts, only]);
let prev = null; for (const [f, s, m] of out.log) { const k = s + m.replace(/[\d.]+/g, '#'); if (prev && prev.k === k && f - prev.f < 4) { prev.f = f; prev.n++; continue; } if (prev && prev.n) console.log(`        ... and ${prev.n} more frames like it`); console.log(String(f).padStart(5), s.padEnd(7), m); prev = { k, f, n: 0 }; }
console.log(out.f, 'frames'); await b.close(); srv.close();
