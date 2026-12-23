// Everything that makes the hole feel looked after: tee sign, bench, rakes, spectators, birds and marks in the turf.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../sim/dmath.js';
import { themeOf } from './themes.js';
import { landmark } from './landmarks.js';
import { tint, box, rod } from './parts.js';

function sign(hole, yards) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#17352b'; x.fillRect(0, 0, 384, 256); x.strokeStyle = '#f2b632'; x.lineWidth = 5; x.strokeRect(13, 13, 358, 230);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const words = hole.name.split(' '), top = words[0] === 'The' ? ['The', words.slice(1).join(' ')] : words.length > 1 ? [words[0], words.slice(1).join(' ')] : ['', words[0]]; let no = 1;
  const draw = (n) => {
    if (n) no = n;
    x.fillStyle = '#17352b'; x.fillRect(20, 20, 344, 216); x.textAlign = 'center'; x.fillStyle = '#f6eedb';
    x.font = '800 104px Bric, system-ui, sans-serif'; x.fillText(String(no), 82, 132); x.font = '750 40px Bric, system-ui, sans-serif'; x.textAlign = 'left'; x.fillText(top[0], 142, 82, 210); x.fillText(top[1], 142, top[0] ? 126 : 106, 210);
    x.fillStyle = '#f2b632'; x.font = '700 34px Bric, system-ui, sans-serif'; x.textAlign = 'center'; x.fillText(`Par ${hole.par}   ${yards} yd`, 192, 204); t.needsUpdate = true;
  };
  draw(); document.fonts?.load('800 40px Bric').then(() => draw()).catch(() => {}); t.number = draw;
  return t;
}

