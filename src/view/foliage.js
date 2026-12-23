// Trees, shrubs and waterside plants: dark solid cores wrapped in painted sprays of leaves.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../sim/dmath.js';
import { CELL } from './look.js';
import { themeOf } from './themes.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Collects solid pieces and leaf cards into one geometry. aL: 0 bark, 1 solid core, 2 leaf card. */
function builder() {
  const solids = [], P = [], N = [], C = [], U = [], L = [], M = [];
  const lo = new THREE.Color(), hi = new THREE.Color(), t = new THREE.Color();
  /** Shuffle whole cards, so drawing only the first part of them thins a tree evenly. */
  const shuffle = () => { const R = rng(99), n = P.length / 18; for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); for (const [A, k] of [[P, 18], [N, 18], [C, 18], [U, 12], [L, 6], [M, 24]]) for (let q = 0; q < k; q++) { const v = A[i * k + q]; A[i * k + q] = A[j * k + q]; A[j * k + q] = v; } } };
  return {
    solid(geo, a, b, y0, y1, kind, centre) {
      const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), v = V(), m = V();
      lo.set(a); hi.set(b);
      for (let i = 0; i < p.count; i++) {
        t.copy(lo).lerp(hi, THREE.MathUtils.clamp((p.getY(i) - y0) / (y1 - y0), 0, 1)); c.set([t.r, t.g, t.b], i * 3);
        if (centre) { v.set(p.getX(i), p.getY(i), p.getZ(i)).sub(centre).normalize(); m.set(n.getX(i), n.getY(i), n.getZ(i)).lerp(v, 0.8).normalize(); n.setXYZ(i, m.x, m.y, m.z); }
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
      g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(p.count).fill(kind), 1)); g.setAttribute('aMid', new THREE.BufferAttribute(new Float32Array(p.count * 4), 4)); solids.push(g);
    },
    /** A flat card: centre c, half-axes u and w, shaded as if part of a ball around `mid`. */
    card(c, u, w, cell, mid, col, dark = 0.72) {
      const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]], p = V(), n = V();
      for (const [a, b] of q) {
        p.copy(c).addScaledVector(u, a).addScaledVector(w, b); n.copy(p).sub(mid).normalize();
        P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); L.push(2); M.push(c.x, c.y, c.z, 0);
        U.push(a < 0 ? cell[0] + 0.004 : cell[2] - 0.004, b < 0 ? cell[3] - 0.004 : cell[1] + 0.004);
        const k = b < 0 ? dark : 1; C.push(col.r * k, col.g * k, col.b * k);
      }
    },
    done() {
      const g = new THREE.BufferGeometry(); const f = (a, n) => new THREE.Float32BufferAttribute(a, n);
      shuffle(); const cards = P.length / 3; for (let i = 0; i < cards; i++) M[i * 4 + 3] = Math.floor(i / 6) / (cards / 6);
      if (P.length) { g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('color', f(C, 3)); g.setAttribute('uv', f(U, 2)); g.setAttribute('aL', f(L, 1)); g.setAttribute('aMid', f(M, 4)); solids.push(g); }
      const out = mergeGeometries(solids); out.userData.solid = out.attributes.position.count - cards; return out;
    },
  };
}
function lump(r, sy, seed, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail), R = rng(seed), p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!seen.has(k)) seen.set(k, 0.86 + R() * 0.24);
    const s = seen.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * sy, p.getZ(i) * s);
  }
  return g;
}

