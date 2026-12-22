// How much the far trees flicker. Two tests from the tee and from mid-flight:
// "creep" moves the camera by a tenth of a pixel; "wind" lets one sixtieth of a second pass. Steady scenery barely changes.
import { open } from './play.mjs';
const g = await open({ params: 'manual&seed=1234' }), { page } = g; // 10 mph
await page.evaluate(() => localStorage.setItem('tp.taught', 31)); await page.reload(); await page.waitForFunction(() => window.__tp, null, { timeout: 60000 }); await page.click('#bPlay'); await g.until('aim'); await g.run(1);
const out = await page.evaluate(() => {
  const { renderer, scene, THREE, uniforms } = __tp, gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, h = Math.round(H * 0.16), R = {};
  for (const [name, pos, look, y] of [['tee', [0, 9.9, 3.3], [0, 4, -200], 0.47], ['flight', [5, 34, -90], [10, 8, -330], 0.44]]) {
    const c = new THREE.PerspectiveCamera(50, W / H, __tp.near ? __tp.near(34) : 0.08, 1700); c.position.set(...pos); c.lookAt(...look); c.updateMatrixWorld();
    const grab = () => { renderer.render(scene, c); const a = new Uint8Array(W * h * 4); gl.readPixels(0, Math.round(H * y), W, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    const diff = (a, b) => { let s = 0, big = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i + 1] - b[i + 1]); s += d; if (d > 24) big++; } return [+(s / (a.length / 4)).toFixed(2), +((400 * big) / a.length).toFixed(2) + '%']; };
    const a = grab(); c.rotateY((0.1 * 0.4) / (W / 1)); c.updateMatrixWorld(); const b = grab(); uniforms.time.value += 1 / 60; const d = grab(); R[name] = { creep: diff(a, b), wind: diff(b, d) };
  }
  return R;
});
console.log(JSON.stringify(out)); await g.close();
