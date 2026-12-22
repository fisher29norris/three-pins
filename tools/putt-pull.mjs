// Screens of the power dial while pulling: putts at several lengths, and a pull that starts high on the screen.
import { open } from './play.mjs';
const [, , size = '390x844', tag = 'p'] = process.argv; const sz = size.split('x').map(Number);
await Promise.all([['a', '49,391', .75], ['b', '46,400', .75], ['c', '44,410', .75], ['d', '22,318', .45], ['e', '0,0', .7]].map(async ([n, at, y]) => {
  const g = await open({ params: 'manual&seed=7&at=' + at, size: sz }); const { page, run, until, snap } = g; await page.evaluate(() => localStorage.setItem('tp.taught', 31)); await page.reload(); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 });
  await page.click('#bPlay'); await until('aim'); await run(1); await page.waitForTimeout(450); const x = sz[0] / 2 + 10, y0 = sz[1] * y; await page.mouse.move(x, y0); await page.mouse.down(); for (let i = 1; i < 10; i++) { await page.mouse.move(x, y0 + i * 9); await run(1 / 60); } await run(.2);
  await page.evaluate(([x, y]) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;left:${x - 26}px;top:${y - 26}px;width:56px;height:400px;border-radius:28px;background:#d9a07a88;transform:rotate(-20deg);transform-origin:28px 28px`; document.getElementById('app').append(d); }, [x, y0 + 81]);
  await snap(`${tag}-${n}`); await g.close();
}));