function treeGeo(kind, k, rich, paint) {
  const bark = paint.bark, [coreLo, coreHi, leafLo, leafHi] = paint[kind];
  const b = builder(), R = rng(kind.length * 31 + 5), col = new THREE.Color(), c2 = new THREE.Color();
  const limb = (r0, r1, h, x = 0, z = 0, tx = 0, tz = 0, y = 0) => {
    const g = new THREE.CylinderGeometry(r1, r0, h, rich ? 8 : 4, 1, true); g.translate(0, h / 2, 0); g.rotateX(tx); g.rotateZ(tz); g.translate(x, y, z);
    b.solid(g, bark[0], bark[1], 0, k.canY, 0);
  };
  const lo = k.canY - k.canH, hi = k.canY + k.canH;
  if (kind === 'cactus') {
    // A ribbed column with two raised arms.
    const pipe = (pts, r0) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), rich ? 10 : 5, r0, rich ? 9 : 5); b.solid(g, coreLo, coreHi, 0, hi, 0); const e = pts[pts.length - 1]; b.solid(new THREE.SphereGeometry(r0 * 1.01, rich ? 9 : 5, 6).translate(...e), coreLo, coreHi, 0, hi, 0); };
    pipe([[0, -0.2, 0], [0.02, hi * 0.5, 0], [0, hi - 0.35, 0]], 0.33); pipe([[0, hi * 0.36, 0], [0.62, hi * 0.37, 0.05], [0.86, hi * 0.47, 0.08], [0.88, hi * 0.72, 0.08]], 0.21); pipe([[0, hi * 0.48, 0], [-0.55, hi * 0.49, -0.05], [-0.76, hi * 0.58, -0.08], [-0.78, hi * 0.82, -0.08]], 0.19); return b.done();
  }
  if (kind === 'pine') {
    limb(k.trunkR * 1.15, k.trunkR * 0.3, hi * 0.9);
    // Boughs hang like shingles over a slim dark middle, ragged from every side.
    const H = hi - lo, tiers = rich ? 11 : 6, per = rich ? 10 : 7;
    for (let i = 0; i < 3; i++) { const y = lo + 0.5 + i * H * 0.27, r = k.canR * (0.6 - i * 0.17), h = H * 0.44; b.solid(new THREE.ConeGeometry(r, h, rich ? 9 : 5, 1, true).rotateY(i).translate(0, y + h / 2, 0), coreLo, coreHi, lo, hi, 1, V(0, y, 0)); }
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1), top = lo + H * (0.2 + t * 0.76), R0 = k.canR * (1.08 - t * 0.9), n = Math.max(4, Math.round(per * (1 - t * 0.5)));
      for (let j = 0; j < n; j++) {
        const a = (j / n) * 6.283 + i * 0.9 + R() * 0.4, dip = 0.72 + R() * 0.3 + t * 0.12, l = ((R0 * (0.9 + R() * 0.28)) / Math.cos(dip)) * 0.5, in0 = 0.08 * k.canR;
        const u = V(Math.cos(a) * Math.cos(dip) * l, -Math.sin(dip) * l, Math.sin(a) * Math.cos(dip) * l), w = V(-Math.sin(a), (R() - 0.5) * 0.4, Math.cos(a)).multiplyScalar(Math.max(0.5, R0 * (rich ? 0.62 : 0.8)));
        const v = 0.78 + t * 0.3 + R() * 0.24; col.set(leafLo).lerp(c2.set(leafHi), R() * 0.45).multiplyScalar(v);
        b.card(V(Math.cos(a) * in0 + u.x, top + u.y, Math.sin(a) * in0 + u.z), u, w, CELL.pine, V(0, top - R0 * 1.3, 0), col, 1);
      }
    }
    for (const a of [0.3, 1.35, 2.4]) b.card(V(0, hi - 0.42, 0), V(0, 0.62, 0), V(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4), CELL.pine, V(0, hi - 2, 0), col.set(leafHi).multiplyScalar(0.92), 1);
    return b.done();
  }
  if (kind === 'giant') {
    // A trunk like a tower, flared and fluted at the foot, with a ragged crown far overhead.
    const T = hi * 0.97, seg = rich ? 14 : 7, rows = rich ? 7 : 3, g = new THREE.CylinderGeometry(k.trunkR * 0.3, k.trunkR, T, seg, rows, true).translate(0, T / 2, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), f = Math.exp(-y / 2.6), m = 1 + f * (0.75 + 0.3 * Math.cos(a * 5)) + 0.05 * Math.cos(a * 7 + y); p.setXYZ(i, p.getX(i) * m, y - (y < 0.1 ? 0.6 : 0), p.getZ(i) * m); }
    b.solid(g, bark[0], bark[1], 0, T * 0.5, 0);
    limb(0.3, 0.12, 5, 0, 0, 0.5, 1.0, lo - 4); limb(0.3, 0.12, 5, 0, 0, -0.6, -1.0, lo - 2);
  }
  if (kind === 'palm') {
    // A ringed, gently curving trunk and a crown of long fronds that rise, then droop.
    const n = rich ? 6 : 3, at = (t) => V(0.5 * Math.sin(t * 1.9) * (1 - t) * 2.2, t * k.canY, 0);
    for (let i = 0; i < n; i++) { const a = at(i / n), e = at((i + 1) / n), r = k.trunkR * (1.35 - (i / n) * 0.65), h = a.distanceTo(e), g = new THREE.CylinderGeometry(r * 0.94, r * (rich ? 0.8 : 0.96), h * 1.04, rich ? 7 : 4, 1, true).translate(0, h / 2, 0); g.rotateZ(-Math.atan2(e.x - a.x, e.y - a.y)); g.translate(a.x, a.y, 0); b.solid(g, bark[0], bark[1], a.y - 0.3, a.y + h, 0); }
    const top = k.canY; b.solid(new THREE.SphereGeometry(0.34, 7, 5).translate(0, top, 0), coreLo, coreHi, top - 0.4, top + 0.4, 0);
    if (rich) for (let i = 0; i < 4; i++) b.solid(new THREE.SphereGeometry(0.18, 5, 3).translate(Math.cos(i * 1.3) * 0.3, top - 0.3, Math.sin(i * 1.3) * 0.3), '#4a3a1c', '#8a7430', top - 0.5, top, 0);
    const m = V(0, top - 2.2, 0), c = CELL.pine, half = (c[0] + c[2]) / 2, count = rich ? 15 : 9;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + R() * 0.3, rise = 0.95 - (i / count) * 1.25 + R() * 0.12, l = k.canR * (0.86 + R() * 0.26), dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a)), wide = k.canR * (rich ? 0.24 : 0.3);
      const p0 = V(0, top, 0), p1 = p0.clone().addScaledVector(dir, Math.cos(rise) * l * 0.5).add(V(0, Math.sin(rise) * l * 0.5, 0)), p2 = p1.clone().addScaledVector(dir, Math.cos(rise - 1) * l * 0.55).add(V(0, Math.sin(rise - 1) * l * 0.55, 0));
      col.set(leafLo).lerp(c2.set(leafHi), 0.2 + R() * 0.3 + Math.max(0, rise) * 0.35).multiplyScalar(0.85 + R() * 0.3);
      for (const [p, q, u0, u1] of [[p0, p1, c[0], half], [p1, p2, half, c[2]]]) for (const s of rich ? [-1, 1] : [0]) {
        // Each half of the frond hangs from its middle rib like a tent.
        const cc = p.clone().add(q).multiplyScalar(0.5), u = q.clone().sub(p).multiplyScalar(0.5);
        if (!s) b.card(cc, u, side.clone().multiplyScalar(wide), [u0, c[1], u1, c[3]], m, col, 1);
        else { const w = side.clone().multiplyScalar(s * wide * 0.48).add(V(0, -wide * 0.24, 0)), mv = (c[1] + c[3]) / 2; b.card(cc.add(w), u, w, [u0, s > 0 ? c[1] : c[3], u1, mv], m, col, 1); }
      }
    }
    return b.done();
  }
  const mid = V(0, k.canY - k.canH * 0.35, 0), blobs = [];
  if (kind === 'round' || kind === 'juniper') {
    limb(k.trunkR * 1.25, k.trunkR * 0.6, k.canY - 1); limb(k.trunkR * 0.5, k.trunkR * 0.25, 2.6, 0, 0, 0.3, 0.6, k.canY - k.canH - 0.6); limb(k.trunkR * 0.5, k.trunkR * 0.25, 2.6, 0, 0, -0.4, -0.55, k.canY - k.canH - 0.9);
    for (const [x, y, z, s] of [[0, 0.05, 0, 0.78], [0.46, -0.2, 0.2, 0.52], [-0.42, -0.1, -0.32, 0.55], [0.05, 0.42, -0.1, 0.55], [-0.2, -0.25, 0.46, 0.5]]) blobs.push([x * k.canR, k.canY + y * k.canH, z * k.canR, k.canR * s, k.canH / k.canR]);
  } else if (kind === 'cypress') limb(k.trunkR * 1.2, k.trunkR * 0.7, 2.4);
  else if (kind === 'oak') {
    limb(k.trunkR * 1.7, k.trunkR * 1.05, 1.6); limb(k.trunkR * 1.1, k.trunkR * 0.8, 4.4, 0, 0, 0, 0, 1.4);
    for (let i = 0; i < 7; i++) { const a = i * 0.9; limb(0.55, 0.2, 7.4, 0, 0, Math.sin(a) * 0.95, Math.cos(a) * 0.95, 4.3 + (i % 3) * 0.45); }
    for (let i = 0; i < 16; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.4) / 16), y = (1 - q * q) * 0.5 - 0.1 + (R() - 0.5) * 0.3; blobs.push([Math.cos(a) * q * k.canR * 0.7, k.canY + y * k.canH, Math.sin(a) * q * k.canR * 0.7, k.canR * (0.29 + R() * 0.08), 0.7]); }
  }
  if (kind === 'giant' || kind === 'elder') {
    // Clumps of foliage round the top of the trunk, broad below and narrow above.
    blobs.length = 0; const n = kind === 'elder' ? 26 : rich ? 9 : 5; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 2.4 + 1, q = (1 - t * 0.75) * (0.42 + R() * 0.24); blobs.push([Math.cos(a) * q * k.canR, lo + (hi - lo) * (0.12 + t * 0.78), Math.sin(a) * q * k.canR, k.canR * (kind === 'elder' ? 0.34 : 0.5) * (1.08 - t * 0.4), 0.7]); }
  }
  if (kind === 'cypress') { blobs.length = 0; const n = rich ? 6 : 5; for (let i = 0; i < n; i++) { const t = i / (n - 1); blobs.push([Math.sin(i * 2.4) * 0.08, lo + (hi - lo) * (0.13 + t * 0.74), Math.cos(i * 2.4) * 0.08, k.canR * (0.72 + 0.28 * Math.sin(t * 2.6 + 0.5)) * (1 - t * 0.42) * (rich ? 1 : 1.25), 1.55]); } }
  const oak = kind === 'oak' || kind === 'elder';
  blobs.forEach((q, i) => b.solid(lump(q[3] * (rich ? 0.84 : 0.95), q[4], 40 + i, rich && kind !== 'giant' ? 1 : 0).translate(q[0], q[1], q[2]), coreLo, coreHi, lo, hi, 1, mid));
  const per = oak ? 34 : kind === 'giant' || kind === 'cypress' ? (rich ? 14 : 8) : rich ? 24 : 10, size = oak ? 0.66 : rich ? 0.64 : 0.9;
  for (const q of blobs) for (let i = 0; i < per; i++) {
    const y = 1 - ((i + 0.5) / per) * 1.75, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4 + q[0], d = V(Math.cos(a) * r, y, Math.sin(a) * r);
    const c = V(q[0] + d.x * q[3] * 0.94, q[1] + d.y * q[3] * q[4] * 0.94, q[2] + d.z * q[3] * 0.94), s = q[3] * size * (0.8 + R() * 0.45);
    // Cards lean outwards, with enough scatter that no two line up.
    const up = V(R() - 0.5, 1, R() - 0.5).normalize(), u = V().crossVectors(up, d.clone().add(V(R() - 0.5, R() * 0.5, R() - 0.5))).normalize(), w = V().crossVectors(d.clone().add(V(R() - 0.5, 0.6, R() - 0.5)), u).normalize();
    const h = THREE.MathUtils.clamp((c.y - lo) / (hi - lo), 0, 1);
    col.set(leafLo).lerp(c2.set(leafHi), h * (oak ? 0.75 : 0.8) + R() * (oak ? 0.2 : 0.15));
    b.card(c, u.multiplyScalar(s), w.multiplyScalar(s * 0.92), CELL.leaf, mid, col.multiplyScalar(0.85 + R() * 0.35), 0.78);
  }
  return b.done();
}

