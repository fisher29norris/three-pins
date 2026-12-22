// The bag. Every head is modelled in code: a real face, sole, back and hosel, with polished and
// brushed metal that reflects the sky. Heads are drawn a little over life size so they read on a phone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOOD } from './look.js';

const HEAD = 1.32;
const INK = '#17352b', CREAM = '#f6eedb', CORAL = '#f0583a', GOLD = '#f2b632', TEAL = '#2f7f86';
/** id, stamp, kind, loft in degrees, shaft length, accent colour. */
const SPEC = {
  driver: { t: '10.5', kind: 'wood', loft: 11, L: 1.1, w: 0.061, d: 0.111, h: 0.03, accent: CORAL, crown: 'carbon' },
  wood: { t: '3', kind: 'wood', loft: 15, L: 1.05, w: 0.051, d: 0.081, h: 0.021, accent: TEAL, crown: 'teal' },
  hybrid: { t: '4H', kind: 'wood', loft: 21, L: 1.0, w: 0.049, d: 0.056, h: 0.02, accent: GOLD, crown: 'smoke' },
  i5: { t: '5', loft: 24 }, i6: { t: '6', loft: 27 }, i7: { t: '7', loft: 31 }, i8: { t: '8', loft: 35 }, i9: { t: '9', loft: 40 },
  pw: { t: 'P', loft: 45 }, gw: { t: '50', loft: 50 }, sw: { t: '56', loft: 55 }, lw: { t: '60', loft: 59 }, chip: { t: 'C', loft: 36 },
  putter: { t: '', kind: 'putter', loft: 3, L: 0.9, accent: CORAL },
};
['i5', 'i6', 'i7', 'i8', 'i9', 'pw'].forEach((id, i) => Object.assign(SPEC[id], { kind: 'iron', L: 0.97 - i * 0.013, len: 0.077 - i * 0.0006, toe: 0.05 + i * 0.0021, accent: CORAL, w: 1 }));
['gw', 'sw', 'lw'].forEach((id, i) => Object.assign(SPEC[id], { kind: 'wedge', L: 0.89 - i * 0.012, len: 0.078 + i * 0.0008, toe: 0.061 + i * 0.0025, accent: [TEAL, GOLD, CORAL][i] }));
Object.assign(SPEC.chip, { kind: 'wedge', L: 0.84, len: 0.075, toe: 0.044, accent: CREAM, black: true });

