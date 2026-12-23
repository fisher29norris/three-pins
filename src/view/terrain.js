import * as THREE from 'three';
import { rng } from '../sim/dmath.js';
import { TURF_DEFS, turfColors, landShape } from './look.js';
import { themeOf } from './themes.js';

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
  ${TURF_DEFS}  uniform sampler2D uMask; uniform sampler2D uGeo; uniform sampler2D uDet; uniform sampler2D uTint; uniform vec4 uB;
  // The slow drift of color over the turf comes from one small repeating sheet, read once:
  // R light and dark rough, G sun-dried patches, B fairway shading.
  float h2(vec2 p){ p = fract(p * vec2(.1031,.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  vec4 maskAt(vec2 q){ vec2 u = (q - uB.xy) / uB.zw; vec4 sd = (texture2D(uMask, u) - .5) * 12.; vec2 o = max(-u, u - 1.); return mix(sd, vec4(6.), step(0., max(o.x, o.y))); }
  vec4 geoAt(vec2 q){ return texture2D(uGeo, (q - uB.xy) / uB.zw); }
  vec4 tintAt(vec2 q){ return texture2D(uTint, q / 256.); }
  float stripeAt(vec2 q){ return smoothstep(-.1, .1, sin((q.x + q.y * .16) * .62)); }
  float stripe2(vec2 q){ return smoothstep(-.1, .1, sin((q.y - q.x * .16) * .5)); }
  vec3 roughCol(vec4 t, float deep){
    vec3 c = mix(roughLo, roughHi, t.r);
    c = mix(c, dry, t.g * .55);
    return mix(c, c * vec3(.8,.84,.72), deep); }
  vec3 fairCol(vec2 q, vec4 t){ return mix(fairLo, fairHi, stripeAt(q) * .72 + stripe2(q) * .28) * (.94 + .12 * t.b); }`;

/** Repeating 256 m sheet of soft noise, one texel a metre. */
function tintTexture() {
  const N = 256, out = new Uint8Array(N * N * 4), R = rng(77), sm = (t) => t * t * (3 - 2 * t);
  const noise = (cells) => { const g = Float32Array.from({ length: cells * cells }, () => R()), k = cells / N; return (x, y) => { const u = x * k, v = y * k, i = u | 0, j = v | 0, f = sm(u - i), h = sm(v - j), a = j * cells, b = ((j + 1) % cells) * cells, n = (i + 1) % cells; return (g[a + i] * (1 - f) + g[a + n] * f) * (1 - h) + (g[b + i] * (1 - f) + g[b + n] * f) * h; }; };
  const wide = noise(15), fine = noise(79), dry = noise(12), fair = noise(23);
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k += 4) { out[k] = 255 * (wide(x, y) * 0.65 + fine(x, y) * 0.35); out[k + 1] = 255 * sm(Math.max(0, Math.min(1, (dry(x, y) - 0.55) / 0.35))); out[k + 2] = 255 * fair(x, y); out[k + 3] = 255; }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** The ground's materials and the values they read. Made once: a new hole only swaps the maps. */
let kit = null;
export function turfKit(uniforms, detail) {
  if (kit) return kit;
  const shared = { uTurf: turfColors, ...landShape, uTint: { value: tintTexture() }, uDet: { value: detail }, uMask: { value: null }, uGeo: { value: null }, uB: { value: new THREE.Vector4() }, uWater: { value: 0 } };
  const turf = (cup) => {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff }); if (cup) mat.defines = { CUP: 1 };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uCup: uniforms.cup, uGrid: uniforms.grid });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform vec4 uCup; uniform float uWater; uniform float uGrid; uniform float uStrata; uniform float uBlade; float gTurf = 0.; float gSpec = 0.; ${TURF_GLSL}`)
      .replace('#include <color_fragment>', `
      vec2 q = vec2(vW.x, -vW.z);
      #ifdef CUP
      vec2 cq = vW.xz - uCup.xy;
      if (dot(cq, cq) < uCup.z) discard;
      #endif
      vec2 qx = dFdx(q), qy = dFdy(q);
      vec4 sd = maskAt(q); vec4 ge = geoAt(q);
      float dist = length(vViewPosition);
      float aa = clamp(dist * .004, .015, 1.2);
      float near = 1. - smoothstep(10., 70., dist), close = 1. - smoothstep(4., 22., dist);
      vec4 d1 = texture2D(uDet, q * .55), tn = tintAt(q); vec4 d2 = texture2D(uDet, q.yx * .137 + .37);
      d1.g = texture2D(uDet, q * .95).g;
      // Rough: clumpy, darker down among the blades.
      float edge = (d1.a - .5) * .5 * near;
      vec3 col = roughCol(tn, ge.g);
      col *= 1. + ((d1.r - .5) * 1.25 * near + (d2.r - .5) * .9 * (1. - close * .5)) * .9 * min(1., .3 + uBlade * .7);
      col = mix(col, earth * (.7 + d2.a * .7), smoothstep(.5, 1., ge.b) * .45);
      // First cut, then the mown fairway.
      vec3 fw = fairCol(q, tn) * (1. + (d1.g - .5) * .75 * near + (d2.g - .5) * .3);
      col = mix(col, mix(col, fw * .82, .55), 1. - smoothstep(1.5 - aa, 1.7 + aa, sd.r + edge));
      col = mix(col, fw, 1. - smoothstep(-aa, aa, sd.r + edge * .5));
      vec3 fr = fringe * (1. + (d1.g - .5) * .6 * near);
      col = mix(col, fr, 1. - smoothstep(1.8 - aa, 1.8 + aa, sd.g));
      if (sd.g < aa) {
      // The tight nap of the green, only right by your feet.
      float tight = 0.; if (dist < 5.) tight = (textureLod(uDet, q.yx * 7.3, log2(max(length(qx), length(qy)) * 3738. + .001)).g - .5) * .5 * (1. - smoothstep(1.5, 5., dist));
      float s2 = smoothstep(-.1, .1, sin((q.x * .8 - q.y * .6) * 1.9)), s3 = smoothstep(-.1, .1, sin((q.x * .6 + q.y * .8) * 1.9));
      vec3 gr = mix(greenLo, greenHi, s2 * .7 + s3 * .3) * (1. + ((d1.g - .5) * .3 * close + tight) + (d2.a - .5) * .06);
      if (uGrid > .01) {
        vec2 e = abs(fract(q + .5) - .5), w = (abs(qx) + abs(qy)) * .75 + .008;
        float l = max(1. - smoothstep(w.x * .5, w.x * 1.5, e.x), 1. - smoothstep(w.y * .5, w.y * 1.5, e.y));
        gr = mix(gr, greenLo * .66, l * .4 * uGrid * (1. - smoothstep(10., 24., dist)));
      }
      col = mix(col, gr, 1. - smoothstep(-aa, aa, sd.g));
      }
      col = mix(col, mix(teeLo, teeHi, smoothstep(-.06, .06, sin(q.x * 3.1416 / 1.05))) * (1. + (d1.g - .5) * .7 * near), 1. - smoothstep(-aa, aa, sd.a));
      gTurf = 1.;
      // Bunkers: a shaded lip, raked sand, damp towards the middle.
      float bs = sd.b + edge * .25;
      col = mix(col, col * .5, 1. - smoothstep(0., .3 + aa, bs));
      float rk = sin((q.x * .7 + q.y * .5 + sin(q.y * .6) * .5) * 26.) * close;
      vec3 sandy = sand * (1. + (d1.b - .5) * .5 * near + (d2.a - .5) * .16 + rk * .045) * mix(1., .9, smoothstep(-1., -4., sd.b));
      float inS = 1. - smoothstep(-aa, aa, bs + .05);
      sandy *= mix(.7, 1., smoothstep(-.02, -.5, bs));
      col = mix(col, sandy, inS); gTurf *= 1. - inS;
      // Pond edge: damp earth.
      float wet = 1. - smoothstep(uWater + .1, uWater + uLand.z + (d2.a - .5) * .4 * uLand.z, vW.y);
      col = mix(col, bank * (.7 + d1.b * .6), wet * .85); gTurf *= 1. - wet;
      // Bare rock where it is too steep to mow, banded in some places, and snow high up.
      float steep = 1. - dot(normalize(vNormal), viewMatrix[1].xyz) + (d2.r - .5) * .1, rocky = smoothstep(uLand.x, uLand.x + .09, steep) * uLand.y * smoothstep(1., 4., sd.g) * smoothstep(-1., 1.5, sd.a) * smoothstep(2.5, 5., sd.b) * max(step(.5, uStrata), 1. - smoothstep(8., 13., ge.a));
      if (rocky > .001) { float band = sin(vW.y * 1.9 + tn.b * 5. + sin(vW.y * .47) * 2.) * .5 + .5; vec3 rk3 = mix(rockLo, rock, mix(d2.a * .5 + tn.b * .6, band, uStrata)); col = mix(col, rk3 * (.86 + d2.a * .28), rocky); gTurf *= 1. - rocky; }
      float snow = smoothstep(uLand.w, uLand.w + 9., vW.y + (tn.r - .5) * 16.) * smoothstep(.62, .3, steep); if (snow > .001) { col = mix(col, vec3(.86, .9, .98), snow); gTurf *= 1. - snow; }
      diffuseColor.rgb = col;`)
      // Low sun shines through the blades when you look towards it.
      .replace('#include <opaque_fragment>', `
      { vec3 sv = directionalLights[0].direction, vd = -normalize(vViewPosition); float back = pow(max(dot(vd, sv), 0.), 2.);
        outgoingLight += reflectedLight.directDiffuse * vec3(1., 1., .5) * back * gTurf * .7;
        outgoingLight *= 1. - .3 * ge.b; }
      #include <opaque_fragment>`);
  };
  return mat; };
  return (kit = { plain: turf(false), holed: turf(true), shared });
}