/** Shared leafy material: soft wrapped light, sun through leaves, wind, and a dissolve near the lens. */
function leafy(atlas, uniforms, { stiff = 1, plant = false } = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = uniforms.time; s.uniforms.uWind = uniforms.wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform vec2 uWind; attribute float aL; attribute vec4 aMid; varying float vL; varying float vNear;')
      .replace('#include <project_vertex>', `
        // Far away, fewer and larger sprays: each one shrinks to nothing on its own, so trees never pop,
        // and leaves smaller than a pixel don't sparkle.
        float far = distance((instanceMatrix * vec4(0., 0., 0., 1.)).xyz, cameraPosition) * 2.1445 / projectionMatrix[1][1];
        float keep = mix(1., ${plant ? '.6' : '.42'}, smoothstep(45., 190., far));
        transformed = mix(transformed, aMid.xyz + (transformed - aMid.xyz) * (1. - smoothstep(keep - .1, keep, aMid.w) * step(keep, .999)) * mix(1., 1.38, (1. - keep) / .58), step(1.5, aL));
        float calm = 1. - smoothstep(35., 120., far);
        vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.); vL = aL;
        float w = length(uWind), gust = .5 + .5 * sin(uT * 1.7 + dot(vec2(wp.x, -wp.z), normalize(uWind + .001)) * -.12);
        float bend = ${plant ? 'transformed.y * .05' : 'max(0., transformed.y - 2.) * .0055'} * ${stiff.toFixed(2)};
        wp.xz += uWind * bend * (.4 + .7 * gust + .25 * sin(uT * (1.3 + w * .1) + wp.x * .3 + wp.z * .27));
        wp.xyz += vec3(sin(uT * 3.3 + wp.x * 2.1 + wp.y), cos(uT * 2.7 + wp.z * 1.9 + wp.y), sin(uT * 3.7 + wp.z * 2.3)) * (.012 + .011 * w * (.4 + gust)) * step(1.5, aL) * calm * ${plant ? '.3' : '1.'};
        vec4 mvPosition = viewMatrix * wp; vNear = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL; varying float vNear;')
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
        if (vL > 1.5) { vec4 lf = texture2D(map, vMapUv); float lod = clamp(vNear * .011, 0., 1.); diffuseColor.a = lf.a * (1. + lod * ${plant ? '.1' : '.7'}); diffuseColor.rgb *= mix(lf.r * 1.7 + .08, 1., lod * .6); }
        #endif
        ${plant ? '' : `if (vNear < 9.) { float dz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (dz > smoothstep(3.5, 9., vNear)) discard; }`}`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dotNL = vL < .5 ? saturate(dot(geometryNormal, directLight.direction)) : saturate(dot(geometryNormal, directLight.direction) * .66 + .3);'))
      .replace('#include <opaque_fragment>', `
        { float back = pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 3.); outgoingLight += diffuseColor.rgb * directionalLights[0].color * vec3(.5, .46, .16) * back * step(1.5, vL) * .32; }
        #include <opaque_fragment>`);
  };
  return mat;
}

