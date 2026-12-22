// Taps the real club buttons and checks that the drawn club, name, distance and landing ring all change,
// that the club holds still, and that the ball never sinks into the ground.
import { open } from './play.mjs';
const g = await open({ params: 'manual&seed=7&at=0,0' }); const { page, run, until } = g;
await page.evaluate(() => localStorage.setItem('tp.taught', 7)); await page.reload(); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 });
await page.click('#bPlay'); await until('aim'); await run(1);
for (let i = 0; i < 12 && !(await page.isDisabled('#cPrev')); i++) { await page.tap('#cPrev'); await run(.5); }
const seen = new Set();
for (let i = 0; i < 13; i++) {
  const r = await page.evaluate(() => { const y = []; for (let i = 0; i < 40; i++) { __tp.step(1 / 60); y.push(__tp.s.clubY); } __tp.step(1e-4, true); const s = __tp.s; return { drawn: s.drawn, name: document.getElementById('cName').textContent, info: document.getElementById('cInfo').textContent, ring: document.querySelector('#landLab b').textContent, wobble: Math.max(...y) - Math.min(...y), show: s.clubShow }; });
  console.log(JSON.stringify(r)); seen.add(r.drawn);
  await page.screenshot({ path: `shots/club-${String(i).padStart(2, 0)}.jpg`, type: 'jpeg', quality: 85, clip: { x: 60, y: 300, width: 200, height: 290 } });
  if (await page.isDisabled('#cNext')) break; { await page.tap('#cNext'); await run(.5); }
}
console.log(seen.size, 'different clubs drawn');
let worst = 1, n = 0;
for (const [c, p, a] of [[2, 900, 300], [9, 700, 900], [12, 600, 0], [10, 800, 0]]) {
  if ((await g.S()).state !== 'aim') break;
  const w = await page.evaluate(([c, p, a]) => { const s = __tp.s; __tp.shoot({ c: s.putt ? 13 : c, a: Math.round(s.aim / 6.283185 * 65536) + a, p, k: 40 }); let w = 9, n = 0, t = 0; do { __tp.step(1 / 60); const q = __tp.s; if (!(q.shot && q.shot.holed)) { w = Math.min(w, (q.ballY - q.ballR - q.gy) / q.ballR); n++; } } while ((__tp.s.state !== 'aim' && __tp.s.state !== 'done') && t++ < 2500); return [w, n]; }, [c, p, a]);
  worst = Math.min(worst, w[0]); n += w[1];
}
console.log('ball sinks at most', (Math.max(0, -worst) * 100).toFixed(1) + '% of its radius over', n, 'frames'); await g.close();
