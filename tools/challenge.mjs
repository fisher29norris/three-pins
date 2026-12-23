// Five friends, five separate phones, one challenge: real pages, real links. Then the awkward cases.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
const srv = await preview({ preview: { port: 0 } }), HOME = srv.resolvedUrls.local[0], b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; const check = (ok, what) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', what); };
const small = process.argv.includes('small'), size = small ? { width: 320, height: 568 } : { width: 390, height: 844 }, T = small ? 'cs-' : 'c-';
async function phone() {
  const ctx = await b.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await ctx.addInitScript(() => { try { localStorage.setItem('tp.gfx', 'medium'); localStorage.setItem('tp.taught', 31); } catch { return; } navigator.share = async (d) => { window.__shared = d; }; });
  const page = await ctx.newPage(); page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', e.message, e.stack.slice(0, 300)); });
  const go = async (url) => { await page.goto('about:blank'); await page.goto(url.replace(HOME, HOME + '?manual' + (url.includes('seed') ? '' : '')).replace('?manual?', '?manual&')); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 }); };
  const state = () => page.evaluate(() => document.getElementById('app').dataset.state);
  const snap = async (n) => { for (let i = 0; i < 2; i++) { await page.evaluate(() => { for (let i = 0; i < 20; i++) __tp.step(1 / 60); __tp.step(1e-4, true); }); await page.waitForTimeout(400); } await page.screenshot({ path: `shots/${T}${n}.jpg`, type: 'jpeg', quality: 82 }); };
  /** Swing until the hole is over, or n times. wild: how badly. */
  const play = (n = 99, wild = 0.3) => page.evaluate(([n, wild]) => {
    const step = (until, max = 4000) => { let t = 0; while (!until(__tp.s.state) && t++ < max) __tp.step(1 / 60); return __tp.s.state; };
    for (let i = 0; i < n; i++) {
      if (step((s) => s === 'aim' || s === 'done') !== 'aim') break; const s = __tp.s, C = [300, 265, 240, 210, 196, 182, 168, 154, 140, 122, 104, 84, 24], j = () => (Math.random() - 0.5) * wild;
      __tp.shoot({ c: s.clubI, a: Math.round((s.aim / 6.283185) * 65536 + j() * (s.putt ? 500 : 1500)), p: s.putt ? Math.max(5, Math.round(s.dist * 100 * (1 + j() * 0.4) + 30)) : Math.max(60, Math.min(1000, Math.round((1000 * s.tgt) / 0.9144 / C[s.clubI]))), k: s.putt ? 0 : Math.round(j() * 900), s: 0 }); step((q) => q === 'rest');
      if (i === n - 1) return step((q) => q === 'aim' || q === 'done');
    } return __tp.s.state;
  }, [n, wild]);
  const board = () => page.evaluate(() => [...document.querySelectorAll('#bTable .tr:not(.th)')].map((r) => r.querySelector('em').textContent + ' ' + r.querySelector('.nm b').textContent + ' ' + [...r.querySelectorAll('.sc')].map((x) => x.textContent).join('-') + ' = ' + r.querySelector('.tot b').textContent));
  const text = (id) => page.textContent('#' + id), land = () => page.evaluate(() => { for (let i = 0; __tp.visiting && i < 600; i++) __tp.step(1 / 60); }), tap = async (id) => { await page.click('#' + id); await land(); };
  const share = async () => { await tap('bShare'); const d = await page.evaluate(() => window.__shared); return { ...d, url: d.url.replace(/\?[^#]*/, '') }; };
  const three = async (w) => { for (let h = 0; h < 3; h++) { await play(99, w); await page.evaluate(() => { for (let i = 0; i < 30; i++) __tp.step(1 / 60); }); if (await state() === 'done') await tap('bAgain'); } };
  return { ctx, page, go, state, snap, play, board, text, tap, share, three, name: (n) => page.fill('#wName', n), close: () => ctx.close() };
}
const names = ['Sam', 'Jo', 'Priya', 'Alexandria', 'Wes'], links = [];
/* 1. Sam plays first and sends a link */
const sam = await phone(); await sam.go(HOME + '?seed=7'); await sam.snap('title'); await sam.tap('bPlay'); await sam.play(99, 0.4); await sam.snap('hole1'); check(await sam.state() === 'done', 'hole card after hole 1'); await sam.tap('bAgain');
/* half way through hole 2 the browser is closed */
await sam.play(2, 0.5); const mid = await sam.page.evaluate(() => { const s = __tp.s; return [s.ball.x, s.ball.z, s.strokes, s.pin.x]; }); await sam.go(HOME + '?seed=99'); await sam.snap('resume'); check(/hole 2/.test(await sam.text('bResume')), 'offers to carry on: ' + await sam.text('bResume'));
await sam.tap('bResume'); const back = await sam.page.evaluate(() => { const s = __tp.s; return [s.ball.x, s.ball.z, s.strokes, s.pin.x]; }); check(JSON.stringify(mid) === JSON.stringify(back), 'closed halfway: same ball, same shot count, same pin ' + JSON.stringify(back.map((v) => +v.toFixed(2))));
await sam.play(99, 0.4); await sam.tap('bAgain'); await sam.play(99, 0.4); await sam.tap('bAgain'); check(await sam.state() === 'who', 'asks for a name at the end'); await sam.name(names[0]); await sam.snap('who'); await sam.tap('wGo'); await sam.snap('board1'); links.push(await sam.share()); console.log('    ', links[0].text, links[0].url.length, 'characters');
/* 2. Four friends each answer Sam's link on their own */
const pals = []; for (let i = 1; i < 5; i++) {
  const p = await phone(); pals.push(p); await p.go(links[0].url); check(await p.state() === 'invite', names[i] + ' sees the invitation: ' + await p.text('iTitle')); if (i === 1) await p.snap('invite'); await p.tap('iGo'); await p.name(names[i]); if (i === 1) await p.snap('who2'); await p.tap('wGo');
  if (i === 1) { // ghosts finish where Sam's shots did, on every hole
    await p.page.evaluate(() => { let t = 0; while (__tp.s.state !== 'aim' && t++ < 2000) __tp.step(1 / 60); }); await p.page.evaluate(() => { const s = __tp.s; __tp.shoot({ c: 0, a: Math.round((s.aim / 6.283185) * 65536) - 300, p: 960, k: 60, s: 0 }); let t = 0; while (t++ < 130) __tp.step(1 / 60); }); await p.snap('ghost-air'); await p.page.evaluate(() => { let t = 0; while (t++ < 260) __tp.step(1 / 60); }); await p.snap('ghost-land');
  }
  await p.three(0.2 + i * 0.12); check(await p.state() === 'board', names[i] + ' finished'); links.push(await p.share()); if (i === 1) await p.snap('board2'); console.log('    ', links[i].text, links[i].url.length, 'characters');
}
/* 3. Everyone opens everyone's links in a different order, some twice */
const orders = [[4, 2, 1, 3], [3, 0, 4, 2, 3], [1, 4, 0, 3], [2, 1, 0, 4, 4], [0, 3, 2, 1, 0]], boards = [];
for (const [i, p] of [sam, ...pals].entries()) { for (const k of orders[i]) { await p.go(links[k].url); if (await p.state() !== 'board') check(false, names[i] + ' should land on the board, got ' + await p.state()); } boards.push((await p.board()).join(' | ')); }
await sam.snap('board5'); check(new Set(boards).size === 1 && boards[0].split('|').length === 5, 'all five phones show the same board: ' + boards[0]);
await sam.tap('bPic'); await sam.page.waitForTimeout(500); await sam.page.evaluate(() => fetch(document.getElementById('pImg').src).then((r) => r.arrayBuffer()).then((a) => { window.__img = btoa(String.fromCharCode(...new Uint8Array(a).slice(0, 10))); })); await sam.snap('picture'); const src = await sam.page.getAttribute('#pImg', 'src'); (await import('node:fs')).writeFileSync(`shots/${T}result.jpg`, Buffer.from(src.split(',')[1], 'base64')); await sam.tap('pClose');
/* 4. First round counts; later ones are practice */
const first = (await pals[0].board()).join(); await pals[0].tap('bReplay'); await pals[0].three(0.05); check((await pals[0].board()).join() === first && /Practice round/.test(await pals[0].text('bLine')), 'a second go does not change the board: ' + await pals[0].text('bLine'));
/* 5. Same person, different browser */
const other = await phone(); await other.go(links[4].url); await other.tap('iGo'); await other.name('wes'); await other.tap('wGo'); await other.snap('twin'); check(!(await other.page.isHidden('#wTwin')), 'asks "is that you?" when the name is on the board'); await other.tap('wYes'); check(await other.state() === 'board', 'yes goes to the board, not a second first round');
/* 6. Damaged links */
const u = links[2].url; for (const [what, url] of [['cut short', u.slice(0, -40)], ['one letter changed', u.slice(0, 120) + (u[120] === 'A' ? 'B' : 'A') + u.slice(121)], ['nothing in it', HOME + '#c='], ['rubbish', HOME + '#c=<img src=x onerror=alert(1)>']]) { await other.go(url); check(await other.state() === 'oops', 'damaged link (' + what + ') shows a friendly page'); } await other.snap('oops'); await other.tap('oHome'); check(await other.state() === 'title', 'and leads home'); await other.tap('bList'); await other.snap('list');
/* 7. Pass and play, closed halfway */
const pp = await phone(); await pp.go(HOME + '?seed=4'); await pp.tap('bPass'); await pp.page.fill('#pRows .prow:nth-child(1) input', 'Dana'); await pp.page.fill('#pRows .prow:nth-child(2) input', 'Lee'); await pp.tap('pAdd'); await pp.page.fill('#pRows .prow:nth-child(3) input', 'Mo'); await pp.snap('pass'); await pp.tap('pGo'); await pp.snap('hand'); const order = [];
for (let i = 0; i < 9; i++) { if (i === 4) { await pp.tap('aGo'); await pp.play(1); await pp.go(HOME); await pp.tap('bResume'); check(await pp.text('aName') === 'Mo', 'pass and play picks up with the right person: ' + await pp.text('aName')); } order.push((await pp.text('aName'))[0]); await pp.tap('aGo'); await pp.play(99, 0.4); if (i === 5) await pp.snap('passcard'); await pp.tap('bAgain'); if (i === 5) await pp.snap('hand2'); }
check(await pp.state() === 'board' && (await pp.board()).length === 3, 'pass and play board, order ' + order.join('')); await pp.snap('passboard');
console.log(bad ? bad + ' PROBLEMS' : 'all good'); await b.close(); await srv.close();