export function buildDressing(course, terrain, uniforms, yards) {
  const group = new THREE.Group(), h = terrain.meshHeight, tee = course.def.tee, R = rng(31), look = themeOf(course.def), dress = look.dress;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const put = (geo, x, d, ry, s = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, h(x, -d), -d); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  const wood = '#7a5434', dark = '#4c3320', cream = '#e9dfc6';
  // Hole sign
  const post = mergeGeometries([box(0.11, 1.25, 0.11, -0.52, 0.62, 0, wood), box(0.11, 1.25, 0.11, 0.52, 0.62, 0, wood), box(1.32, 0.07, 0.16, 0, 1.28, 0, dark), box(1.0, 0.68, 0.05, 0, 0.86, 0, '#17352b')]);
  const sp = put(post, tee.x - 1.95, tee.d + 8.8, 0.12, 0.8);
  const tex = sign(course.def, yards), face = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.65), new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveIntensity: 0.55, emissiveMap: tex })); face.position.set(0, 0.86, 0.03); sp.add(face);
  // Bench beside the tee
  const planks = []; for (let i = 0; i < 4; i++) planks.push(box(1.7, 0.035, 0.09, 0, 0.45, -0.17 + i * 0.11, wood)); for (let i = 0; i < 3; i++) planks.push(box(1.7, 0.09, 0.03, 0, 0.6 + i * 0.12, -0.27 - i * 0.02, wood));
  for (const s of [-0.7, 0.7]) planks.push(box(0.06, 0.45, 0.4, s, 0.22, -0.02, dark), box(0.06, 0.5, 0.05, s, 0.68, -0.27, dark));
  put(mergeGeometries(planks), tee.x + 2.6, tee.d + 8.3, -0.35, 0.85);
  // Rakes lying beside the bunkers
  const rake = mergeGeometries([rod(0.017, 0.017, 1.75, 0, 0, 0, '#c99b5b').rotateX(Math.PI / 2).translate(0, 0.05, -0.9), box(0.62, 0.035, 0.05, 0, 0.05, 0.86, '#f0583a'), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => box(0.014, 0.07, 0.014, i * 0.09, 0.03, 0.88, dark))]);
  for (const b of course.def.bunkers) { for (let a = 0; a < 6.3; a += 0.4) { const x = b.x + Math.cos(a) * 9, d = b.d + Math.sin(a) * 9; let k = 1; while (k > 0.2 && course.sd.sand(b.x + Math.cos(a) * 9 * k, b.d + Math.sin(a) * 9 * k) > 0.9) k -= 0.04; const qx = b.x + (x - b.x) * k, qd = b.d + (d - b.d) * k; if (course.sd.green(qx, qd) > 4) { put(rake, qx, qd, a + 1.4); break; } } }
  // Tee markers
  for (const s of [-1, 1]) put(mergeGeometries([tint(new THREE.SphereGeometry(0.085, 18, 12).translate(0, 0.085, 0), '#f0583a'), tint(new THREE.TorusGeometry(0.086, 0.012, 6, 22).rotateX(Math.PI / 2).translate(0, 0.085, 0), cream)]), tee.x + s * 2.1, tee.d + 0.5, 0);

  /* Spectators behind a rope, away from the line of play. */
  const g = course.def.green, spots = [], stakes = [];
  const row = (cx, cd, ang, len, n, depth) => {
    const tx = Math.cos(ang), td = Math.sin(ang), px = cx - g.x, pd = cd - g.d, l = Math.hypot(px, pd);
    for (let i = 0; i <= 4; i++) stakes.push([cx + tx * len * (i / 4 - 0.5), cd + td * len * (i / 4 - 0.5), i]);
    for (let i = 0; i < n; i++) { const u = (i + 0.5 + (R() - 0.5) * 0.7) / n - 0.5, o = 0.9 + (i % depth) * 0.85 + R() * 0.3, x = cx + tx * len * u + (px / l) * o, d = cd + td * len * u + (pd / l) * o; if (course.trees.every((t) => Math.hypot(t.x - x, -t.z - d) > 1.3) && course.sd.sand(x, d) > 1) spots.push([x, d]); }
  };
  for (const q of dress.rows) row(...q);
  const skin = ['#f1c7a3', '#c98f64', '#8a5a3b', '#e6b48c', '#5d3b28'], shirts = ['#f0583a', '#f6eedb', '#2f7f86', '#f2b632', '#3d5a80', '#d9e4dc', '#8c3b4a', '#6d8f4e'], hats = ['#f6eedb', '#17352b', '#f0583a', '#d8c08a'];
  const part = (geo, kind, arm = 0) => { const q = geo.index ? geo.toNonIndexed() : geo, n = q.attributes.position.count; q.deleteAttribute('uv'); q.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1)); q.setAttribute('aArm', new THREE.BufferAttribute(new Float32Array(n).fill(arm), 1)); return q; };
  // Two builds of the same figure: a rounded one for close by and a simple one for across the hole.
  const person = (fine) => { const n = (k) => (fine ? k : Math.max(4, Math.round(k * 0.45)));
  const cap = (r, l, x, y, z) => new THREE.CapsuleGeometry(r, l, fine ? 3 : 1, n(9)).translate(x, y, z);
  const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) => new THREE.SphereGeometry(r, n(seg), n(8)).scale(sx, sy, sz).translate(x, y, z), limb = (r1, r0, len, x, y, z) => new THREE.CylinderGeometry(r1, r0, len, n(9), 1).translate(x, y, z);
  return mergeGeometries([
    // Shoes, trousers, hips
    part(ball(0.075, -0.085, 0.045, 0.035, 0.9, 0.6, 1.6), 4), part(ball(0.075, 0.085, 0.045, 0.035, 0.9, 0.6, 1.6), 4), part(limb(0.092, 0.062, 0.78, -0.085, 0.46, 0), 3), part(limb(0.092, 0.062, 0.78, 0.085, 0.46, 0), 3), part(ball(0.165, 0, 0.87, 0, 1.06, 0.62, 0.8, 12), 3),
    // Shirt: waist to shoulders in one shape
    part(new THREE.LatheGeometry([[0.158, 0.88], [0.165, 1.02], [0.19, 1.2], [0.195, 1.32], [0.16, 1.4], [0.06, 1.445], [0, 1.45]].map(([x, y]) => new THREE.Vector2(x, y)), n(14)).scale(1.1, 1, 0.72), 0),
    part(cap(0.052, 0.17, -0.232, 1.24, 0), 0, -1), part(cap(0.052, 0.17, 0.232, 1.24, 0), 0, 1), part(limb(0.04, 0.032, 0.27, -0.245, 1.0, 0.012), 1, -1), part(limb(0.04, 0.032, 0.27, 0.245, 1.0, 0.012), 1, 1), part(ball(0.045, -0.247, 0.85, 0.018), 1, -1), part(ball(0.045, 0.247, 0.85, 0.018), 1, 1),
    // Neck, head, hair and cap
    part(limb(0.05, 0.058, 0.12, 0, 1.47, 0), 1), part(ball(0.112, 0, 1.6, 0.005, 0.9, 1.12, 1, 14), 1), part(ball(0.116, 0, 1.612, -0.022, 0.94, 1.0, 0.95, 12), 4), part(new THREE.SphereGeometry(0.122, n(14), n(6), 0, 7, 0, 1.5).translate(0, 1.635, -0.004), 2), part(new THREE.CylinderGeometry(0.095, 0.1, 0.014, n(14)).scale(0.95, 1, 1.15).translate(0, 1.645, 0.095), 2)]);
  };
  const figures = [person(true), person(false)].map((body) => { const g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'aK', 'aArm']) g.setAttribute(k, body.attributes[k]); return g; });
  const place = [], c1 = [], c2 = [], c3 = [], col = new THREE.Color(), push = (arr, set) => { col.set(set[Math.floor(R() * set.length)]); arr.push(col.r, col.g, col.b); };
  for (const [x, d] of spots) { place.push(x, h(x, -d) + 0.02, -d, Math.atan2(g.x - x, d - g.d) + (R() - 0.5) * 0.4); push(c1, shirts); push(c2, skin); push(c3, hats); }
  const ia = (a, n) => new THREE.InstancedBufferAttribute(new Float32Array(a), n);
  const each = { aP: ia(place, 4), aC1: ia(c1, 3), aC2: ia(c2, 3), aC3: ia(c3, 3) }; for (const g of figures) { for (const k in each) g.setAttribute(k, each[k]); g.instanceCount = spots.length; }
  const cheer = { value: 0 }, cm = new THREE.MeshLambertMaterial({ color: 0xffffff });
  cm.onBeforeCompile = (s) => {
    s.uniforms.uT = uniforms.time; s.uniforms.uCheer = cheer;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; attribute float aArm; attribute vec4 aP; attribute vec3 aC1; attribute vec3 aC2; attribute vec3 aC3; uniform float uT; uniform float uCheer; varying vec3 vC;')
      .replace('#include <beginnormal_vertex>', `
        float id = fract(sin(dot(aP.xz, vec2(12.99, 78.23))) * 43758.5), up = clamp(uCheer * (1.5 - id * .6), 0., 1.), cs = cos(aP.w), sn = sin(aP.w);
        vC = aK < .5 ? aC1 : aK < 1.5 ? aC2 : aK < 2.5 ? aC3 : aK < 3.5 ? mix(vec3(.05, .07, .12), vec3(.34, .27, .17), step(.5, id)) : mix(vec3(.045, .03, .02), vec3(.2, .12, .06), fract(id * 7.));
        // Arms swing up to clap or wave.
        float an = aArm == 0. ? 0. : -(up * (2.1 + .7 * step(.6, id)) + .12) ; float ca = cos(an), sa = sin(an), inw = -aArm * up * .55 * (.5 + .5 * sin(uT * (15. + id * 5.) + id * 30.));
        vec3 pp = position; vec3 nn = normal; if (aArm != 0.) { pp.y -= 1.34; pp = vec3(pp.x, pp.y * ca - pp.z * sa, pp.y * sa + pp.z * ca); pp.x += inw * length(pp.yz) * .5; pp.y += 1.34; nn = vec3(nn.x, nn.y * ca - nn.z * sa, nn.y * sa + nn.z * ca); }
        vec3 objectNormal = vec3(nn.x * cs + nn.z * sn, nn.y, -nn.x * sn + nn.z * cs);`)
      .replace('#include <begin_vertex>', `
        float sc = .92 + id * .16; pp *= sc; pp.x += sin(uT * (.7 + id) + id * 20.) * .025 * pp.y; pp.y += abs(sin(uT * (6. + id * 3.) + id * 9.)) * .16 * max(0., up * 1.6 - .6) * step(.35, id);
        vec3 transformed = vec3(pp.x * cs + pp.z * sn, pp.y, -pp.x * sn + pp.z * cs) + aP.xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb = vC;');
  };
  const crowd = new THREE.Mesh(figures[0], cm); crowd.receiveShadow = true;
  const ring = new THREE.Box3(); for (let i = 0; i < place.length; i += 4) ring.expandByPoint(new THREE.Vector3(place[i], place[i + 1] + 1, place[i + 2])); const around = ring.getBoundingSphere(new THREE.Sphere()); around.radius += 2; for (const g of figures) g.boundingSphere = around;
  group.add(crowd);
  const blobs = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b1a08, transparent: true, opacity: 0.32, depthWrite: false }), spots.length), o = new THREE.Object3D();
  spots.forEach(([x, d], i) => { o.position.set(x + 0.2, h(x + 0.2, -d + 0.15) + 0.05, -d + 0.15); o.scale.set(0.46, 1, 0.26); o.rotation.y = -0.63; o.updateMatrix(); blobs.setMatrixAt(i, o.matrix); }); blobs.renderOrder = 2; blobs.frustumCulled = false; group.add(blobs);
  const rope = []; stakes.forEach(([x, d, i], n) => {
    rope.push(rod(0.022, 0.022, 0.95, x, h(x, -d), -d, cream, 6)); if (!i) return; const [px, pd] = stakes[n - 1], a = new THREE.Vector3(px, h(px, -pd) + 0.86, -pd), b = new THREE.Vector3(x, h(x, -d) + 0.86, -d), m = a.clone().lerp(b, 0.5); m.y -= 0.2;
    rope.push(tint(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 7, 0.014, 5), '#f6eedb'));
  });
  const rp = new THREE.Mesh(mergeGeometries(rope), mat); rp.frustumCulled = false; group.add(rp);

  /* A few birds a long way off, and ducks on the pond. */
  if (look.birds) {
    // Slim body, and wings that bend in the middle. look.birds: color, how many, radius of their circle, center.
    const { color, n, r, at } = look.birds, half = [0, 0, -0.2, 0, 0, 0.16, 0.6, 0, -0.22, 0.6, 0, -0.22, 0, 0, 0.16, 0.62, 0, 0.02, 0.6, 0, -0.22, 0.62, 0, 0.02, 1.35, 0, 0.16], both = [...half, ...half.map((v, i) => (i % 3 ? v : -v)), -0.09, 0.02, -0.3, 0.09, 0.02, -0.3, 0, 0.02, -0.55, -0.09, 0.02, -0.3, 0, 0.02, 0.5, 0.09, 0.02, -0.3], wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute(both, 3));
    const bm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: uniforms.time, uC: { value: new THREE.Color(...color) }, uAt: { value: new THREE.Vector4(at[0], at[1], -at[2], r) } }, vertexShader: `uniform float uT; uniform vec4 uAt; varying float vS; void main(){ vec3 p = position; float id = float(gl_InstanceID), a = uT * 6.5 / uAt.w + id * 1.7 + sin(id * 7.) * .4, r = uAt.w * (.8 + .3 * fract(id * .37)), beat = smoothstep(-.1, .5, sin(uT * .6 + id * 2.)), f = sin(uT * 7. + id * 2.) * beat; float x = abs(p.x);
      p.y += min(x, .6) * (f * .75 + .22) + max(0., x - .6) * (sin(uT * 7. + id * 2. - .9) * beat * .8 - .12); vS = .8 + .2 * p.y + .1 * f; float c = cos(a), s = sin(a), roll = -.35; p.xy = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * p.xy;
      vec3 w = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c) * 1.1 + uAt.xyz + vec3(c * r, sin(id * 5.) * 5. + sin(uT * .2 + id) * 2., -s * r); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, fragmentShader: 'uniform vec3 uC; varying float vS; void main(){ gl_FragColor = vec4(uC * vS, 1.);\n#include <colorspace_fragment>\n}' });
    const birds = new THREE.InstancedMesh(wing, bm, n); birds.frustumCulled = false; group.add(birds);
  }
  const ducks = new THREE.Group(), dg = mergeGeometries([tint(new THREE.SphereGeometry(0.2, 12, 8).scale(0.8, 0.62, 1.35).translate(0, 0.08, 0), '#8b7355'), tint(new THREE.ConeGeometry(0.09, 0.22, 8).rotateX(-2.1).translate(0, 0.17, 0.28), '#3b3228'), tint(new THREE.CylinderGeometry(0.045, 0.06, 0.17, 8).translate(0, 0.24, -0.2), '#efe7d2'), tint(new THREE.SphereGeometry(0.085, 10, 8).translate(0, 0.35, -0.22), '#1f5a45'), tint(new THREE.BoxGeometry(0.05, 0.022, 0.1).translate(0, 0.335, -0.33), '#f2b632')]);
  const w = look.ducks && course.def.water[0]; if (w) for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(dg, mat); m.scale.setScalar(i ? 0.9 : 1.05); ducks.add(m); } group.add(ducks);
  const mark = landmark(course, h, uniforms, look); if (mark) group.add(mark.group);
  return {
    group, crowd: [crowd, blobs, rp], cheer, spots, number: tex.number, mark,
    dispose() { group.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); if (m.isInstancedMesh) m.dispose(); }); tex.dispose(); for (const g of figures) g.dispose(); },
    update(t, cam) {
      if (mark && mark.update) mark.update(t, cam);
      if (cam) crowd.geometry = figures[around.center.distanceTo(cam) - around.radius > 45 ? 1 : 0];
      ducks.children.forEach((m, i) => { const a = t * 0.02 + i * 0.09 + Math.sin(t * 0.13 + i * 2) * 0.03, x = w.x - 9 + Math.cos(a) * 9 + i * 0.6, z = -w.d + 20 + Math.sin(a) * 20; m.position.set(x, course.def.waterLevel + Math.sin(t * 1.3 + i) * 0.012, z); m.rotation.y = -a + Math.PI; });
    },
  };
}

