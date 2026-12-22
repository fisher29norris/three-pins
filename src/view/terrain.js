import * as THREE from 'three';
import { NOISE } from './look.js';

function lines(ranges) {
  const out = [];
  for (const [a, b, step] of ranges) {
    const n = Math.max(1, Math.round((b - a) / step));
    for (let i = 0; i < n; i++) out.push(a + ((b - a) * i) / n);
  }
  out.push(ranges[ranges.length - 1][1]);
  return out;
}

/**
 * The colour of the ground at a point. The terrain and the grass blades both use it,
 * so blades always grow out of ground that matches them.
 */
export const TURF_GLSL = `
  uniform sampler2D uMask; uniform sampler2D uGeo; uniform vec4 uB; ${NOISE}
  vec4 maskAt(vec2 q){ vec2 u = (q - uB.xy) / uB.zw; vec4 sd = (texture2D(uMask, u) - .5) * 12.; vec2 o = max(-u, u - 1.); return mix(sd, vec4(6.), step(0., max(o.x, o.y))); }
  vec4 geoAt(vec2 q){ return texture2D(uGeo, (q - uB.xy) / uB.zw); }
  float stripeAt(vec2 q){ return smoothstep(-.1, .1, sin((q.x + q.y * .16) * .62)); }
  float stripe2(vec2 q){ return smoothstep(-.1, .1, sin((q.y - q.x * .16) * .5)); }
  vec3 roughCol(vec2 q, float deep){ float a = vn(q * .06), b = vn(q * .31 + 9.);
    vec3 c = mix(vec3(.06,.135,.035), vec3(.115,.205,.05), a * .65 + b * .35);
    c = mix(c, vec3(.2,.2,.075), smoothstep(.55, .9, vn(q * .045 + 31.)) * .55);
    return mix(c, c * vec3(.8,.84,.72), deep); }
  vec3 fairCol(vec2 q){ return mix(vec3(.105,.235,.055), vec3(.175,.325,.08), stripeAt(q) * .72 + stripe2(q) * .28) * (.94 + .12 * vn(q * .09)); }`;