/** One continuous mesh whose grid is fine around the green and coarse far away. */
export function* buildTerrain(course, uniforms, detail) {
  const def = course.def, [bx0, bx1, bd0, bd1] = def.bounds, g = def.green;
  const hills = themeOf(def).backdrop.hills;
  const X = lines([[-620, -320, 100], [-320, bx0 - 40, 24], [bx0 - 40, bx0, 6], [bx0, g.x - 22, 2.6], [g.x - 22, g.x + 26, 0.6], [g.x + 26, bx1, 2.6], [bx1, bx1 + 40, 6], [bx1 + 40, 360, 24], [360, 660, 100]]);
  const D = lines([[-330, -130, 66], [-130, bd0, 14], [bd0, -9, 3], [-9, 9, 1], [9, g.d - 24, 2.4], [g.d - 24, g.d + 22, 0.6], [g.d + 22, bd1, 2.6], [bd1, bd1 + 60, 7], [bd1 + 60, Math.max(560, bd1 + 144), 28], [Math.max(560, bd1 + 144), Math.max(960, bd1 + 544), 100]]);
  const nx = X.length, nd = D.length;
  const pos = new Float32Array(nx * nd * 3);
  for (let j = 0, k = 0; j < nd; j++) { if (j % 12 === 0) yield; for (let i = 0; i < nx; i++) {
    let h = course.height(X[i], -D[j]);
    // Distant ground swells into hills that frame the hole. Never in play.
    const o = Math.max(0, bx0 - 30 - X[i], X[i] - bx1 - 30, bd0 - 30 - D[j], D[j] - bd1 - 40);
    h += Math.min(1, o / 200) * (def.sea ? Math.min(1, Math.max(0, course.sd.water(X[i], D[j]) / 90)) : 1) * (hills[0] + hills[1] * Math.sin(X[i] * 0.011 + 1) * Math.cos(D[j] * 0.009));
    pos[k++] = X[i]; pos[k++] = h; pos[k++] = -D[j];
  } }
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
  const mw = Math.round((bx1 - bx0) * 0.9915), mh = Math.round((bd1 - bd0) * 0.9412), sx = (bx1 - bx0) / mw, sd = (bd1 - bd0) / mh;
  const data = new Uint8Array(mw * mh * 4), geoD = new Float32Array(mw * mh * 4), shade = new Float32Array(mw * mh);
  for (const t of course.trees) {
    const r = t.canR * 1.25, i0 = Math.floor((t.x - r - bx0) / sx), i1 = Math.ceil((t.x + r - bx0) / sx), j0 = Math.floor((-t.z - r - bd0) / sd), j1 = Math.ceil((-t.z + r - bd0) / sd);
    for (let j = Math.max(0, j0); j < Math.min(mh, j1); j++) for (let i = Math.max(0, i0); i < Math.min(mw, i1); i++) {
      const q = Math.hypot(bx0 + (i + 0.5) * sx - t.x, bd0 + (j + 0.5) * sd + t.z) / r;
      if (q < 1) { const k = j * mw + i; shade[k] = 1 - (1 - shade[k]) * (1 - (1 - q * q) * 0.75); }
    }
  }
  const enc = (v) => Math.max(0, Math.min(255, Math.round((v / 6) * 127.5 + 127.5)));
  for (let j = 0, k = 0; j < mh; j++) { if (j % 32 === 0) yield; for (let i = 0; i < mw; i++, k += 4) {
    const x = bx0 + (i + 0.5) * sx, d = bd0 + (j + 0.5) * sd, f = course.sd.fair(x, d);
    data[k] = enc(f); data[k + 1] = enc(course.sd.green(x, d)); data[k + 2] = enc(course.sd.sand(x, d)); data[k + 3] = enc(course.sd.tee(x, d));
    geoD[k] = meshHeight(x, -d); geoD[k + 1] = Math.max(0, Math.min(1, (f - 8) / 14)); geoD[k + 2] = shade[k >> 2]; geoD[k + 3] = Math.min(30, course.sd.water(x, d));
  } }
  const mask = new THREE.DataTexture(data, mw, mh, THREE.RGBAFormat);
  mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.needsUpdate = true;
  const half = new Uint16Array(geoD.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(geoD[i]);
  const geoT = new THREE.DataTexture(half, mw, mh, THREE.RGBAFormat, THREE.HalfFloatType);
  geoT.magFilter = geoT.minFilter = THREE.LinearFilter; geoT.needsUpdate = true;
  const maps = { uMask: mask, uGeo: geoT, uB: new THREE.Vector4(bx0, bd0, bx1 - bx0, bd1 - bd0), uWater: def.waterLevel };
  // Cut into tiles, so whatever is out of view costs nothing. Only the tile with the cup has to test for the hole.
  const { plain, holed, shared } = turfKit(uniforms, detail), mesh = new THREE.Group(), cuts = (n, k) => Array.from({ length: k + 1 }, (_, i) => Math.round(((n - 1) * i) / k)), CI = cuts(nx, 5), CJ = cuts(nd, 9), tiles = [];
  for (let b = 0; b < CJ.length - 1; b++) for (let a = 0; a < CI.length - 1; a++) {
    const part = new Uint32Array((CI[a + 1] - CI[a]) * (CJ[b + 1] - CJ[b]) * 6), tile = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3();
    for (let j = CJ[b], k = 0; j < CJ[b + 1]; j++) { const from = (j * (nx - 1) + CI[a]) * 6; part.set(idx.subarray(from, from + (CI[a + 1] - CI[a]) * 6), k); k += (CI[a + 1] - CI[a]) * 6; }
    for (let j = CJ[b]; j <= CJ[b + 1]; j++) for (let i = CI[a]; i <= CI[a + 1]; i++) box.expandByPoint(v.fromArray(pos, (j * nx + i) * 3));
    tile.setAttribute('position', geo.attributes.position); tile.setAttribute('normal', geo.attributes.normal); tile.setIndex(new THREE.BufferAttribute(part, 1)); tile.boundingBox = box; tile.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(tile, plain); m.receiveShadow = true; m.matrixAutoUpdate = false; mesh.add(m); tiles.push(m);
  }
  /** Tell the ground where the hole is cut. */
  const setCup = (x, z) => { for (const t of tiles) { const b = t.geometry.boundingBox; t.material = x > b.min.x - 0.2 && x < b.max.x + 0.2 && z > b.min.z - 0.2 && z < b.max.z + 0.2 ? holed : plain; } };
  return {
    mesh, meshHeight, shared, setCup,
    /** Put this hole's maps under the shared materials. */
    use() { for (const k in maps) shared[k].value = maps[k]; },
    dispose() { mask.dispose(); geoT.dispose(); geo.dispose(); for (const t of tiles) t.geometry.dispose(); },
  };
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
    g.setAttribute('aB', new THREE.Float32BufferAttribute(bl, 4)); const seen = new THREE.InstancedBufferAttribute(new Float32Array(cell), 2); seen.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', seen); g.instanceCount = 0;
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), own = { uC: { value: new THREE.Vector2() }, uSp: { value: sp }, uR: { value: (N * sp) / 2 }, uSz: { value: new THREE.Vector2(wide, tall) } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, own, { uT: uniforms.time, uWind: uniforms.wind, uBall: uniforms.ball });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aB; attribute vec2 aI; uniform vec2 uC; uniform float uSp; uniform float uR; uniform vec2 uSz; uniform float uT; uniform vec2 uWind; uniform vec4 uBall; uniform float uBlade; varying vec3 vG; ${TURF_GLSL}`)
        .replace('#include <beginnormal_vertex>', `
        vec2 id = aI + floor(uC / uSp); float r1 = h2(id + 3.1), r2 = h2(id * 1.7 + 41.), r3 = h2(id * 2.3 + 11.);
        vec2 q0 = (id + vec2(r1, r2)) * uSp, q = q0 + position.xz * uSp * 1.5;
        vec4 sd = maskAt(q), ge = geoAt(q); float hx = geoAt(q + vec2(1.2, 0.)).r, hd = geoAt(q + vec2(0., 1.2)).r;
        vec3 objectNormal = normalize(vec3(ge.r - hx, 1.2, hd - ge.r));`)
        .replace('#include <begin_vertex>', `
        vec4 tn = tintAt(q); float rough = smoothstep(.0, 1.6, sd.r), tall = mix(.017, mix(.055, .15 + .09 * tn.r, ge.g) * uBlade, rough) * (1. - smoothstep(uLand.x - .06, uLand.x + .03, 1. - objectNormal.y) * uLand.y);
        tall = mix(.02, tall, smoothstep(1.7, 2.1, sd.g)) * step(0., sd.g) * smoothstep(-.1, .1, sd.b);
        tall = mix(.012, tall, smoothstep(-.1, .1, sd.a)) * smoothstep(-.6, 1., ge.a - 5.4);
        tall *= 1. - .3 * smoothstep(.4, 1., ge.b);
        float far = distance(q, uC) / uR; tall *= 1. - smoothstep(.62, .98, far);
        vec3 root = vec3(q.x, ge.r - .006, -q.y); tall *= 1. - smoothstep(8., 14., cameraPosition.y - root.y);
        tall *= mix(uBall.w, 1., smoothstep(.12, .55, distance(root.xz, uBall.xz))) * smoothstep(.5, 1.3, distance(root, cameraPosition));
        float hh = tall * aB.z * (.7 + r3 * .6) * uSz.y;
        float gust = .5 + .5 * sin(uT * 1.7 + dot(q, normalize(uWind.xy + .001)) * -.55 + tn.b * 5.);
        vec2 lean = vec2(sin(aB.w * 2.1 + r1 * 6.), cos(aB.w * 1.3 + r2 * 6.)) * .42 + uWind * (.05 + .1 * gust) + vec2(sin(uT * 5. + r1 * 40.), 0.) * .05;
        float tip = position.y; vec2 px = aB.xy * uSz.x * (1. + rough * .7);
        vec3 transformed = root + vec3(px.x + lean.x * hh * tip, hh * tip * (1. - .12 * dot(lean, lean)), px.y + lean.y * hh * tip);
        if (hh < .003) transformed = vec3(0., -50., 0.);
        vec3 base = mix(fairCol(q, tn), roughCol(tn, ge.g), smoothstep(-.1, .1, sd.r)); base = mix(base, fringe * 1.06, step(sd.g, 1.8)); base = mix(base, (teeLo + teeHi) * .5, step(sd.a, 0.));
        vG = base * mix(.62, 1.55 + r3 * .55, tip) * mix(vec3(1.), vec3(1.25, 1.02, .7), r1 * r1 * rough * tip);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vG;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', `{ float back = pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 2.); outgoingLight += reflectedLight.directDiffuse * vec3(1.05, 1., .5) * back * 1.3; }\n#include <opaque_fragment>`);
    };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; group.add(mesh);
    return { mesh, own, total: N * N, use: N * N, reach: (N * sp) / 2, cell, seen, sp, g };
  };
  const a = layer(84, 0.15, 8, 0.0075, 1), b = layer(96, 0.42, 9, 0.02, 1.25);
  let was = null, on = true;
  return {
    group,
    /** Slide the patch to just ahead of the lens. */
    update(cam, look) {
      const dx = look.x - cam.x, dz = look.z - cam.z, l = Math.hypot(dx, dz) || 1;
      for (const L of [a, b]) L.own.uC.value.set(cam.x + (dx / l) * L.reach * 0.78, -(cam.z + (dz / l) * L.reach * 0.78));
    },
    /** Send only the tufts the lens can see: a phone held upright sees a narrow slice. high: metres above the ground. */
    cull(camera, high) {
      group.visible = on && high < 14; if (!group.visible) { was = null; return; }
      const e = camera.matrixWorld.elements, x = e[12], z = e[14], fl = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / fl, fz = -e[10] / fl;
      if (was && Math.hypot(x - was[0], z - was[1]) < 0.22 && fx * was[2] + fz * was[3] > 0.9997 && was[4] === camera.fov && was[5] === camera.aspect) return; was = [x, z, fx, fz, camera.fov, camera.aspect];
      // Looking down widens the slice near the feet, so it starts from a point behind the lens.
      const down = Math.min(1.2, Math.asin(Math.min(1, Math.abs(e[9])))), t = Math.tan((camera.fov * Math.PI) / 360), k = (camera.aspect * t) / Math.max(0.35, Math.cos(down) - Math.sin(down) * t) + 0.03, pad = 0.9 + high * 0.25;
      for (const L of [a, b]) {
        const c = L.cell, o = L.seen.array, sp = L.sp, bx = Math.floor(L.own.uC.value.x / sp), bz = Math.floor(L.own.uC.value.y / sp), r2 = L.reach * L.reach, ux = L.own.uC.value.x, uz = L.own.uC.value.y; let n = 0;
        for (let i = 0; i < L.use; i++) {
          const wx = (c[i * 2] + bx + 0.5) * sp, wd = (c[i * 2 + 1] + bz + 0.5) * sp, cx = wx - ux, cd = wd - uz; if (cx * cx + cd * cd > r2) continue;
          const rx = wx - x, rz = -wd - z, f = rx * fx + rz * fz, s = Math.abs(rx * fz - rz * fx); if (f < -0.6 || s > f * k + pad) continue; o[n * 2] = c[i * 2]; o[n * 2 + 1] = c[i * 2 + 1]; n++;
        }
        L.g.instanceCount = n; L.seen.clearUpdateRanges(); L.seen.addUpdateRange(0, n * 2); L.seen.needsUpdate = true; L.mesh.visible = n > 0;
      }
    },
    setLevel(k) { for (const L of [a, b]) { L.use = Math.round(L.total * k); L.own.uSz.value.x = (L === a ? 0.0075 : 0.02) * (k < 1 ? 1.35 : 1); } on = k > 0; was = null; },
  };
}
