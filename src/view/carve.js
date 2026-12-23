// Shapes and materials that scenery is carved from: rough rock, cut stone, far mountains, soft lights.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise } from '../sim/dmath.js';
import { tint } from './parts.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const painted = (extra) => new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });
/** Push the corners of a shape about, the same way wherever they meet. */
export function roughen(geo, amount, seed) {
  const p = geo.attributes.position, seen = new Map(), R = rng(seed);
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(); if (!seen.has(k)) seen.set(k, [(R() - 0.5) * amount, (R() - 0.5) * amount * 0.5, (R() - 0.5) * amount]); const o = seen.get(k); p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]); }
  return geo;
}
/** Soft round lights: a list of [x, y, z, size, r, g, b]. Drawn as one thing. drift makes them wander. */
export function glows(list, uniforms, drift = 0) {
  const g = new THREE.BufferGeometry(), f = (k, a, b) => new THREE.Float32BufferAttribute(list.flatMap((q) => q.slice(a, b)), k); g.setAttribute('position', f(3, 0, 3)); g.setAttribute('aS', f(1, 3, 4)); g.setAttribute('aC', f(3, 4, 7));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: uniforms.time },
    vertexShader: `attribute float aS; attribute vec3 aC; uniform float uT; varying vec3 v; void main(){ float id = fract(sin(dot(position.xz, vec2(12.99, 78.23))) * 43758.5); vec3 p = position;
      p += vec3(sin(uT * (.3 + id * .5) + id * 40.), sin(uT * (.5 + id * .4) + id * 20.) * .4, cos(uT * (.35 + id * .4) + id * 60.)) * ${drift.toFixed(2)};
      vec4 q = viewMatrix * vec4(p, 1.); float px = aS * projectionMatrix[1][1] / -q.z * 420.; gl_PointSize = clamp(px, 1.5, 260.);
      v = aC * (${drift ? '.5 + .5 * sin(uT * (1.2 + id * 2.) + id * 90.)' : '.9 + .1 * sin(uT * (3. + id * 3.) + id * 50.)'}) * min(1., px / 1.5); gl_Position = projectionMatrix * q; }`,
    fragmentShader: 'varying vec3 v; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 2.4); gl_FragColor = vec4(v * a, 1.);\n#include <colorspace_fragment>\n}' }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}
export const solid = (list, shadow = true) => { const m = new THREE.Mesh(mergeGeometries(list), painted()); m.castShadow = shadow; m.receiveShadow = true; return m; };

export const welded = (g) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-3); };
export const lumpy = (g, amount, f, seed) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = 1 + (noise(x * f + 40, z * f + y * f * 1.3 + 40, seed) * amount) / Math.hypot(x, y, z); p.setXYZ(i, x * m, y * m, z * m); } };
/** Rock colored pixel by pixel: banded sandstone, or grey stone under snow. */
export function stoneMat(kind) {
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
    if (kind !== 'canyon') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float far = distance(vP, cameraPosition); outgoingLight = mix(outgoingLight, ${kind === 'night' ? 'vec3(.05, .12, .19)' : 'vec3(.5, .64, .86)'}, clamp(1. - exp(-far * .00034), 0., .6) * (1. - .45 * smoothstep(40., 330., vP.y)));
      #include <opaque_fragment>`);
  };
  return m;
}

/** Mountains all round the hole. tops: [x, d, width, height] of the big ones. */
export function mountains(cx, cd, tops, kind) {
  const A = 320, N = 44, P = [], idx = [];
  // One ring of mountains: sharp ridges from folded noise, tallest straight ahead.
  const ridge = (x, z) => { let v = 0, a = 0.56, f = 1 / 210, w = 1; for (let o = 0; o < 5; o++) { let n = 1 - Math.abs(noise(x * f + o * 17, z * f + o * 9, 60 + o)) * 1.35; n = Math.max(0, n); n *= n * w; w = Math.min(1, n * 1.7); v += n * a; a *= 0.42; f *= 2.05; } return v; };
  const peak = (x, d) => { let v = 0; for (const [px, pd, w, t] of tops) v = Math.max(v, t * Math.exp(-Math.hypot(x - px, d - pd) / w)); return v; };
  for (let j = 0; j <= N; j++) for (let i = 0; i < A; i++) { const a = (i / A) * 6.28319, r = 540 + 900 * Math.pow(j / N, 1.15), x = cx + Math.sin(a) * r, d = cd + Math.cos(a) * r, k = j / N, env = THREE.MathUtils.smoothstep(k, 0, 0.3), rough = ridge(x, d); P.push(x, -34 + env * (peak(x, d) * (0.72 + 0.5 * rough) + 95 * rough), -d); if (j < N) { const q = j * A + i, m = j * A + ((i + 1) % A); idx.push(q, m, q + A, m, m + A, q + A); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, stoneMat(kind)); m.frustumCulled = false; return m;
}

/** Cut stone laid in courses, with moss or lichen. The shape's uv is in metres. */
export function blockMat(kind) {
  const m = new THREE.MeshLambertMaterial(), C = kind === 'villa' ? ['.42, .31, .19', '.72, .56, .36', '.36, .3, .13', '.42', '.85'] : kind === 'castle' ? ['.17, .165, .16', '.36, .34, .3', '.24, .25, .13', '.8', '1.7'] : ['.24, .22, .16', '.5, .45, .33', '.07, .15, .035', '1.1', '2.1'];
  m.customProgramCacheKey = () => 'block-' + kind;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vNw; varying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNw = normal; vB = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; varying vec3 vNw; varying vec2 vB;
      float h1(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `
      vec2 b = vB / vec2(${C[4]}, ${C[3]}) + 200.; b.x += mod(floor(b.y), 2.) * .5; vec2 id = floor(b), f = abs(fract(b) - .5), w = fwidth(b); float near = 1. - smoothstep(.25, .8, max(w.x, w.y));
      float joint = max(smoothstep(.5 - .035 - w.x, .5, f.x), smoothstep(.5 - .07 - w.y, .5, f.y)) * near, up = normalize(vNw).y;
      vec2 q = vP.xz + vP.y * vec2(.7, .9) + 500.; float big = n2(q * .13), mid = n2(q * .7), run = n2(vec2(q.x * .9, vP.y * .07 + 90.));
      vec3 c = mix(vec3(${C[0]}), vec3(${C[1]}), h1(id) * .55 * near + mid * .45 + .12); c *= 1. - joint * .55; c *= mix(1., .6, smoothstep(.55, .85, run) * (1. - up));
      c = mix(c, vec3(${C[2]}) * (.6 + .8 * mid), smoothstep(.42, .72, big * .6 + mid * .4 + max(up, 0.) * .34)); diffuseColor.rgb = c;`);
  };
  return m;
}
/** Give a flat-sided or round shape uv in metres, so its blocks all come out one size. around: the radius, for round shapes. */
export function metres(g0, around) {
  const g = g0.index ? g0.toNonIndexed() : g0; if (!around) g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i)); if (ny > 0.7) u.setXY(i, p.getX(i), p.getZ(i)); else if (around) u.setXY(i, u.getX(i) * around * 6.283, p.getY(i)); else u.setXY(i, nz > nx ? p.getX(i) : p.getZ(i), p.getY(i)); }
  return g;
}
export const slab = (w, h, d, x, y, z, ry = 0) => metres(new THREE.BoxGeometry(w, h, d)).rotateY(ry).translate(x, y + h / 2, z);
export const bright = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false, side: THREE.DoubleSide });

