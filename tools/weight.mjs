// How much each hole asks of the phone: triangles, draw calls and drawing time at the tee, in the air and by the green. weight.mjs [level]
import { open } from './play.mjs';
for (const h of (process.env.HOLES || '0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17').split(',').map(Number)) {
  const g = await open({ params: `manual&seed=7&hole=${h}`, dpr: 2, gfx: process.argv[2] || 'high' }), { page } = g; await page.evaluate(() => { localStorage.setItem('tp.taught', 31); __tp.flow.G.free(); });
  const m = () => page.evaluate(() => { __tp.step(1e-4, true); const { scene, renderer: r, camera } = __tp, gl = r.getContext(), px = new Uint8Array(4), a = []; for (let i = 0; i < 3; i++) { const t = performance.now(); r.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t); } return `${Math.round(r.info.render.triangles / 1000)}k/${r.info.render.calls}/${Math.min(...a).toFixed(0)}ms`; });
  await g.until('aim'); await g.run(0.8); const out = [await m()]; await page.evaluate(() => { const s = __tp.s; __tp.shoot({ c: s.clubI, a: Math.round((s.aim / 6.283185) * 65536), p: 960, k: 30, s: 0 }); }); await g.until('play'); await g.run(1.6); out.push(await m()); await g.until('aim'); await g.run(0.8); out.push(await m()); console.log(await page.evaluate(() => __tp.hole.name), out.join('  ')); await g.close();
}