/** Divots, ball marks and craters. They stay until the hole is over. */
export function buildMarks(ground) {
  const N = 40, c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'), R = rng(3);
  for (let i = 0; i < 260; i++) { const a = R() * 6.28, r = Math.sqrt(R()); x.fillStyle = `rgba(${50 + R() * 34},${34 + R() * 22},${15 + R() * 10},.75)`; x.beginPath(); x.ellipse(64 + Math.cos(a) * r * 23, 64 + Math.sin(a) * r * 48, 2 + R() * 5, 3 + R() * 7, 0, 0, 7); x.fill(); }
  const ring = (ox, dark, lite, r) => { let g = x.createRadialGradient(ox, 64, r * 0.1, ox, 64, r); g.addColorStop(0, dark); g.addColorStop(0.62, dark); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(ox - 64, 0, 128, 128); x.strokeStyle = lite; x.lineWidth = 7; x.beginPath(); x.arc(ox, 64, r * 0.86, 2.4, 5.4); x.stroke(); };
  ring(192, 'rgba(26,48,12,.85)', 'rgba(178,205,110,.55)', 44); ring(320, 'rgba(150,118,70,.6)', 'rgba(255,240,204,.75)', 54);
  for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(${40 + R() * 30},${66 + R() * 40},14,.5)`; x.lineWidth = 3; const a = R() * 6.28, r = R() * 46; x.beginPath(); x.moveTo(448 + Math.cos(a) * r, 64 + Math.sin(a) * r); x.lineTo(448 + Math.cos(a) * r + (R() - 0.5) * 26, 64 + Math.sin(a) * r + (R() - 0.5) * 26); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); const cell = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); g.setAttribute('aCell', cell);
  const mat = new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((uv.x + aCell) * .25, uv.y);'); };
  const mesh = new THREE.InstancedMesh(g, mat, N); mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 2; mesh.receiveShadow = true;
  const o = new THREE.Object3D(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(); let head = 0;
  const KIND = { divot: 0, pitch: 1, crater: 2, scuff: 3 };
  return {
    mesh, clear() { mesh.count = head = 0; },
    add(kind, x, z, size, yaw = 0, long = 1) {
      const e = 0.12, i = head++ % N; n.set(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize();
      o.position.set(x, ground(x, z), z).addScaledVector(n, 0.004); q.setFromAxisAngle(up, yaw); o.quaternion.setFromUnitVectors(up, n).multiply(q); o.scale.set(size, 1, size * long); o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix); cell.setX(i, KIND[kind]); cell.needsUpdate = mesh.instanceMatrix.needsUpdate = true; mesh.count = Math.min(N, head);
    },
  };
}

/** Paper confetti for the moments worth keeping. Falls entirely on the graphics chip. */
export function buildConfetti() {
  const N = 620, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(0.1, 0.06), a = new Float32Array(N * 4), R = rng(17); for (let i = 0; i < a.length; i++) a[i] = R();
  g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
  const u = { uAge: { value: 0 }, uAt: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector2() }, uRain: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 aR; uniform float uAge; uniform vec3 uAt; uniform vec2 uW; uniform float uRain; varying vec3 vC; void main(){ float t = max(0., uAge - aR.w * .35), k = 1. - exp(-t * 2.2), an = aR.x * 6.283, s = aR.y > .5 ? 1. : -1.;
      vec3 p = uAt + vec3(s * 2.6, 0., 0.) + vec3(cos(an) * 1.5 - s * 1.5, 2.6 + aR.z * 2.4, sin(an) * 1.7) * k; p.y -= .62 * t * smoothstep(.2, 1.2, t) * (.7 + aR.y * .6); p.xz += uW * t * .12 + vec2(sin(t * 3. + an), cos(t * 2.6 + an)) * .14;
      // For a hole in one it keeps raining down, in a wide ring round the flag.
      float fell = t * (1. + aR.y * .9) - aR.w * 5.; if (uRain > .5 && aR.w > .3) { float hh = 8.5, ra = 1.2 + sqrt(aR.z) * 9.; p = uAt + vec3(cos(an) * ra, hh - mod(max(fell, 0.), hh), sin(an) * ra); p.xz += uW * .05 * (hh - p.y + uAt.y) + vec2(sin(t * 2.2 + an * 3.), cos(t * 1.9 + an * 5.)) * .3; if (fell < 0.) p.y = -99.; }
      float r = t * (5. + aR.z * 7.) + an, q = t * (3. + aR.x * 5.); vec3 v = position * smoothstep(0., .1, t); v = vec3(v.x * cos(r) - v.y * sin(r), v.x * sin(r) + v.y * cos(r), 0.); v = vec3(v.x * cos(q), v.y, v.x * sin(q));
      if (uRain < .5 && p.y < uAt.y + .02) { p.y = uAt.y + .02; v = vec3(position.x, 0., position.y); }
      vC = (aR.x < .28 ? vec3(.88, .1, .04) : aR.x < .55 ? vec3(.9, .47, .03) : aR.x < .78 ? vec3(.9, .85, .7) : vec3(.03, .22, .24)) * (.75 + .4 * abs(sin(r + q)));
      gl_Position = projectionMatrix * viewMatrix * vec4(p + v, 1.); }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.);\n#include <colorspace_fragment>\n}' }));
  mesh.frustumCulled = false; mesh.visible = false;
  return { mesh, fire(p, wind, rain = false) { g.instanceCount = rain ? N : 220; u.uRain.value = rain ? 1 : 0; u.uAge.value = 0; u.uAt.value.copy(p); u.uW.value.copy(wind); mesh.visible = true; }, update(dt) { if (mesh.visible && (u.uAge.value += dt) > 9 && !u.uRain.value) mesh.visible = false; } };
}
