// Every club, close up from behind, in front and above, plus its picture in the bar. bag.mjs [ids...]
import { open } from './play.mjs';
const g = await open({ params: 'manual&seed=7&at=0,0' }), { page } = g, ids = process.argv.slice(2);
await page.evaluate(() => localStorage.setItem('tp.taught', 31)); await page.reload(); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 }); await page.click('#bPlay'); await g.until('aim'); await g.run(1);
await page.addStyleTag({ content: '#top,#side,#labels,#hint,#bar{display:none!important}' });
for (const id of ids) {
  for (const [v, off] of Object.entries({ back: [0.05, 0.22, 0.62], front: [0.35, 0.14, -0.55], top: [0.1, 0.6, 0.3] })) {
    await page.evaluate(([id, off]) => { const { club, scene, renderer, THREE } = __tp; club.set(id); club.root.visible = true; club.root.scale.setScalar(1); club.swing.rotation.x = 0; club.root.rotation.set(0, 0, club.fit.lie); const L = club.fit.L, b = club.fit.bx, y = 8.4; club.root.position.set(-Math.sin(club.fit.lie) * L - b, y + Math.cos(club.fit.lie) * L + club.fit.lift, 0); __tp.hideBall?.(); club.cast(true, new THREE.Vector3(-0.7, 0.5, -0.51).normalize(), 0, y, 0, 0, 0); const c = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.05, 1700); c.position.set(off[0], y + 0.04 + off[1], off[2]); c.lookAt(-0.02, y + 0.05, 0.02); renderer.render(scene, c); }, [id, off]);
    await page.screenshot({ path: `shots/bag-${id}-${v}.jpg`, type: 'jpeg', quality: 88, clip: { x: 0, y: 220, width: 390, height: 400 } });
  }
}
await page.evaluate((ids) => { const d = document.createElement('div'); d.id = 'bagsheet'; d.style = 'position:fixed;inset:0;background:#f6eedb;z-index:99;display:flex;flex-wrap:wrap;align-content:start'; for (const id of ids) { const c = __tp.club.picture(id, __tp.scene); c.style = 'position:static;opacity:1;width:190px;height:127px'; d.append(c); } document.body.append(d); }, ids);
await page.screenshot({ path: `shots/bag-pics-${ids[0]}.jpg`, type: 'jpeg', quality: 88 }); await g.close();
