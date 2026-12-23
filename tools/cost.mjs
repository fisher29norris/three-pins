// Which parts of the picture cost the most to draw, from the tee, in flight and on the green. cost.mjs (GFX=low|medium|high)
import { open } from './play.mjs';
const g = await open({ params: 'manual&seed=7', dpr: 2 }), { page } = g; await page.evaluate(() => localStorage.setItem('tp.taught', 31)); await page.click('#bPlay'); await g.until('aim'); await g.run(0.6);
const measure = (label) => page.evaluate((label) => {
  const { scene, renderer, camera } = __tp, gl = renderer.getContext(), px = new Uint8Array(4); __tp.step(1e-4, true);
  const time = () => { const a = []; for (let i = 0; i < 4; i++) { const t = performance.now(); renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t); } return Math.min(...a); };
  const all = time(), tri = renderer.info.render.triangles, calls = renderer.info.render.calls, rows = [];
  scene.children.forEach((c, i) => { if (!c.visible || c.isLight) return; c.visible = false; const t = time(), k = renderer.info.render; rows.push([c.name || c.type + i, +(all - t).toFixed(0), tri - k.triangles, calls - k.calls]); c.visible = true; });
  return label + ' total ' + all.toFixed(0) + 'ms, ' + tri + ' triangles, ' + calls + ' calls\n' + rows.sort((a, b) => b[1] - a[1]).slice(0, 7).map((r) => '   ' + r.join('  ')).join('\n');
}, label);
console.log(await measure('tee')); await page.evaluate(() => { const s = __tp.s; __tp.shoot({ c: 0, a: Math.round((s.aim / 6.283185) * 65536), p: 960, k: 60, s: 0 }); }); await g.until('play'); await g.run(2.2); console.log(await measure('flight')); await g.until('aim'); await g.run(0.5); console.log(await measure('approach'));
await g.close();