/** A small painted sky for metal to reflect: bright above, a horizon line, turf below, two soft windows of light. */
function studio(renderer) {
  const s = new THREE.Scene(), sun = MOOD.sun;
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uS: { value: sun } }, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 uS; void main(){ vec3 d = normalize(v); float h = d.y;
      vec3 c = h > 0. ? mix(vec3(1.25, 1.12, .92), vec3(.22, .46, .8), smoothstep(0., .55, h)) : mix(vec3(.46, .48, .42), vec3(.2, .22, .19), smoothstep(0., -.6, h));
      c *= 1. - .75 * smoothstep(.1, .0, abs(h - .02)) * step(0., h); // the treeline
      c += vec3(9., 6.6, 4.) * smoothstep(.93, .985, dot(d, uS)); c += vec3(1.7, 1.75, 1.8) * smoothstep(.72, .95, dot(d, normalize(vec3(.5, .75, .6))));
      gl_FragColor = vec4(c, 1.); }` })));
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.012).texture; p.dispose(); s.children[0].geometry.dispose(); s.children[0].material.dispose(); return t;
}

const paint = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const type = (x, text, px, X, Y, fill, weight = 800, align = 'center') => { x.font = `${weight} ${px}px Bric, system-ui, sans-serif`; x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = fill; x.fillText(text, X, Y); };
/** Uv straight down one axis, so paint lands where it was drawn. */
function planar(g, ax, ay, x0, x1, y0, y1) { const p = g.attributes.position, u = new Float32Array(p.count * 2), at = (i, a) => (a === 'x' ? p.getX(i) : a === 'y' ? p.getY(i) : p.getZ(i)); for (let i = 0; i < p.count; i++) { u[i * 2] = (at(i, ax) - x0) / (x1 - x0); u[i * 2 + 1] = (at(i, ay) - y0) / (y1 - y0); } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; }
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

export function buildClubs(renderer) {
  // The reflections are painted after the title is up, so they never hold up loading.
  let env = null; const metals = [];
  const std = (o) => { const m = new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1, fog: false, ...o }); metals.push(m); return m; };
  const brush = paint(128, 128, (x) => { x.fillStyle = '#b4b4b4'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { const v = 130 + Math.random() * 100; x.fillStyle = `rgba(${v},${v},${v},.35)`; x.fillRect(Math.random() * 128, Math.random() * 128, 20 + Math.random() * 60, 1); } }, false); brush.wrapS = brush.wrapT = THREE.RepeatWrapping;
  const M = {
    chrome: std({ color: 0xe9edf0, metalness: 1, roughness: 0.13 }), satin: std({ color: 0xc3c9cd, metalness: 1, roughness: 0.62, roughnessMap: brush }), dark: std({ color: 0x2c3336, metalness: 0.9, roughness: 0.42 }),
    copper: std({ color: 0xd08a52, metalness: 1, roughness: 0.3 }), copperDull: std({ color: 0xb9774a, metalness: 1, roughness: 0.66, roughnessMap: brush }), black: std({ color: 0x14181a, metalness: 0.55, roughness: 0.4 }), blackDull: std({ color: 0x1c2123, metalness: 0.5, roughness: 0.7 }), ferrule: std({ color: 0x0c0f10, metalness: 0, roughness: 0.25 }),
  };
  const accents = {}, accent = (c) => (accents[c] ||= std({ color: c, metalness: 0.1, roughness: 0.32 }));
  const root = new THREE.Group(), swing = new THREE.Group(); root.add(swing);

  /* ------------------------------------------------------ shafts and grip */
  const steelTex = paint(8, 512, (x) => { x.fillStyle = '#d3d9dd'; x.fillRect(0, 0, 8, 512); for (let y = 150; y < 470; y += 24) { x.fillStyle = '#8b949a'; x.fillRect(0, y, 8, 2); x.fillStyle = '#ffffff'; x.fillRect(0, y + 2, 8, 2); } });
  const steel = std({ map: steelTex, metalness: 1, roughness: 0.2 }), graphites = {};
  const graphite = (c) => (graphites[c] ||= std({ metalness: 0.25, roughness: 0.24, map: paint(64, 1024, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, '#15191b'); g.addColorStop(0.62, '#1b2123'); g.addColorStop(0.8, c); g.addColorStop(1, c); x.fillStyle = g; x.fillRect(0, 0, 64, 1024);
    x.fillStyle = CREAM; for (const y of [300, 312, 640]) x.fillRect(0, y, 64, 4); x.fillStyle = c; x.fillRect(0, 322, 64, 16);
    x.save(); x.translate(32, 470); x.rotate(-Math.PI / 2); type(x, 'THREE PINS', 34, 0, 0, CREAM); x.restore();
  }) }));
  const shaftG = lathe([[0.0068, 0], [0.0073, 0.25], [0.0085, 0.7], [0.0095, 1]], 14); // unit length, tip at the bottom
  const shaft = new THREE.Mesh(shaftG, steel), shaftUv = shaftG.attributes.uv; for (let i = 0; i < shaftUv.count; i++) shaftUv.setY(i, shaftG.attributes.position.getY(i));
  const gripTex = (bump) => paint(128, 512, (x) => {
    x.fillStyle = bump ? '#808080' : '#20272a'; x.fillRect(0, 0, 128, 512);
    for (let y = 20; y < 500; y += 11) for (let i = 0; i < 128; i += 11) { x.fillStyle = bump ? '#303030' : '#12171a'; x.save(); x.translate(i + ((y / 11) & 1) * 5.5, y); x.rotate(0.785); x.fillRect(-2.6, -2.6, 5.2, 5.2); x.restore(); }
    if (!bump) { x.fillStyle = CORAL; x.fillRect(0, 474, 128, 7); x.fillStyle = CREAM; x.fillRect(0, 486, 128, 4); }
  }, !bump);
  const grip = new THREE.Mesh(lathe([[0.0118, -0.275], [0.0128, -0.27], [0.0135, -0.2], [0.0158, -0.04], [0.0168, 0], [0.0172, 0.008], [0.0155, 0.013], [0.004, 0.0145], [0, 0.0145]], 22), std({ map: gripTex(false), bumpMap: gripTex(true), bumpScale: 1.6, metalness: 0, roughness: 0.86 }));
  { const p = grip.geometry.attributes.position, u = grip.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, (0.0145 - p.getY(i)) / 0.29 > 1 ? 0 : 1 - (0.0145 - p.getY(i)) / 0.29); }
  grip.geometry.attributes.uv.needsUpdate = true;
  const button = new THREE.Mesh(new THREE.CircleGeometry(0.006, 16).rotateX(-Math.PI / 2).translate(0, 0.0148, 0), accent(CORAL));
  swing.add(shaft, grip, button);

  /* --------------------------------------------------------------- heads */
  const faceTex = {}, face = (dark, wedge) => (faceTex[`${dark}${wedge}`] ||= paint(256, 160, (x) => {
    x.fillStyle = dark ? '#3a4145' : '#c9ced1'; x.fillRect(0, 0, 256, 160); for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${dark ? '255,255,255,.05' : '60,70,75,.1'})`; x.fillRect(Math.random() * 256, Math.random() * 160, 2, 1); }
    x.strokeStyle = dark ? '#0d1011' : '#565e63'; x.lineWidth = 3; for (let y = 16; y < 150; y += wedge ? 11 : 13) { x.beginPath(); x.moveTo(wedge ? 6 : 26, y); x.lineTo(wedge ? 250 : 230, y); x.stroke(); }
  }));
  /** Pear-shaped shell. Front is flattened for the face; the crown and sole meet at a tight edge. */
  function woodHead(s) {
    const g = new THREE.Group(), N = 56, W = s.w, D = s.d, F = 0.021, hyb = s.d < 0.06;
    const edge = (a) => { const c = Math.cos(a), q = Math.sin(a); const x = W * Math.sign(c) * Math.abs(c) ** 0.86 * (q > 0 ? 1 - 0.1 * q * q : 1); return [x + (q > 0 ? 0.006 * q : 0), q > 0 ? D * q ** 0.94 : -F * Math.abs(q) ** 0.42 * (1 - 0.1 * c * c)]; };
    const shell = (rings, top) => {
      const P = [], I = []; for (let j = 0; j <= rings; j++) { const r = Math.sin((j / rings) * Math.PI / 2); for (let i = 0; i <= N; i++) { const [ex, ez] = edge((i / N) * Math.PI * 2), k = Math.max(0, 1 - r ** 2.7) ** (top ? 0.55 : 0.75), z = ez * r, back = Math.max(0, z / D);
        P.push(ex * r, (top ? s.h * (1 - back * 0.42) : -s.h * (0.92 - back * 0.5)) * k + back * back * s.h * 0.16, z); } }
      for (let j = 0; j < rings; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; top ? I.push(a, b, d, a, d, c) : I.push(a, d, b, a, c, d); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); return planar(q, 'x', 'z', -W * 1.1, W * 1.1, D * 1.05, -F * 1.6);
    };
    const crown = shell(16, true), art = paint(512, 512, (x) => {
      const base = { carbon: '#121617', teal: '#1d5b62', smoke: '#3c4447' }[s.crown]; x.fillStyle = base; x.fillRect(0, 0, 512, 512);
      if (s.crown === 'carbon') for (let y = 0; y < 512; y += 10) for (let i = 0; i < 512; i += 10) { const k = ((i + y) / 10) & 3; x.fillStyle = k < 2 ? 'rgba(255,255,255,.085)' : 'rgba(0,0,0,.35)'; x.fillRect(i, y, 9, 9); }
      else { const g2 = x.createLinearGradient(0, 0, 0, 512); g2.addColorStop(0, 'rgba(255,255,255,.2)'); g2.addColorStop(1, 'rgba(0,0,0,.4)'); x.fillStyle = g2; x.fillRect(0, 0, 512, 512); }
      // Band of colour behind the face, and an arrow to line up with.
      const f = 512 * (F * 1.6 / (D * 1.05 + F * 1.6)); x.fillStyle = s.crown === 'carbon' ? '#0c0f10' : INK; x.fillRect(0, 0, 512, f + 34); x.fillStyle = s.accent; x.fillRect(0, f + 34, 512, 11); x.fillStyle = CREAM; x.fillRect(0, f + 50, 512, 4);
      x.beginPath(); x.moveTo(256, f + 2); x.lineTo(236, f + 26); x.lineTo(276, f + 26); x.fillStyle = CREAM; x.fill();
      // Two sweeping lines to the tail.
      x.lineWidth = 9; x.strokeStyle = s.accent; for (const q of [-1, 1]) { x.beginPath(); x.moveTo(256 + q * 176, f + 60); x.quadraticCurveTo(256 + q * 150, 350, 256 + q * 34, 470); x.stroke(); }
      if (!hyb) type(x, s.t === '3' ? '3' : 'TP', 54, 256, 372, CREAM);
    });
    const c = new THREE.Mesh(crown, std({ map: art, metalness: 0.12, roughness: 0.17, envMapIntensity: 0.9 })); g.add(c);
    const sole = new THREE.Mesh(shell(10, false), M.dark); g.add(sole);
    // Metal rim between crown and sole
    const rim = []; for (let i = 1; i < N / 2; i++) { const [x, z] = edge((i / N) * 6.28319), b = Math.max(0, z / D); rim.push(new THREE.Vector3(x * 1.004, b * b * s.h * 0.16, z * 1.004)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim), 70, 0.0013, 6), accent(s.accent)));
    // Face plate, set into the front
    const fs = new THREE.Shape(); fs.absellipse(0, 0, W * 0.74, s.h * 0.76, 0, Math.PI * 2); const fg = new THREE.ExtrudeGeometry(fs, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0016, bevelThickness: 0.0016, bevelSegments: 2, curveSegments: 30 }); fg.translate(0, 0, -0.004); planar(fg, 'x', 'y', -W, W, -s.h * 1.2, s.h * 1.2);
    const fm = new THREE.Mesh(fg, std({ map: face(true, false), color: 0xd6dcdf, metalness: 0.7, roughness: 0.42 })); fm.position.set(0, s.h * 0.04, -F + 0.0042); fm.rotation.x = (s.loft * Math.PI) / 180; g.add(fm);
    // Weight at the tail, visible from behind the ball
    const wt = new THREE.Mesh(new THREE.CylinderGeometry(0.0056, 0.0066, 0.005, 22).rotateX(Math.PI / 2), M.chrome); wt.position.set(0.006, s.h * 0.02, D * 0.968); wt.rotation.x = -0.25; const wc = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.006, 6).rotateX(Math.PI / 2), accent(s.accent)); wt.add(wc); g.add(wt);
    // Hosel at the heel
    const y0 = s.h * 0.55; g.position.set(0, 0, 0); g.children.forEach((m) => (m.position.x += W * 0.8)); g.userData = { hosel: y0, face: W * 0.8, back: F + 0.012, floor: s.h * 0.92 };
    return g;
  }
  /** Outline of an iron, heel at the left. hi scales the toe. */
  function ironShape(len, toe, inset = 0) {
    const s = new THREE.Shape(), i = inset, h = 0.026; // heel height
    s.moveTo(0.004 + i, 0.004 + i); s.quadraticCurveTo(0.008 + i, i, 0.018, i * 0.9); s.quadraticCurveTo(len * 0.6, -0.002 + i, len * 0.86, 0.003 + i); s.quadraticCurveTo(len * 1.04 - i, 0.008 + i, len * 1.03 - i, toe * 0.55); s.quadraticCurveTo(len * 1.02 - i, toe - i, len * 0.86, toe - i); s.quadraticCurveTo(len * 0.7, toe - i * 1.1, len * 0.45, toe * 0.76 - i); s.lineTo(0.012 + i, h + 0.004 - i); s.quadraticCurveTo(0.003 + i, h - i, 0.003 + i, 0.018); s.closePath(); return s;
  }
  const solid = (shape, depth, bevel = 0.0014, z = 0) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, z);
  function ironHead(s) {
    const g = new THREE.Group(), head = new THREE.Group(), wedge = s.kind === 'wedge', { len, toe } = s, metal = s.black ? M.black : wedge ? M.copper : M.chrome, dull = s.black ? M.blackDull : wedge ? M.copperDull : M.satin;
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); head.add(m); return m; };
    add(solid(ironShape(len, toe), 0.0042), metal);
    // Scored hitting area on the front
    const fp = ironShape(len, toe, 0.004), fg = planar(new THREE.ShapeGeometry(fp, 14).rotateY(Math.PI).translate(0, 0, 0), 'x', 'y', -len, 0, 0, toe); { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); fg.index.array.reverse(); planar(fg, 'x', 'y', 0, len, 0, toe); fg.computeVertexNormals(); }
    add(fg, std({ map: face(!!s.black, wedge), color: s.black ? 0xffffff : 0xa9b0b4, metalness: 0.95, roughness: 0.55 })).position.z = -0.0017;
    // Rounded sole with some bounce
    const sole = new THREE.CapsuleGeometry(wedge ? 0.0078 : 0.0066, len * 0.72, 5, 16).rotateZ(Math.PI / 2).scale(1, 0.62, 1).translate(len * 0.53, 0.004, wedge ? 0.0068 : 0.0058); add(sole, wedge ? metal : dull);
    if (!wedge) {
      // Cavity back: a raised frame, a deep brushed floor, and a badge with the number
      const rim = ironShape(len, toe, 0.0004); rim.holes.push(new THREE.Path(ironShape(len, toe, 0.0068).getPoints(14).reverse())); add(solid(rim, 0.0062, 0.0011, 0.004), metal);
      add(solid(ironShape(len, toe, 0.006), 0.0006, 0, 0.0044), dull);
      const bw = len * 0.62, badge = new THREE.Mesh(solid(new THREE.Shape([[0, 0.002], [bw, 0], [bw * 1.02, toe * 0.4], [bw * 0.55, toe * 0.4], [0, toe * 0.27]].map(([x, y]) => new THREE.Vector2(x, y))), 0.0016, 0.0006), M.black); badge.position.set(len * 0.26, toe * 0.26, 0.0052); head.add(badge);
      const label = paint(256, 128, (x) => { x.fillStyle = '#14181a'; x.fillRect(0, 0, 256, 128); x.fillStyle = s.accent; x.beginPath(); x.moveTo(0, 0); x.lineTo(78, 0); x.lineTo(48, 128); x.lineTo(0, 128); x.fill(); x.fillStyle = CREAM; x.beginPath(); x.moveTo(88, 0); x.lineTo(97, 0); x.lineTo(67, 128); x.lineTo(58, 128); x.fill(); type(x, s.t, 116, 178, 70, CREAM); });
      const lm = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.92, toe * 0.27), std({ map: label, metalness: 0.1, roughness: 0.3 })); lm.position.set(len * 0.26 + bw * 0.52, toe * 0.41, 0.0077); head.add(lm);
    } else {
      // Muscle back: solid low, thin up top, loft stamped in and filled with paint
      const mus = new THREE.Shape(); mus.moveTo(0.008, 0.004); mus.lineTo(len * 0.95, 0.004); mus.quadraticCurveTo(len * 1.0, toe * 0.14, len * 0.97, toe * 0.27); mus.quadraticCurveTo(len * 0.5, toe * 0.36, 0.01, toe * 0.24); mus.closePath(); add(solid(mus, 0.0058, 0.0026, 0.0034), dull);
      const stamp = paint(256, 128, (x) => { x.clearRect(0, 0, 256, 128); type(x, s.t, 106, 122, 69, 'rgba(0,0,0,.5)'); type(x, s.t, 106, 120, 66, CREAM); x.fillStyle = s.accent; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(216, 34 + i * 31, 10, 0, 7); x.fill(); } });
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.6, len * 0.3), std({ map: stamp, transparent: true, metalness: 0.2, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); sm.position.set(len * 0.62, toe * 0.54, 0.0061); head.add(sm);
      add(new THREE.CapsuleGeometry(0.0011, len * 0.5, 3, 8).rotateZ(Math.PI / 2 - 0.03).translate(len * 0.5, toe * 0.2, 0.0119), accent(s.accent));
    }
    head.rotation.x = (s.loft * Math.PI) / 180 * 0.9; g.add(head); g.userData = { hosel: 0.024, face: len * 0.55, back: 0.022, floor: 0.0025, metal };
    return g;
  }
  function putterHead(s) {
    const g = new THREE.Group(), up = (shape, h, bevel, y) => { const q = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 18 }); q.rotateX(Math.PI / 2); q.translate(0, y + h, 0); return q; };
    // Drawn looking down: x is heel to toe, y runs back from the face.
    const bar = new THREE.Shape(); bar.moveTo(-0.054, 0); bar.lineTo(0.054, 0); bar.quadraticCurveTo(0.059, 0, 0.058, 0.009); bar.lineTo(0.054, 0.02); bar.lineTo(-0.054, 0.02); bar.lineTo(-0.058, 0.009); bar.quadraticCurveTo(-0.059, 0, -0.054, 0); g.add(new THREE.Mesh(up(bar, 0.019, 0.002, 0.003), M.black));
    for (const q of [-1, 1]) { const w = new THREE.Shape(); w.moveTo(q * 0.052, 0.018); w.quadraticCurveTo(q * 0.062, 0.05, q * 0.044, 0.074); w.lineTo(q * 0.03, 0.074); w.quadraticCurveTo(q * 0.04, 0.05, q * 0.026, 0.018); w.closePath(); g.add(new THREE.Mesh(up(w, 0.0125, 0.0018, 0.003), M.satin)); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.002, 20), accent(CORAL)); t.position.set(q * 0.0405, 0.0184, 0.063); g.add(t); }
    const mid = new THREE.Shape(); mid.moveTo(-0.0135, 0.018); mid.lineTo(0.0135, 0.018); mid.lineTo(0.011, 0.066); mid.quadraticCurveTo(0, 0.071, -0.011, 0.066); mid.closePath(); g.add(new THREE.Mesh(up(mid, 0.0145, 0.0018, 0.003), M.black));
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.0034, 0.0008, 0.062), accent(CREAM)); line.position.set(0, 0.0196, 0.0365); g.add(line); const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.0034, 0.0008, 0.016), accent(CREAM)); l2.position.set(0, 0.0243, 0.0095); g.add(l2);
    const ins = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.0145, 0.002), std({ map: face(true, true), color: 0xffa38c, metalness: 0.2, roughness: 0.5 })); ins.position.set(0, 0.0125, -0.0018); g.add(ins);
    g.children.forEach((m) => { m.position.x += 0.036; m.position.z -= 0.011; }); g.userData = { hosel: 0.026, face: 0.036, back: 0.015, floor: 0.001 };
    return g;
  }

  const heads = {};
  const lie = (id) => (id === 'putter' ? 0.3 : 0.46);
  /** Built the first time a club is picked up. */
  function head(id) {
    if (heads[id]) return heads[id];
    const s = SPEC[id], g = s.kind === 'wood' ? woodHead(s) : s.kind === 'putter' ? putterHead(s) : ironHead(s), u = g.userData, h = new THREE.Group(), body = new THREE.Group();
    body.add(g); g.position.y -= u.hosel; body.scale.setScalar(HEAD); body.rotation.z = -lie(id); h.add(body); // soled flat while the shaft leans
    // Neck and ferrule run up the shaft
    const metal = s.kind === 'wood' ? M.dark : u.metal || M.black, long = s.kind === 'wood' ? 0.02 : 0.042;
    h.add(new THREE.Mesh(lathe([[0.0088, s.kind === 'putter' ? -0.008 : -0.022], [0.0108, s.kind === 'putter' ? -0.004 : -0.012], [0.0112, 0.004], [0.0104, long]], 20), metal), new THREE.Mesh(lathe([[0.0106, long], [0.0104, long + 0.004], [0.0082, long + 0.026], [0.0072, long + 0.03]], 20), M.ferrule));
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0107, 0.0108, 0.0032, 20), accent(s.accent === CREAM ? CREAM : s.accent)); ring.position.y = long + 0.004; h.add(ring);
    h.traverse((m) => (m.frustumCulled = false));
    // floor: how far the shaft end sits above the ground when the club is soled.
    return (heads[id] = { group: h, fit: { L: s.L, bx: u.face * HEAD, back: 0.0214 + u.back * HEAD + (s.kind === 'wood' ? 0.13 : s.kind === 'putter' ? 0.012 : 0.05), lift: (u.hosel + u.floor) * HEAD, lie: lie(id), accent: s.accent }, wood: s.kind === 'wood', putter: s.kind === 'putter' });
  }

  /* Soft shadow: the club pressed flat onto the turf, away from the sun. */
  const shade = new THREE.Group(), sm = new THREE.MeshBasicMaterial({ color: 0x0a1c08, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide }); shade.matrixAutoUpdate = false; shade.visible = false;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.008, 1, 6).translate(0, -0.5, 0), sm), puck = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), sm); for (const m of [pole, puck]) { m.frustumCulled = false; m.renderOrder = 2; m.matrixAutoUpdate = false; shade.add(m); }
  const n = new THREE.Vector3(), flat = new THREE.Matrix4(), tmp = new THREE.Matrix4();

  // The display copy: one club held up close for the picture in the club bar. Lives on its own layer, out of sight.
  const rack = new THREE.Group(), pics = {}, cam = new THREE.PerspectiveCamera(20, 1.5, 0.05, 5); rack.position.set(0, -400, 0); cam.layers.set(1);
  const api = {
    root, swing, shade, rack, id: '', fit: null, ids: Object.keys(SPEC), pics,
    set(id) {
      if (heads[api.id]) heads[api.id].group.visible = false;
      const h = head(id); if (!h.group.parent) swing.add(h.group); h.group.position.y = -h.fit.L; h.group.visible = true; api.id = id; api.fit = h.fit;
      shaft.scale.y = h.fit.L; shaft.position.y = -h.fit.L; shaft.material = h.wood ? graphite(h.fit.accent) : steel; button.material = accent(h.fit.accent);
      pole.scale.y = h.fit.L; pole.updateMatrix(); const c = new THREE.Box3().setFromObject(h.group.children[0]);
      const w = SPEC[id], sx = (w.kind === 'wood' ? w.w : 0.045) * HEAD, sz = (w.kind === 'wood' ? w.d * 0.55 : w.kind === 'putter' ? 0.036 : 0.014) * HEAD; void c;
      puck.position.set(Math.cos(h.fit.lie) * h.fit.bx, -h.fit.L - Math.sin(h.fit.lie) * h.fit.bx, w.kind === 'wood' ? sz * 0.6 : w.kind === 'putter' ? sz : 0.01); puck.scale.set(sx, 0.02 * HEAD, sz); puck.rotation.z = -h.fit.lie; puck.updateMatrix();
    },
    /** Lay the shadow on the ground plane through (x, y, z) with slope (gx, gz). */
    cast(on, sun, x, y, z, gx, gz) {
      shade.visible = on; if (!on) return;
      n.set(-gx, 1, -gz).normalize(); const d = -(n.x * x + n.y * y + n.z * z), k = n.dot(sun);
      flat.set(k - sun.x * n.x, -sun.x * n.y, -sun.x * n.z, -sun.x * d, -sun.y * n.x, k - sun.y * n.y, -sun.y * n.z, -sun.y * d, -sun.z * n.x, -sun.z * n.y, k - sun.z * n.z, -sun.z * d, 0, 0, 0, k);
      root.updateMatrixWorld(true); shade.matrix.multiplyMatrices(flat, tmp.copy(swing.matrixWorld)); shade.matrixWorldNeedsUpdate = true;
    },
    /** Photograph a club for the bar. Uses the live canvas for one instant, before the real picture is drawn over it. */
    /** Paint the reflections and join the scene. Safe to call again. */
    ready(scene) {
      if (env) return;
      env = studio(renderer); for (const m of metals) { m.envMap = env; m.needsUpdate = true; }
      scene.add(root, shade);
    },
    picture(id, scene) {
      if (pics[id]) return pics[id];
      api.ready(scene);
      const h = head(id), was = h.group.parent, vis = h.group.visible, W = 324, H = 216, gl = renderer, hold = new THREE.Group(), s = SPEC[id];
      hold.position.copy(rack.position); scene.add(hold); hold.add(h.group); const py = h.group.position.y; h.group.position.y = 0; h.group.visible = true; h.group.traverse((m) => m.layers.enable(1));
      const st = new THREE.Mesh(shaftG, h.wood ? graphite(h.fit.accent) : steel); st.scale.y = h.fit.L; st.layers.enable(1); h.group.add(st);
      hold.rotation.set(0, 0, h.fit.lie); hold.updateMatrixWorld(true);
      const wood = s.kind === 'wood', putt = s.kind === 'putter';
      const c = new THREE.Vector3(h.fit.bx, wood ? 0.004 : putt ? 0 : 0.012, wood ? s.d * 0.45 * HEAD : putt ? 0.045 : 0.01).add(rack.position);
      c.x -= wood ? 0.012 : putt ? 0.004 : 0.016; c.y += wood ? 0.012 : putt ? 0.004 : 0.014;
      const view = wood ? [0.2, 0.62, 0.76] : putt ? [0.25, 0.72, 0.62] : [-0.12, 0.2, 0.97], dist = wood ? 0.66 : putt ? 0.62 : 0.44;
      cam.position.set(...view).normalize().multiplyScalar(dist).add(c); cam.lookAt(c); cam.updateMatrixWorld();
      const pr = gl.getPixelRatio(), vp = gl.getViewport(new THREE.Vector4()), bg = scene.background, fog = scene.fog, col = gl.getClearColor(new THREE.Color()), al = gl.getClearAlpha(), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      gl.setClearColor(CREAM, 1); gl.setViewport(0, 0, W / pr, H / pr); gl.render(scene, cam); cv.getContext('2d').drawImage(gl.domElement, 0, gl.domElement.height - H, W, H, 0, 0, W, H);
      gl.setViewport(vp); gl.setClearColor(col, al); scene.background = bg; scene.fog = fog;
      h.group.remove(st); h.group.position.y = py; h.group.visible = vis; if (was) was.add(h.group); else hold.remove(h.group); scene.remove(hold);
      return (pics[id] = cv);
    },
  };
  api.set('driver');
  return api;
}
