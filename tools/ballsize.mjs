// Follows the ball over whole holes: how big it is on screen every frame, how round, and close-ups. ballsize.mjs [holes] [WxH]
import { open } from './play.mjs'; import { writeFileSync } from 'node:fs';
const size = (process.argv[3] || '390x844').split('x').map(Number), tag = process.env.TAG || 'ball';
await Promise.all((process.argv[2] || '0,2').split(',').map(async (h) => {
  const g = await open({ params: `manual&seed=9&hole=${h}`, size, dpr: 3 }), { page } = g;
  const out = await page.evaluate(async (h) => {
    localStorage.setItem('tp.taught', 31); __tp.flow.G.free(+h); const { THREE, camera, renderer } = __tp, v = new THREE.Vector3(), stat = {}, pics = [], sheet = document.createElement('canvas'), N = 14, C = 120; sheet.width = N * C; sheet.height = C * 5; const x = sheet.getContext('2d'); x.font = '15px sans-serif'; let k = 0, last = 0, jump = 0, where = '';
    const look = () => { const s = __tp.s, m = __tp.ballMesh.position; v.copy(m); const d = v.distanceTo(camera.position), r = (s.ballR * innerHeight) / (2 * Math.tan((camera.fov * Math.PI) / 360)) / d; v.project(camera); return { s, r, x: (v.x + 1) / 2, y: (1 - v.y) / 2, on: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 }; };
    const pic = (n) => { if (k >= N * 5) return; __tp.step(1e-4, true); const q = look(), W = renderer.domElement.width, H = renderer.domElement.height, X = (k % N) * C, Y = Math.floor(k / N) * C; x.drawImage(renderer.domElement, q.x * W - 40, q.y * H - 40, 80, 80, X, Y, C, C); x.fillStyle = '#fff'; x.fillText(`${n} ${q.r.toFixed(1)}`, X + 3, Y + 15); k++; };
    let f = 0; while (f++ < 9000) {
      const st = __tp.s.state; if (st === 'done' || st === 'ace') break;
      if (st === 'aim') { for (let i = 0; i < 50; i++) __tp.step(1 / 60); const s = __tp.s; pic(s.putt ? 'putt' : 'aim'); __tp.shoot({ c: s.clubI, a: Math.round((s.aim / 6.283185) * 65536) + (f % 2 ? 120 : -150), p: s.putt ? Math.round(s.dist * 96) : Math.min(1000, Math.round((1000 * s.tgt) / s.full)), k: -30, s: 0 }); }
      __tp.step(1 / 60); const q = look(); if (['play', 'rest', 'aim', 'settle'].includes(__tp.s.state) && q.on) { const S = (stat[(__tp.s.putt ? 'putt ' : '') + __tp.s.state] ||= [99, 0]); S[0] = Math.min(S[0], +q.r.toFixed(2)); S[1] = Math.max(S[1], +q.r.toFixed(2)); if (last && Math.abs(q.r / last - 1) > jump) { jump = Math.abs(q.r / last - 1); where = __tp.s.state; } last = q.r; } else last = 0;
      if (__tp.s.state === 'play' && f % 37 === 0) pic('fly'); if (__tp.s.state === 'rest' && f % 30 === 0) pic('rest');
    }
    return { stat, jump: +(jump * 100).toFixed(1), where, url: sheet.toDataURL('image/jpeg', 0.9) };
  }, h);
  console.log(h, 'radius on screen, smallest and largest', JSON.stringify(out.stat), 'biggest change in one frame', out.jump + '%', out.where); writeFileSync(`shots/${tag}${h}.jpg`, Buffer.from(out.url.split(',')[1], 'base64')); await g.close();
}));
