// The one thing you remember about each hole. Scenery only: no ball can reach it, or it is somewhere nobody plays from.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise } from '../sim/dmath.js';
import { tint, box, rod } from './parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const painted = (extra) => new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });
/** Push the corners of a shape about, the same way wherever they meet. */
function roughen(geo, amount, seed) {
  const p = geo.attributes.position, seen = new Map(), R = rng(seed);
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(); if (!seen.has(k)) seen.set(k, [(R() - 0.5) * amount, (R() - 0.5) * amount * 0.5, (R() - 0.5) * amount]); const o = seen.get(k); p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]); }
  return geo;
}
/** Soft round lights: a list of [x, y, z, size, r, g, b]. Drawn as one thing. drift makes them wander. */
function glows(list, uniforms, drift = 0) {
  const g = new THREE.BufferGeometry(), f = (k, a, b) => new THREE.Float32BufferAttribute(list.flatMap((q) => q.slice(a, b)), k); g.setAttribute('position', f(3, 0, 3)); g.setAttribute('aS', f(1, 3, 4)); g.setAttribute('aC', f(3, 4, 7));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: uniforms.time },
    vertexShader: `attribute float aS; attribute vec3 aC; uniform float uT; varying vec3 v; void main(){ float id = fract(sin(dot(position.xz, vec2(12.99, 78.23))) * 43758.5); vec3 p = position;
      p += vec3(sin(uT * (.3 + id * .5) + id * 40.), sin(uT * (.5 + id * .4) + id * 20.) * .4, cos(uT * (.35 + id * .4) + id * 60.)) * ${drift.toFixed(2)};
      vec4 q = viewMatrix * vec4(p, 1.); float px = aS * projectionMatrix[1][1] / -q.z * 420.; gl_PointSize = clamp(px, 1.5, 260.);
      v = aC * (${drift ? '.5 + .5 * sin(uT * (1.2 + id * 2.) + id * 90.)' : '.9 + .1 * sin(uT * (3. + id * 3.) + id * 50.)'}) * min(1., px / 1.5); gl_Position = projectionMatrix * q; }`,
    fragmentShader: 'varying vec3 v; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 2.4); gl_FragColor = vec4(v * a, 1.);\n#include <colorspace_fragment>\n}' }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}
const solid = (list, shadow = true) => { const m = new THREE.Mesh(mergeGeometries(list), painted()); m.castShadow = shadow; m.receiveShadow = true; return m; };

const welded = (g) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-3); };
const lumpy = (g, amount, f, seed) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = 1 + (noise(x * f + 40, z * f + y * f * 1.3 + 40, seed) * amount) / Math.hypot(x, y, z); p.setXYZ(i, x * m, y * m, z * m); } };
/** Rock colored pixel by pixel: banded sandstone, or grey stone under snow. */
function stoneMat(kind) {
  const m = new THREE.MeshLambertMaterial({ fog: kind === 'canyon' });
  m.customProgramCacheKey = () => 'stone-' + kind;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNw = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; varying vec3 vNw;
      float h3(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', kind === 'canyon' ? `
      vec3 p = vP + 300.; float up = normalize(vNw).y, wob = n3(p * .06), y = vP.y + wob * 5.;
      float b1 = n3(vec3(3., y * .34, 7.)), b2 = n3(vec3(9., y * 1.3, 2.)), run = n3(vec3(p.x * .8, p.y * .06, p.z * .8)), grit = n3(p * 1.9);
      vec3 c = mix(vec3(.36, .085, .035), vec3(.66, .225, .09), smoothstep(.25, .7, b1)); c = mix(c, vec3(.82, .43, .23), smoothstep(.62, .78, b2) * .55); c *= mix(1., .62, smoothstep(.55, .85, run) * (1. - smoothstep(.3, .7, up)));
      c = mix(c, vec3(.5, .2, .095), smoothstep(.5, .85, up) * .8); diffuseColor.rgb = c * (.8 + .4 * grit);` : `
      vec3 p = vP + 3000.; float up = normalize(vNw).y, big = n3(p * .021), fine = n3(p * .085), run = n3(vec3(p.x * .07, p.y * .02, p.z * .07));
      vec3 rk = mix(vec3(.16, .18, .23), vec3(.36, .37, .41), fine * .6 + run * .5); vec3 low = mix(vec3(.05, .11, .07), vec3(.13, .18, .08), fine);
      vec3 c = mix(low, rk, smoothstep(30., 85., vP.y + (big - .5) * 60. + (.8 - up) * 60.));
      float snow = smoothstep(-.09, .09, up - .66 + (vP.y - 170.) * .0019 + (fine - .5) * .34 + (run - .5) * .3) * smoothstep(70., 130., vP.y + big * 40.); c = mix(c, vec3(.84, .88, .97), snow);
      diffuseColor.rgb = c;`);
    if (kind === 'peaks') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float far = distance(vP, cameraPosition); outgoingLight = mix(outgoingLight, vec3(.5, .64, .86), clamp(1. - exp(-far * .00034), 0., .6) * (1. - .45 * smoothstep(40., 330., vP.y)));
      #include <opaque_fragment>`);
  };
  return m;
}