export function buildTrees(course, terrain, uniforms, atlas) {
  const group = new THREE.Group(), kinds = course.def.treeKinds, look = themeOf(course.def);
  const all = course.trees.map((t) => ({ kind: t.kind, x: t.x, z: t.z, s: t.s, near: true }));
  // Backdrop woods beyond the boundary: scenery only, no ball can reach them.
  const [bx0, bx1, bd0, bd1] = course.def.bounds, R = rng(77);
  for (let i = 0; i < look.backdrop.count; i++) {
    const side = R(), u = R(), far = 24 + R() * R() * 125;
    let x, d;
    if (side < 0.36) { x = bx0 - far; d = bd0 + u * (bd1 - bd0 + 90); } else if (side < 0.7) { x = bx1 + far; d = bd0 + u * (bd1 - bd0 + 90); } else { x = bx0 - 60 + u * (bx1 - bx0 + 120); d = bd1 + 12 + far; }
    all.push({ kind: (course.def.scatter || ['pine', 'round'])[R() < look.backdrop.pine ? 0 : 1], x, z: -d, s: 1.1 + R() * 0.8, near: false });
  }
  const mat = leafy(atlas, uniforms), o = new THREE.Object3D(), c = new THREE.Color(), sets = [];
  for (const kind of Object.keys(kinds)) for (const near of [true, false]) {
    const list = all.filter((t) => t.kind === kind && t.near === near);
    if (!list.length) continue;
    const geo = treeGeo(kind, kinds[kind], near, look.trees), n = list.length, k = kinds[kind], M = new Float32Array(n * 16), C = new Float32Array(n * 3), ball = [];
    list.forEach((t, i) => {
      const h = Math.abs(Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5) % 1, h2 = (h * 91.7) % 1;
      o.position.set(t.x, terrain.meshHeight(t.x, t.z) - 0.15, t.z); o.rotation.set(0, h * 6.283, 0);
      o.scale.set(t.s, t.s * (kind === 'oak' ? 1 : 0.94 + h2 * 0.16), t.s); o.updateMatrix(); o.matrix.toArray(M, i * 16);
      const v = 0.82 + h2 * 0.34, warm = kind === 'round' && h > 1 - look.turning[0] ? look.turning[1] : 0; // the odd tree already turning
      c.setRGB(v * (1.02 + warm), v * (1 - warm * 0.1), v * (0.9 - warm * 0.6)); if (look.hues && kind === 'round') { const q = look.hues[Math.floor(((h * 37.3) % 1) * look.hues.length)]; c.r *= q[0]; c.g *= q[1]; c.b *= q[2]; } c.toArray(C, i * 3);
      const top = (k.canY + k.canH) * t.s; ball.push(new THREE.Sphere(new THREE.Vector3(t.x, o.position.y + top / 2, t.z), Math.hypot(top / 2, k.canR * t.s) * 1.12));
    });
    // The same tree twice: whole, and with only the leaves that are still drawn a long way off.
    const mesh = (g) => { const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.castShadow = true; m.frustumCulled = false; group.add(m); return m; };
    const thin = new THREE.BufferGeometry(); for (const a in geo.attributes) thin.setAttribute(a, geo.attributes[a]); thin.userData = geo.userData;
    sets.push({ full: mesh(geo), lite: mesh(thin), M, C, ball, n, use: n, near, oak: kind === 'oak' });
  }
  const put = (m, S, i) => { const n = m.count++; m.instanceMatrix.array.set(S.M.subarray(i * 16, i * 16 + 16), n * 16); m.instanceColor.array.set(S.C.subarray(i * 3, i * 3 + 3), n * 3); };
  const sent = (m) => { m.visible = m.count > 0; if (!m.count) return; for (const [a, k] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * k); a.needsUpdate = true; } };
  const see = new THREE.Frustum(), pv = new THREE.Matrix4(), last = new Float32Array(16); let whole = false;
  return {
    group, dispose() { mat.dispose(); for (const S of sets) for (const m of [S.full, S.lite]) { m.geometry.dispose(); m.dispose(); } },
    /** Pick out the trees this view can see, and draw far ones with fewer leaves. No camera: every tree, for shadows and reflections. */
    cull(camera) {
      if (camera) { pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); let same = !whole; for (let i = 0; i < 16; i++) { if (Math.abs(last[i] - pv.elements[i]) > 1e-5) same = false; last[i] = pv.elements[i]; } if (same) return; see.setFromProjectionMatrix(pv); } else last.fill(0);
      whole = !camera; const zoom = camera ? 2.1445 / camera.projectionMatrix.elements[5] : 1;
      for (const S of sets) {
        S.full.count = S.lite.count = 0;
        for (let i = 0; i < S.use; i++) { if (camera && !see.intersectsSphere(S.ball[i])) continue; const p = S.ball[i].center; put(camera && Math.hypot(p.x - camera.position.x, p.y - S.ball[i].radius - camera.position.y, p.z - camera.position.z) * zoom > 156 ? S.lite : S.full, S, i); }
        sent(S.full); sent(S.lite);
      }
    },
    setLevel(k) {
      for (const S of sets) { const g = S.full.geometry, s = g.userData.solid, cards = (g.attributes.position.count - s) / 6, f = S.oak ? Math.max(0.85, k) : S.near ? k : k * 0.8; g.setDrawRange(0, s + Math.round(cards * f) * 6); S.lite.geometry.setDrawRange(0, s + Math.round(cards * Math.min(f, 0.53)) * 6); if (!S.near) S.use = Math.round(S.n * Math.min(1, 0.45 + k * 0.6)); }
      last.fill(0); whole = true;
    },
  };
}