/** One continuous mesh whose grid is fine around the green and coarse far away. */
export function buildTerrain(course, uniforms, detail) {
  const def = course.def, [bx0, bx1, bd0, bd1] = def.bounds, g = def.green;
  const X = lines([[-620, -320, 100], [-320, bx0 - 40, 24], [bx0 - 40, bx0, 6], [bx0, g.x - 22, 2.6], [g.x - 22, g.x + 26, 0.6], [g.x + 26, bx1, 2.6], [bx1, bx1 + 40, 6], [bx1 + 40, 360, 24], [360, 660, 100]]);
  const D = lines([[-330, -130, 66], [-130, bd0, 14], [bd0, -9, 3], [-9, 9, 1], [9, g.d - 24, 2.4], [g.d - 24, g.d + 22, 0.6], [g.d + 22, bd1, 2.6], [bd1, bd1 + 60, 7], [bd1 + 60, 560, 28], [560, 960, 100]]);
  const nx = X.length, nd = D.length;
  const pos = new Float32Array(nx * nd * 3);
  for (let j = 0, k = 0; j < nd; j++) for (let i = 0; i < nx; i++) {
    let h = course.height(X[i], -D[j]);
    // Distant ground swells into hills that frame the hole. Never in play.
    const o = Math.max(0, bx0 - 30 - X[i], X[i] - bx1 - 30, bd0 - 30 - D[j], D[j] - bd1 - 40);
    h += Math.min(1, o / 200) * (26 + 16 * Math.sin(X[i] * 0.011 + 1) * Math.cos(D[j] * 0.009));
    pos[k++] = X[i]; pos[k++] = h; pos[k++] = -D[j];
  }
  const idx = new Uint32Array((nx - 1) * (nd - 1) * 6);
  for (let j = 0, k = 0; j < nd - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[k++] = a; idx[k++] = b; idx[k++] = d; idx[k++] = a; idx[k++] = d; idx[k++] = c;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const find = (arr, v) => {
    let lo = 0, hi = arr.length - 2;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; }
    return lo;
  };
  /** Height of the drawn mesh, so things sit on it exactly. */
  function meshHeight(x, z) {
    const d = -z, i = find(X, x), j = find(D, d);
    const u = (x - X[i]) / (X[i + 1] - X[i]), v = (d - D[j]) / (D[j + 1] - D[j]);
    const at = (a, b) => pos[(b * nx + a) * 3 + 1];
    const h00 = at(i, j), h10 = at(i + 1, j), h01 = at(i, j + 1), h11 = at(i + 1, j + 1);
    return u >= v ? h00 + (h10 - h00) * u + (h11 - h10) * v : h00 + (h11 - h01) * u + (h01 - h00) * v;
  }

  // Distance to each surface edge in one small texture (crisp edges at any zoom), and
  // height, depth of rough, shade under trees and distance to water in another.
  const mw = 232, mh = 448, sx = (bx1 - bx0) / mw, sd = (bd1 - bd0) / mh;
  const data = new Uint8Array(mw * mh * 4), geoD = new Float32Array(mw * mh * 4), shade = new Float32Array(mw * mh);
  for (const t of course.trees) {
    const r = t.canR * 1.25, i0 = Math.floor((t.x - r - bx0) / sx), i1 = Math.ceil((t.x + r - bx0) / sx), j0 = Math.floor((-t.z - r - bd0) / sd), j1 = Math.ceil((-t.z + r - bd0) / sd);
    for (let j = Math.max(0, j0); j < Math.min(mh, j1); j++) for (let i = Math.max(0, i0); i < Math.min(mw, i1); i++) {
      const q = Math.hypot(bx0 + (i + 0.5) * sx - t.x, bd0 + (j + 0.5) * sd + t.z) / r;
      if (q < 1) { const k = j * mw + i; shade[k] = 1 - (1 - shade[k]) * (1 - (1 - q * q) * 0.75); }
    }
  }
  const enc = (v) => Math.max(0, Math.min(255, Math.round((v / 6) * 127.5 + 127.5)));
  for (let j = 0, k = 0; j < mh; j++) for (let i = 0; i < mw; i++, k += 4) {
    const x = bx0 + (i + 0.5) * sx, d = bd0 + (j + 0.5) * sd, f = course.sd.fair(x, d);
    data[k] = enc(f); data[k + 1] = enc(course.sd.green(x, d)); data[k + 2] = enc(course.sd.sand(x, d)); data[k + 3] = enc(course.sd.tee(x, d));
    geoD[k] = meshHeight(x, -d); geoD[k + 1] = Math.max(0, Math.min(1, (f - 8) / 14)); geoD[k + 2] = shade[k >> 2]; geoD[k + 3] = Math.min(30, course.sd.water(x, d));
  }
  const mask = new THREE.DataTexture(data, mw, mh, THREE.RGBAFormat);
  mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.needsUpdate = true;
  const half = new Uint16Array(geoD.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(geoD[i]);
  const geoT = new THREE.DataTexture(half, mw, mh, THREE.RGBAFormat, THREE.HalfFloatType);
  geoT.magFilter = geoT.minFilter = THREE.LinearFilter; geoT.needsUpdate = true;
  const shared = { uMask: { value: mask }, uGeo: { value: geoT }, uB: { value: new THREE.Vector4(bx0, bd0, bx1 - bx0, bd1 - bd0) } };

  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uDet: { value: detail }, uCup: uniforms.cup, uGrid: uniforms.grid, uWater: { value: def.waterLevel } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform sampler2D uDet; uniform vec4 uCup; uniform float uWater; uniform float uGrid; float gTurf = 0.; float gSpec = 0.; ${TURF_GLSL}`)
      .replace('#include <color_fragment>', `
      vec2 q = vec2(vW.x, -vW.z);
      vec2 cq = vW.xz - uCup.xy;
      if (dot(cq, cq) < uCup.z) discard;
      vec4 sd = maskAt(q); vec4 ge = geoAt(q);
      float dist = length(vViewPosition);
      float aa = clamp(dist * .004, .015, 1.2);
      float near = 1. - smoothstep(10., 70., dist), close = 1. - smoothstep(4., 22., dist);
      vec4 d1 = texture2D(uDet, q * .55); d1.g = texture2D(uDet, q * .95).g; vec4 d2 = texture2D(uDet, q.yx * .137 + .37);
      // Rough: clumpy, darker down among the blades.
      float edge = (d1.a - .5) * .5 * near;
      vec3 col = roughCol(q, ge.g);
      col *= 1. + ((d1.r - .5) * 1.25 * near + (d2.r - .5) * .9 * (1. - close * .5)) * .9;
      col = mix(col, vec3(.13,.1,.045) * (.7 + d2.a * .7), smoothstep(.5, 1., ge.b) * .45);
      // First cut, then the mown fairway.
      vec3 fw = fairCol(q) * (1. + (d1.g - .5) * .75 * near + (d2.g - .5) * .3);
      col = mix(col, mix(col, fw * .82, .55), 1. - smoothstep(1.5 - aa, 1.7 + aa, sd.r + edge));
      col = mix(col, fw, 1. - smoothstep(-aa, aa, sd.r + edge * .5));
      vec3 fr = vec3(.135,.275,.065) * (1. + (d1.g - .5) * .6 * near);
      col = mix(col, fr, 1. - smoothstep(1.8 - aa, 1.8 + aa, sd.g));
      float s2 = smoothstep(-.1, .1, sin((q.x * .8 - q.y * .6) * 1.9)), s3 = smoothstep(-.1, .1, sin((q.x * .6 + q.y * .8) * 1.9));
      vec3 gr = mix(vec3(.165,.355,.1), vec3(.23,.44,.135), s2 * .7 + s3 * .3) * (1. + ((texture2D(uDet, q * 2.1).g - .5) * .34 * close + (texture2D(uDet, q.yx * 7.3).g - .5) * .5 * (1. - smoothstep(1.5, 5., dist))) + (d2.a - .5) * .06);
      if (uGrid > .01) {
        vec2 e = abs(fract(q + .5) - .5), w = fwidth(q) * .75 + .008;
        float l = max(1. - smoothstep(w.x * .5, w.x * 1.5, e.x), 1. - smoothstep(w.y * .5, w.y * 1.5, e.y));
        gr = mix(gr, vec3(.1, .25, .06), l * .4 * uGrid * (1. - smoothstep(10., 24., dist)));
      }
      col = mix(col, gr, 1. - smoothstep(-aa, aa, sd.g));
      col = mix(col, mix(vec3(.13,.28,.065), vec3(.195,.37,.09), smoothstep(-.06, .06, sin(q.x * 3.1416 / 1.05))) * (1. + (d1.g - .5) * .7 * near), 1. - smoothstep(-aa, aa, sd.a));
      gTurf = 1.;
      // Bunkers: a shaded lip, raked sand, damp towards the middle.
      float bs = sd.b + edge * .25;
      col = mix(col, col * .5, 1. - smoothstep(0., .3 + aa, bs));
      float rk = sin((q.x * .7 + q.y * .5 + sin(q.y * .6) * .5) * 26.) * close;
      vec3 sand = vec3(.86,.69,.45) * (1. + (d1.b - .5) * .5 * near + (d2.a - .5) * .16 + rk * .045) * mix(1., .9, smoothstep(-1., -4., sd.b));
      float inS = 1. - smoothstep(-aa, aa, bs + .05);
      sand *= mix(.7, 1., smoothstep(-.02, -.5, bs));
      col = mix(col, sand, inS); gTurf *= 1. - inS;
      // Pond edge: damp earth.
      float wet = 1. - smoothstep(uWater + .1, uWater + .55 + (d2.a - .5) * .4, vW.y);
      col = mix(col, vec3(.085,.07,.035) * (.7 + d1.b * .6), wet * .85); gTurf *= 1. - wet;
      diffuseColor.rgb = col;`)
      // Low sun shines through the blades when you look towards it.
      .replace('#include <opaque_fragment>', `
      { vec3 sv = directionalLights[0].direction, vd = -normalize(vViewPosition); float back = pow(max(dot(vd, sv), 0.), 2.);
        outgoingLight += reflectedLight.directDiffuse * vec3(1., 1., .5) * back * gTurf * .7;
        outgoingLight *= 1. - .3 * ge.b; }
      #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return { mesh, meshHeight, shared, tris: idx.length / 3 };
}

/**
 * Real blades of grass around the camera. They live on a grid that slides along with the view,
 * and the graphics chip looks up the ground under each one, so nothing is placed by hand.
 */
export function buildGrass(shared, uniforms) {
  const group = new THREE.Group();
  const layer = (N, sp, blades, wide, tall) => {
    const pos = [], bl = [], idx = [];
    for (let b = 0; b < blades; b++) {
      const a = b * 2.4, r = Math.sqrt((b + 0.5) / blades) * 0.62, t = a * 1.7 + 0.5, i = pos.length / 3;
      const cx = Math.cos(a) * r, cz = Math.sin(a) * r, w = 0.5, dx = Math.cos(t) * w, dz = Math.sin(t) * w, h = 0.65 + ((b * 0.37) % 1) * 0.5;
      pos.push(cx, 0, cz, cx, 0, cz, cx, 1, cz); bl.push(-dx, -dz, h, b, dx, dz, h, b, 0, 0, h, b); idx.push(i, i + 1, i + 2);
    }
    const cell = new Float32Array(N * N * 2); for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) { cell[k++] = i - N / 2; cell[k++] = j - N / 2; }
    // Shuffle so a lower setting can simply draw fewer of them, evenly thinned.
    for (let i = N * N - 1, s = 7; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); for (const o of [0, 1]) { const q = cell[i * 2 + o]; cell[i * 2 + o] = cell[j * 2 + o]; cell[j * 2 + o] = q; } }
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aB', new THREE.Float32BufferAttribute(bl, 4)); g.setAttribute('aI', new THREE.InstancedBufferAttribute(cell, 2)); g.instanceCount = N * N;
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), own = { uC: { value: new THREE.Vector2() }, uSp: { value: sp }, uR: { value: (N * sp) / 2 }, uSz: { value: new THREE.Vector2(wide, tall) } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, own, { uT: uniforms.time, uWind: uniforms.wind, uBall: uniforms.ball });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aB; attribute vec2 aI; uniform vec2 uC; uniform float uSp; uniform float uR; uniform vec2 uSz; uniform float uT; uniform vec2 uWind; uniform vec4 uBall; varying vec3 vG; ${TURF_GLSL}`)
        .replace('#include <beginnormal_vertex>', `
        vec2 id = aI + floor(uC / uSp); float r1 = h2(id + 3.1), r2 = h2(id * 1.7 + 41.), r3 = h2(id * 2.3 + 11.);
        vec2 q0 = (id + vec2(r1, r2)) * uSp, q = q0 + position.xz * uSp * 1.5;
        vec4 sd = maskAt(q), ge = geoAt(q); float hx = geoAt(q + vec2(1.2, 0.)).r, hd = geoAt(q + vec2(0., 1.2)).r;
        vec3 objectNormal = normalize(vec3(ge.r - hx, 1.2, hd - ge.r));`)
        .replace('#include <begin_vertex>', `
        float rough = smoothstep(.0, 1.6, sd.r), tall = mix(.017, mix(.055, .15 + .09 * vn(q * .4), ge.g), rough);
        tall = mix(.02, tall, smoothstep(1.7, 2.1, sd.g)) * step(0., sd.g) * smoothstep(-.1, .1, sd.b);
        tall = mix(.012, tall, smoothstep(-.1, .1, sd.a)) * smoothstep(-.6, 1., ge.a - 5.4);
        tall *= 1. - .3 * smoothstep(.4, 1., ge.b);
        float far = distance(q, uC) / uR; tall *= 1. - smoothstep(.62, .98, far);
        vec3 root = vec3(q.x, ge.r - .006, -q.y);
        tall *= mix(uBall.w, 1., smoothstep(.12, .55, distance(root.xz, uBall.xz))) * smoothstep(.5, 1.3, distance(root, cameraPosition));
        float hh = tall * aB.z * (.7 + r3 * .6) * uSz.y;
        float gust = .5 + .5 * sin(uT * 1.7 + dot(q, normalize(uWind.xy + .001)) * -.55 + vn(q * .2) * 5.);
        vec2 lean = vec2(sin(aB.w * 2.1 + r1 * 6.), cos(aB.w * 1.3 + r2 * 6.)) * .42 + uWind * (.05 + .1 * gust) + vec2(sin(uT * 5. + r1 * 40.), 0.) * .05;
        float tip = position.y; vec2 px = aB.xy * uSz.x * (1. + rough * .7);
        vec3 transformed = root + vec3(px.x + lean.x * hh * tip, hh * tip * (1. - .12 * dot(lean, lean)), px.y + lean.y * hh * tip);
        if (hh < .003) transformed = vec3(0., -50., 0.);
        vec3 base = mix(fairCol(q), roughCol(q, ge.g), smoothstep(-.1, .1, sd.r)); base = mix(base, vec3(.145,.29,.068), step(sd.g, 1.8)); base = mix(base, vec3(.165,.33,.08), step(sd.a, 0.));
        vG = base * mix(.62, 1.55 + r3 * .55, tip) * mix(vec3(1.), vec3(1.25, 1.02, .7), r1 * r1 * rough * tip);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vG;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', `{ float back = pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 2.); outgoingLight += reflectedLight.directDiffuse * vec3(1.05, 1., .5) * back * 1.3; }\n#include <opaque_fragment>`);
    };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; group.add(mesh);
    return { mesh, own, total: N * N, reach: (N * sp) / 2 };
  };
  const a = layer(84, 0.15, 8, 0.0075, 1), b = layer(96, 0.42, 9, 0.02, 1.25);
  return {
    group,
    /** Slide the patch to just ahead of the lens. */
    update(cam, look) {
      const dx = look.x - cam.x, dz = look.z - cam.z, l = Math.hypot(dx, dz) || 1;
      for (const L of [a, b]) L.own.uC.value.set(cam.x + (dx / l) * L.reach * 0.78, -(cam.z + (dz / l) * L.reach * 0.78));
    },
    setLevel(k) { a.mesh.geometry.instanceCount = Math.round(a.total * k); b.mesh.geometry.instanceCount = Math.round(b.total * k); group.visible = k > 0; for (const L of [a, b]) L.own.uSz.value.x = (L === a ? 0.0075 : 0.02) * (k < 1 ? 1.35 : 1); },
  };
}
