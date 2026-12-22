// Holes a putt for birdie on a small screen, then the scorecard; and a close look at the gallery.
import { open } from './play.mjs';
const which = process.argv[2], size = (process.argv[3] || '390x844').split('x').map(Number);
const g = await open({ params: 'manual&seed=7&at=' + (which === 'gallery' ? '49,412' : '49,386.5'), size }), { page } = g;
await page.evaluate(() => localStorage.setItem('tp.taught', 31)); await page.reload(); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 });
await page.click('#bPlay'); await g.until('aim'); await g.run(1);
if (which === 'gallery') { await page.evaluate(() => { const { renderer, scene, THREE } = __tp, c = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 1700); c.position.set(47, __tp.course.height(47, -414) + 1.7, -414); c.lookAt(49, __tp.course.height(49, -424) + 1.1, -424); renderer.render(scene, c); }); await page.screenshot({ path: 'shots/g-gallery.jpg', type: 'jpeg', quality: 85 }); }
else {
  for (let n = 0; n < 5; n++) {
    await page.evaluate(() => { const s = __tp.s; __tp.shoot({ c: s.clubI, a: Math.round(s.aim / (Math.PI * 2) * 65536), p: Math.round(s.dist * 112) + 12, k: 0, s: 0 }); });
    await g.until('play'); if (n === 0) { await page.evaluate(() => { let i = 0; while (__tp.s.state === 'play' && __tp.s.playT < __tp.s.T - 0.9 && i++ < 900) __tp.step(1 / 60, false); }); await g.snap('g-near'); }
    await g.until('rest'); await g.run(1.2); if (await page.evaluate(() => __tp.s.shot.holed)) { await g.snap('g-holed'); break; } await g.until('aim');
  }
  await g.until('done'); await g.run(1.5); await page.waitForTimeout(700); await g.snap('g-card' + size[0]);
}
await g.close();