const BUILD = {
  /* Paper lanterns on the water, a footbridge to the island, and a little tower on the far shore. */
  'lantern-island'(course, h, uniforms) {
    const group = new THREE.Group(), R = rng(9), lamps = [], light = [], wood = '#4a3030', red = '#a83428', level = course.def.waterLevel;
    const glow = [1, 0.5, 0.16], lantern = (x, y, z, s = 1) => { lamps.push(new THREE.CylinderGeometry(0.17 * s, 0.13 * s, 0.34 * s, 8).translate(x, y, z)); light.push([x, y, z, 2.6 * s, glow[0] * 0.55, glow[1] * 0.55, glow[2] * 0.55]); };
    // Afloat
    const afloat = []; for (let i = 0; i < 400 && afloat.length < 34; i++) { const x = -62 + R() * 132, d = 52 + R() * 148; if (course.sd.water(x, d) < -5 && course.height(x, -d) < level - 0.7 && !(Math.abs(x) < 5 && d < 126)) afloat.push([x, d]); }
    const raft = []; for (const [x, d] of afloat) { raft.push(box(0.5, 0.06, 0.5, x, level + 0.03, -d, wood)); lantern(x, level + 0.36, -d, 1.5); }
    // Bridge from the island's right-hand shore
    const deck = [], a = V(27, 0, -158), b = V(78, 0, -170), n = 26, at = (t) => V(a.x + (b.x - a.x) * t, level + 1.15 + Math.sin(t * Math.PI) * 1.9, a.z + (b.z - a.z) * t), yaw = -Math.atan2(b.z - a.z, b.x - a.x);
    for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n), q = at((i + 1) / n), pitch = Math.atan2(at(i / n).y - q.y, a.distanceTo(b) / n); const g = tint(new THREE.BoxGeometry(2.05, 0.14, 2.2).rotateZ(-pitch), red); g.rotateY(yaw).translate(p.x, p.y, p.z); deck.push(g);
      for (const s of [-1, 1]) { const ox = Math.sin(yaw) * s * 1.05, oz = Math.cos(yaw) * s * 1.05; deck.push(tint(new THREE.BoxGeometry(2.1, 0.09, 0.09).rotateZ(-pitch).rotateY(yaw).translate(p.x + ox, p.y + 1, p.z + oz), red)); if (i % 2 === 0) deck.push(rod(0.07, 0.07, i % 6 === 0 ? 5 + p.y : 1.1, p.x + ox, i % 6 === 0 ? -4 : p.y, p.z + oz, i % 6 === 0 ? wood : red, 6)); if (i % 6 === 3) lantern(p.x + ox, p.y + 1.4, p.z + oz); } }
    // Posts round the island and beside the tee
    const posts = []; for (let i = 0; i < 9; i++) { const t = i * 0.7 + 0.35, x = 3 + Math.cos(t) * 22.5, d = 151 + Math.sin(t) * 22.5; if (Math.abs(x) < 9 && d < 151) continue; const y = h(x, -d); posts.push(rod(0.05, 0.05, 1.5, x, y, -d, wood, 6), box(0.5, 0.05, 0.05, x, y + 1.5, -d, wood)); lantern(x + 0.22, y + 1.26, -d); }
    for (const [x, d] of [[-4.9, 7], [5, 8.5], [-5.6, 15], [6, 17]]) { const y = h(x, -d); posts.push(rod(0.05, 0.05, 1.3, x, y, -d, wood, 6)); lantern(x, y + 1.45, -d); }
    // Tower with lit windows
    const px = -26, pd = 226, py = h(px, -pd) - 0.6, tower = [], lit = []; for (let i = 0; i < 4; i++) { const w = 7 - i * 1.25, y = py + i * 4.1; tower.push(box(w, 3.2, w, px, y + 1.6, -pd, '#6b4238')); for (const k of [-0.27, 0, 0.27]) { lit.push(new THREE.PlaneGeometry(w * 0.17, 1.4).translate(px + k * w, y + 1.7, -pd + w / 2 + 0.03)); }
      const roof = new THREE.ConeGeometry(w * 1.02, 1.5, 4, 1).rotateY(Math.PI / 4).translate(px, y + 3.9, -pd); tower.push(tint(roof, '#2a2234')); tower.push(box(w * 1.36, 0.16, w * 1.36, px, y + 3.2, -pd, red)); light.push([px, y + 1.8, -pd + w / 2 + 0.6, 7, 0.4, 0.17, 0.05]); }
    tower.push(rod(0.12, 0.05, 3.2, px, py + 16.4, -pd, '#e8b85a'));
    group.add(solid([...raft, ...deck, ...posts, ...tower]));
    const shine = new THREE.Mesh(mergeGeometries([...lamps.map((g) => g.toNonIndexed()), ...lit.map((g) => g.toNonIndexed())].map((g) => { g.deleteAttribute('uv'); return g; })), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.86, 0.34), toneMapped: false, fog: false })); shine.frustumCulled = false; group.add(shine, glows(light, uniforms));
    // Their light lying on the water, stretched towards the tee
    const pools = afloat.map(([x, d]) => new THREE.PlaneGeometry(1.7, 8).rotateX(-Math.PI / 2).translate(x, level + 0.04, -d + 3.2)), pm = new THREE.Mesh(mergeGeometries(pools), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: uniforms.time }, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; varying vec3 w; uniform float uT; void main(){ vec2 p = vec2(abs(u.x - .5) * 2., u.y); float a = pow(max(0., 1. - p.x), 1.6) * smoothstep(0., .45, p.y) * smoothstep(1., .55, p.y) * (.55 + .45 * sin(w.z * 5. + uT * 2.3 + sin(w.x * 9. + uT))); gl_FragColor = vec4(vec3(1., .45, .14) * a * .42, 1.);\n#include <colorspace_fragment>\n}' })); pm.renderOrder = 3; pm.frustumCulled = false; group.add(pm);
    const flies = []; for (let i = 0; i < 70; i++) { const x = -30 + R() * 66, d = i < 30 ? -4 + R() * 40 : 126 + R() * 54, y = h(x, -d); if (y > level + 0.3) flies.push([x, y + 0.4 + R() * 1.7, -d, 0.16, 0.75, 1, 0.3]); } group.add(glows(flies, uniforms, 1.1));
    return { group };
  },

  /* A red covered bridge over the gorge, and leaves coming down. */
  'redleaf-river'(course, h, uniforms) {
    const group = new THREE.Group(), parts = [], bx = 24, bd = 324, L = 40, y = 3.4, ry = 0.62, red = '#9c2f22', cream = '#e9dfc6';
    const add = (g) => { g.rotateY(ry).translate(bx, y, -bd); parts.push(g); };
    add(box(L, 0.5, 5.4, 0, -0.25, 0, '#5b4632')); for (const s of [-1, 1]) { add(box(L, 1.5, 0.2, 0, 0.75, s * 2.6, red)); add(box(L, 0.5, 0.2, 0, 3.55, s * 2.6, red)); for (let i = 0; i <= 10; i++) add(box(0.36, 3.8, 0.3, -L / 2 + (i * L) / 10, 1.9, s * 2.62, i % 5 ? red : cream)); for (let i = 0; i < 10; i++) add(box(0.16, 3.1, 0.12, -L / 2 + ((i + 0.5) * L) / 10, 2.3, s * 2.6, '#7c2419', 0).rotateX(0)); }
    for (const s of [-1, 1]) { const roof = new THREE.BoxGeometry(L + 1.6, 0.22, 3.9).rotateX(s * 0.62).translate(0, 5, s * 1.5); add(tint(roof, '#4b4a4d')); const gable = new THREE.BufferGeometry(); const X = (s * L) / 2; gable.setAttribute('position', new THREE.Float32BufferAttribute([X, 3.8, -2.7, X, 3.8, 2.7, X, 6.1, 0, X, 3.8, 2.7, X, 3.8, -2.7, X, 6.1, 0], 3)); gable.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2)); gable.computeVertexNormals(); add(tint(gable, cream)); }
    for (const s of [-0.27, 0.27]) add(box(3, 9, 5, s * L, -4.9, 0, '#8d8375')); group.add(solid(parts));
    // Falling leaves: a box of air that travels with the lens.
    const N = 170, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(0.12, 0.09), a = new Float32Array(N * 4), R = rng(5); for (let i = 0; i < a.length; i++) a[i] = R(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
    const leaves = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: uniforms.time, uW: uniforms.wind }, vertexShader: `attribute vec4 aR; uniform float uT; uniform vec2 uW; varying vec3 v; void main(){ vec3 B = vec3(26., 13., 26.), p = aR.xyz * B; p.y -= uT * (.75 + aR.w * .5); p.xz += uW * uT * .35 + vec2(sin(uT * .9 + aR.w * 30.), cos(uT * .8 + aR.x * 30.)) * .7;
      p = mod(p - cameraPosition, B) - B * .5 + cameraPosition; float r = uT * (1.5 + aR.w * 2.) + aR.x * 6.; vec3 o = vec3(position.x * cos(r), position.y * cos(r * 1.3) , position.x * sin(r) + position.y * sin(r * 1.3)); float d = distance(p, cameraPosition); o *= smoothstep(1.6, 3.5, d) * smoothstep(13., 9., d);
      v = mix(vec3(.62, .11, .02), vec3(.95, .5, .08), aR.w) * (.7 + .3 * sin(r)); gl_Position = projectionMatrix * viewMatrix * vec4(p + o, 1.); }`, fragmentShader: 'varying vec3 v; void main(){ gl_FragColor = vec4(v, 1.);\n#include <colorspace_fragment>\n}' })); leaves.frustumCulled = false; group.add(leaves);
    return { group };
  },

  /* A lighthouse on the headland, a cottage under it and sails out at sea. */
  'salt-wind'(course, h, uniforms) {
    const group = new THREE.Group(), parts = [], x = 80, d = 452, y = h(x, -d) - 0.6;
    const rings = []; for (let i = 0; i < 6; i++) { const r0 = 3.7 - i * 0.3, r1 = 3.7 - (i + 1) * 0.3; rings.push(tint(new THREE.CylinderGeometry(r1, r0, 4.3, 20, 1).translate(x, y + 2.15 + i * 4.3, -d), i % 2 ? '#c8402c' : '#f7f1e4')); }
    parts.push(...rings, rod(2.9, 2.9, 0.4, x, y + 25.8, -d, '#2c3338', 20), rod(1.35, 1.35, 2.6, x, y + 26.2, -d, '#fff3c4', 12), tint(new THREE.ConeGeometry(2.1, 1.9, 16).translate(x, y + 29.7, -d), '#c8402c'));
    for (let i = 0; i < 10; i++) { const a = i * 0.628; parts.push(rod(0.05, 0.05, 1.1, x + Math.cos(a) * 2.75, y + 26.2, -d + Math.sin(a) * 2.75, '#2c3338', 5), rod(0.09, 0.09, 2.6, x + Math.cos(a) * 1.42, y + 26.2, -d + Math.sin(a) * 1.42, '#2c3338', 5)); }
    parts.push(box(9, 3.2, 5.4, x - 11, y + 1.4, -d + 1, '#f4ecdc'), box(1.1, 2.1, 0.1, x - 10, y + 1, -d + 3.75, '#2f6f86'), box(1.2, 1, 0.1, x - 13, y + 1.7, -d + 3.75, '#33464e'), box(0.9, 2.2, 0.9, x - 8.4, y + 5, -d + 1, '#a8563c'));
    for (const s of [-1, 1]) parts.push(tint(new THREE.BoxGeometry(9.8, 0.22, 3.6).rotateX(s * 0.7).translate(x - 11, y + 4, -d + 1 + s * 1.35), '#5c6670'));
    // Low stone wall down the left side, and rocks along the water's edge
    const R = rng(3), stone = []; for (let i = 0; i < 90; i++) { const q = 40 + i * 3.3, wx = -52 + Math.sin(q * 0.03) * 5, g = h(wx, -q); stone.push(box(0.75, 0.75 + R() * 0.2, 3.36, wx, g + 0.28, -q, ['#8d8a80', '#a09c90', '#7f7c74'][i % 3], Math.cos(q * 0.03) * -0.15)); }
    for (let i = 0; i < 600 && stone.length < 150; i++) { const rx = 40 + R() * 60, rd = R() * 440, s = course.sd.water(rx, rd); if (Math.abs(s + 1) > 2.4) continue; const k = 0.5 + R() * 1.5; stone.push(tint(roughen(new THREE.IcosahedronGeometry(k, 0), k * 0.5, i).scale(1.2, 0.7, 1).translate(rx, 0.1, -rd), ['#6f6a62', '#8b857a', '#5c5852'][i % 3])); }
    group.add(solid(parts), solid(stone));
    const sails = [[190, 620, 1], [120, 760, 1.3], [260, 520, 0.8]].map(([sx, sd, k]) => { const tri = (w, hh, dx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([dx, 1.6, 0, dx + w, 1.9, 0.6, dx, hh, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); g.computeVertexNormals(); return tint(g, '#fdf8ec'); }; const m = new THREE.Mesh(mergeGeometries([tri(5.2, 13, 0.2), tri(-3.8, 11, -0.2), box(8.6, 1.1, 2, 0.5, 0.7, 0, '#8a3a2a'), rod(0.09, 0.06, 13, 0, 0.8, 0, '#6b4a30', 6)]), painted({ side: THREE.DoubleSide })); m.position.set(sx, 0, -sd); m.scale.setScalar(k * 1.7); group.add(m); return m; });
    const beam = glows([[x, y + 27.5, -d, 9, 0.6, 0.52, 0.3]], uniforms); group.add(beam);
    return { group, update(t) { sails.forEach((m, i) => { m.rotation.z = Math.sin(t * 0.7 + i * 2) * 0.05; m.position.x += Math.sin(t * 0.05 + i) * 0.002; }); } };
  },

  /* Red buttes all round, and a great arch standing behind the green. */
  'copper-canyon'(course, h) {
    const group = new THREE.Group(), R = rng(12), rocks = [];
    const butte = (x, d, r, hh, seed) => {
      // Skirt of rubble, sheer wall, ledge, second wall, flat top.
      const prof = [[1.62, 0], [1.5, 0.05], [1.36, 0.12], [1.2, 0.21], [1.06, 0.3], [1.02, 0.31], [1.01, 0.38], [1, 0.45], [0.985, 0.52], [0.97, 0.59], [0.96, 0.62], [0.87, 0.635], [0.86, 0.7], [0.85, 0.77], [0.835, 0.84], [0.82, 0.91], [0.8, 0.965], [0.76, 0.99], [0.5, 1], [0.001, 1.005]], S = 52;
      const g = welded(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a * r, b * hh)), S)), p = g.attributes.position, wide = 1 + R() * 0.6, deep = 0.8 + R() * 0.3, turn = R() * 3;
      for (let n = 0; n < p.count; n++) {
        const px = p.getX(n), py = p.getY(n), pz = p.getZ(n), a = Math.atan2(pz, px), q = Math.hypot(px, pz), wall = THREE.MathUtils.smoothstep(py / hh, 0.05, 0.34);
        const big = noise(Math.cos(a) * 1.9 + 7, Math.sin(a) * 1.9 + 7, seed), flute = noise(Math.cos(a) * 7 + 20, Math.sin(a) * 7 + 20 + py * 0.012, seed + 50), rub = noise(Math.cos(a) * 9 + 30, py * 0.2 + Math.sin(a) * 9, seed + 90);
        const m = q < 0.1 ? 0 : 1 + big * 0.24 + flute * (0.05 + 0.11 * wall) + rub * 0.05; p.setXYZ(n, px * m * wide, py + (py / hh > 0.95 ? big * hh * 0.05 : 0), pz * m * deep);
      }
      g.rotateY(turn).translate(x, h(x, -d) - 6, -d); rocks.push(g);
    };
    [[-70, 276, 20, 46], [-116, 214, 24, 58], [88, 282, 19, 40], [128, 208, 27, 62], [-124, 116, 22, 52], [134, 92, 24, 50], [-44, 372, 30, 66], [66, 392, 32, 84], [-170, 312, 38, 90], [180, 340, 40, 88], [6, 500, 44, 104]].forEach((q, i) => butte(...q, i + 1));
    // The arch
    const ax = 4, ad = 246, ay = h(ax, -ad) - 3, path = new THREE.CatmullRomCurve3([[-30, -2], [-27, 12], [-19, 24], [-5, 31], [9, 30.5], [20, 22], [26, 9], [28, -2]].map(([x, y]) => V(ax + x, ay + y, -ad))), RS = 22, LS = 84, fr = path.computeFrenetFrames(LS, false), P = [], idx = [];
    for (let i = 0; i <= LS; i++) { const t = i / LS, c = path.getPointAt(t); for (let j = 0; j < RS; j++) { const a = (j / RS) * 6.2832, foot = Math.abs(t - 0.5) * 2, r = 4 + foot * foot * foot * 6 + noise(t * 9, 3, 5) * 1.3 + noise(Math.cos(a) * 1.6 + t * 16, Math.sin(a) * 1.6 + 9, 8) * 1.5; const n = fr.normals[i], b = fr.binormals[i], u = Math.cos(a) * r, w = Math.sin(a) * r * 0.86; P.push(c.x + n.x * u + b.x * w, c.y + n.y * u + b.y * w, c.z + n.z * u + b.z * w); if (i < LS) { const k = i * RS + j, m = i * RS + ((j + 1) % RS); idx.push(k, m, k + RS, m, m + RS, k + RS); } } }
    const arch = new THREE.BufferGeometry(); arch.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); arch.setIndex(idx); rocks.push(arch);
    // Boulders
    for (let i = 0; i < 400 && rocks.length < 74; i++) { const x = -80 + R() * 170, d = 58 + R() * 170; if (course.sd.fair(x, d) < 12 || course.sd.green(x, d) < 10 || course.sd.water(x, d) < 3) continue; const k = 0.4 + R() * R() * 2.4, g = welded(new THREE.IcosahedronGeometry(k, 2)); lumpy(g, k * 0.55, 1.1 / k, i); g.scale(1.25, 0.72, 1).rotateY(R() * 6).translate(x, h(x, -d) + k * 0.12, -d); rocks.push(g); }
    for (const g of rocks) g.computeVertexNormals();
    const m = new THREE.Mesh(mergeGeometries(rocks), stoneMat('canyon')); m.receiveShadow = true; m.castShadow = true; group.add(m); return { group };
  },

  /* A wall of snowy peaks and a cabin with its stove lit. */
  snowline(course, h, uniforms) {
    const group = new THREE.Group(), A = 320, N = 44, cx = 40, cd = 230, P = [], idx = [];
    // One ring of mountains: sharp ridges from folded noise, tallest straight ahead.
    const ridge = (x, z) => { let v = 0, a = 0.56, f = 1 / 210, w = 1; for (let o = 0; o < 5; o++) { let n = 1 - Math.abs(noise(x * f + o * 17, z * f + o * 9, 60 + o)) * 1.35; n = Math.max(0, n); n *= n * w; w = Math.min(1, n * 1.7); v += n * a; a *= 0.42; f *= 2.05; } return v; };
    const tops = [[-60, 1010, 170, 330], [215, 1120, 200, 420], [90, 880, 90, 130], [420, 960, 150, 280], [-330, 950, 160, 290], [640, 700, 170, 270], [-560, 640, 170, 250], [790, 330, 180, 250], [-740, 260, 180, 260], [-200, 830, 90, 120], [560, 1150, 160, 300], [40, -700, 220, 200], [700, -300, 200, 220], [-600, -400, 200, 220]];
    const peak = (x, d) => { let v = 0; for (const [px, pd, w, t] of tops) v = Math.max(v, t * Math.exp(-Math.hypot(x - px, d - pd) / w)); return v; };
    for (let j = 0; j <= N; j++) for (let i = 0; i < A; i++) { const a = (i / A) * 6.28319, r = 540 + 900 * Math.pow(j / N, 1.15), x = cx + Math.sin(a) * r, d = cd + Math.cos(a) * r, k = j / N, env = THREE.MathUtils.smoothstep(k, 0, 0.3), rough = ridge(x, d); P.push(x, -34 + env * (peak(x, d) * (0.72 + 0.5 * rough) + 95 * rough), -d); if (j < N) { const q = j * A + i, m = j * A + ((i + 1) % A); idx.push(q, m, q + A, m, m + A, q + A); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, stoneMat('peaks')); m.frustumCulled = false; group.add(m);
    // Cabin
    const x = 92, d = 452, y = h(x, -d), logs = []; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { logs.push(tint(new THREE.CylinderGeometry(0.19, 0.19, 8.4, 7).rotateZ(Math.PI / 2).translate(x, y + 0.2 + i * 0.35, -d + s * 2.8), i % 2 ? '#7d5434' : '#6d4629'), tint(new THREE.CylinderGeometry(0.19, 0.19, 6.2, 7).rotateX(Math.PI / 2).translate(x + s * 4, y + 0.36 + i * 0.35, -d), i % 2 ? '#7d5434' : '#6d4629')); }
    for (const s of [-1, 1]) logs.push(tint(new THREE.BoxGeometry(9.8, 0.3, 4.4).rotateX(s * 0.66).translate(x, y + 4.5, -d + s * 1.65), '#eef3fb'), tint(new THREE.BoxGeometry(9.6, 0.2, 4.3).rotateX(s * 0.66).translate(x, y + 4.3, -d + s * 1.65), '#4a3524')); logs.push(box(1.1, 3.4, 1.1, x + 2.4, y + 5.2, -d - 0.9, '#77736c'), box(1.2, 2.2, 0.1, x - 1.4, y + 1.2, -d + 3.02, '#3f2c1d')); group.add(solid(logs));
    const pane = new THREE.Mesh(mergeGeometries([[1.4, 3.03], [2.9, 3.03]].map(([a, b]) => new THREE.PlaneGeometry(1, 0.95).translate(x + a, y + 1.9, -d + b))), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.8, 0.36), toneMapped: false })); group.add(pane);
    const smoke = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 16 }, (_, i) => [x + 2.4, i / 16, -d - 0.9]).flat(), 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: uniforms.time, uW: uniforms.wind, uY: { value: y + 7 } }, vertexShader: 'uniform float uT; uniform vec2 uW; uniform float uY; varying float a; void main(){ float t = fract(position.y + uT * .06); vec3 p = vec3(position.x, uY + t * 12., position.z); p.xz += uW * t * t * 2. + vec2(sin(t * 9. + position.y * 20.), 0.) * t; vec4 q = viewMatrix * vec4(p, 1.); a = sin(t * 3.14) * .3; gl_PointSize = clamp((1. + t * 4.) * projectionMatrix[1][1] / -q.z * 420., 1., 160.); gl_Position = projectionMatrix * q; }', fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.93), a * pow(max(0., 1. - r), 1.5)); }' })); smoke.frustumCulled = false; smoke.renderOrder = 6; group.add(smoke);
    return { group };
  },
};
export function landmark(course, h, uniforms, look) { const f = BUILD[course.def.id]; return f ? f(course, h, uniforms, look) : null; }
