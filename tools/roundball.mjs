// Plays a whole round back to back and measures the drawn ball on every shot: width, height and stored spin. roundball.mjs [rounds of holes in one visit]
import { open } from './play.mjs'; import { writeFileSync } from 'node:fs';
const visits = (process.argv[2] || '0,1,2').split(',').map(Number), g = await open({ params: 'manual&seed=9&hole=' + visits[0], dpr: 3 }), { page } = g;
let bad = 0;
for (let n = 0; n < visits.length; n++) {
  const out = await page.evaluate(async ([h, first]) => {
    localStorage.setItem('tp.taught', 31); const { THREE, camera, renderer } = __tp, v = new THREE.Vector3(); if (first) for (let i = 0; i < 30; i++) __tp.step(1 / 60);
    __tp.flow.G.free(h); for (let i = 0; i < 900 && ['done', 'ace', 'title'].includes(__tp.s.state); i++) { __tp.step(1 / 60); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 5)); } const C = 120, N = 12, sheet = document.createElement('canvas'); sheet.width = C * N; sheet.height = C; const x = sheet.getContext('2d', { willReadFrequently: true }); let k = 0, spin = 0, least = 9, f = 0; const e = __tp.ballMesh;
    const pic = () => { if (k >= N) return; __tp.step(1e-4, true); v.copy(e.position).project(camera); const W = renderer.domElement.width, H = renderer.domElement.height; x.drawImage(renderer.domElement, (v.x + 1) / 2 * W - 30, (1 - v.y) / 2 * H - 30, 60, 60, k * C, 0, C, C); k++; };
    while (f++ < 12000 && !['done', 'ace'].includes(__tp.s.state)) {
      if (__tp.s.state === 'aim') { for (let i = 0; i < 40; i++) __tp.step(1 / 60); const s = __tp.s; __tp.shoot({ c: s.clubI, a: Math.round((s.aim / 6.283185) * 65536), p: s.putt ? Math.round(s.dist * 103) : Math.min(1000, Math.round((1000 * s.tgt) / s.full)), k: 20, s: 0 }); for (let i = 0; i < 9; i++) { __tp.step(1 / 60); if (i % 3 === 2) pic(); } }
      __tp.step(1 / 60); e.updateMatrixWorld(); const m = e.matrixWorld.elements, s = e.scale.x, len = [0, 4, 8].map((c) => Math.hypot(m[c], m[c + 1], m[c + 2]) / s); least = Math.min(least, ...len); spin = Math.max(spin, Math.abs(e.quaternion.length() - 1));
    }
    return { state: __tp.s.state, holed: __tp.s.shot?.holed, spin, least, url: sheet.toDataURL('image/jpeg', 0.9) };
  }, [visits[n], n === 0]);
  const ok = out.spin < 1e-6 && out.least > 0.999; if (!ok) bad++;
  console.log(ok ? 'ok    ' : 'not ok', `hole ${n + 1} of the visit (no. ${visits[n]}):`, out.state, 'holed', out.holed, '| rotation off by', out.spin.toExponential(1), '| thinnest', (out.least * 100).toFixed(1) + '% of full width'); writeFileSync(`shots/rb${n}.jpg`, Buffer.from(out.url.split(',')[1], 'base64'));
}
await g.close(); process.exit(bad ? 1 : 0);