/** Reeds round the pond, seed-head grass in the wild corners, shrubs under the trees. */
export function buildPlants(course, terrain, uniforms, atlas) {
  const group = new THREE.Group(), R = rng(404), def = course.def, look = themeOf(def).plants, [bx0, bx1, bd0, bd1] = def.bounds, reeds = [], tall = [], shrubs = [];
  const play = (x, d) => Math.min(course.sd.fair(x, d), course.sd.green(x, d) - 8, course.sd.tee(x, d) - 3, course.sd.sand(x, d) - 2);
  if (look.reeds) for (const w of def.water) for (let i = 0; i < 1500 && reeds.length < 210 * look.reeds; i++) {
    const a = R() * 6.283, r = 0.8 + R() * 0.4, x = w.x + Math.cos(a) * w.rx * r, d = w.d + Math.sin(a) * w.rd * r, h = course.height(x, -d);
    // Kept to clumps, and thin on the side the hole is played from.
    if (h < def.waterLevel - 0.28 || h > def.waterLevel + 0.3 || Math.sin(a * 5 + 1) + Math.sin(a * 11) * 0.6 < (Math.cos(a) < -0.2 ? 0.75 : -0.1)) continue;
    reeds.push([x, d, 0.75 + R() * 0.55, h]);
  }
  for (let i = 0; i < 5200 * look.tall && tall.length < 420 * look.tall; i++) {
    const x = bx0 + R() * (bx1 - bx0), d = bd0 + R() * (bd1 - bd0), f = play(x, d); if (f < 17 || Math.sin(x * 0.11) + Math.cos(d * 0.09 + x * 0.05) < 0.7) continue;
    tall.push([x, d, 0.55 + R() * 0.4, course.height(x, -d)]);
  }
  for (const t of course.trees) if (R() < 0.6 * look.shrubs && play(t.x, -t.z) > 18 && t.kind !== 'oak') { const a = R() * 6.283, q = 1.2 + R() * 2; const x = t.x + Math.cos(a) * q, d = -t.z + Math.sin(a) * q; shrubs.push([x, d, 0.7 + R() * 0.7, course.height(x, -d)]); }
  const mat = leafy(atlas, uniforms, { plant: true }), o = new THREE.Object3D(), c = new THREE.Color();
  const bed = (list, geo, tint, shadow) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = m.userData.all = list.length;
    list.forEach(([x, d, s], i) => { o.position.set(x, terrain.meshHeight(x, -d) - 0.06, -d); o.rotation.y = R() * 6.28; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = 0.8 + R() * 0.4; m.setColorAt(i, c.set(tint).multiplyScalar(v)); });
    m.frustumCulled = false; m.castShadow = shadow; group.add(m); return m;
  };
  const crossed = (cell, w, h, n, col) => { const b = builder(), k = new THREE.Color(col); for (let i = 0; i < n; i++) { const a = (i / n) * 3.1416 + 0.2; b.card(V(Math.sin(a) * 0.1, h / 2, 0), V(Math.cos(a) * w, 0, Math.sin(a) * w), V(0, h / 2, 0), cell, V(0, -1.5, 0), k, 0.55); } return b.done(); };
  bed(reeds, crossed(CELL.reed, 0.62, 1.75, 3, '#7d8f3f'), '#ffffff', true);
  bed(tall, crossed(CELL.meadow, 0.6, 0.85, 3, look.tallTint), '#ffffff', false);
  const sb = builder(), rr = rng(8), k1 = new THREE.Color(); sb.solid(lump(0.62, 0.75, 3).translate(0, 0.4, 0), look.shrub[0], look.shrub[1], 0, 1, 1, V(0, 0.1, 0));
  for (let i = 0; i < 16; i++) { const y = 1 - (i / 16) * 1.05, r = Math.sqrt(1 - y * y), a = i * 2.4, d = V(Math.cos(a) * r, y, Math.sin(a) * r), u = V(-Math.sin(a), rr() - 0.5, Math.cos(a)).normalize(), w = V().crossVectors(d, u).normalize(); sb.card(d.clone().multiply(V(0.62, 0.5, 0.62)).add(V(0, 0.42, 0)), u.multiplyScalar(0.42), w.multiplyScalar(0.4), CELL.leaf, V(0, -0.2, 0), k1.set(look.shrub[2]).multiplyScalar(0.8 + rr() * 0.5), 0.75); }
  bed(shrubs, sb.done(), '#ffffff', false);
  return { group, dispose() { mat.dispose(); group.children.forEach((m) => { m.geometry.dispose(); m.dispose(); }); }, setLevel(k) { group.children.forEach((m, i) => { m.count = Math.round(m.userData.all * (i === 0 ? Math.max(0.5, k) : k)); }); } };
}
