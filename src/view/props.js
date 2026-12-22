import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../sim/dmath.js';
import { PIN_H, CUP } from '../sim/ball.js';

function paint(geo, lo, hi, y0, y1) {
  if (geo.index) geo = geo.toNonIndexed();
  geo.deleteAttribute('uv');
  const p = geo.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(lo), b = new THREE.Color(hi), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    t.copy(a).lerp(b, Math.max(0, Math.min(1, (p.getY(i) - y0) / (y1 - y0))));
    c.set([t.r, t.g, t.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
function puff(r, sy, seed, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail), R = rng(seed), p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!seen.has(k)) seen.set(k, 0.86 + R() * 0.24);
    const s = seen.get(k);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * sy, p.getZ(i) * s);
  }
  return g;
}
const softNormals = (g, cy, amt) => {
  // Bend normals away from the tree's middle so the crown shades as one mass.
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i) - cy, p.getZ(i)).normalize();
    m.set(n.getX(i), n.getY(i), n.getZ(i)).lerp(v, amt).normalize();
    n.setXYZ(i, m.x, m.y, m.z);
  }
  return g;
};

function treeGeo(kind, k) {
  const parts = [];
  const trunk = (r0, r1, h, x = 0, z = 0, tx = 0, tz = 0, y = 0) => {
    const g = new THREE.CylinderGeometry(r1, r0, h, 7, 1);
    g.translate(0, h / 2, 0); g.rotateX(tx); g.rotateZ(tz); g.translate(x, y, z);
    parts.push(paint(g, '#4b3626', '#6b4f36', 0, h));
  };
  const lo = k.canY - k.canH, hi = k.canY + k.canH;
  if (kind === 'pine') {
    trunk(k.trunkR, k.trunkR * 0.6, k.canY);
    for (let i = 0; i < 4; i++) {
      const t = i / 4, r = k.canR * (1.02 - t * 0.72), h = k.canH * 0.86;
      const g = new THREE.ConeGeometry(r, h, 9, 1);
      g.rotateY(i * 0.7); g.translate(0, lo + h / 2 + t * k.canH * 1.55, 0);
      parts.push(softNormals(paint(g, '#1f4a2c', '#3f7a3c', lo, hi), k.canY - k.canH * 0.5, 0.45));
    }
  } else if (kind === 'round') {
    trunk(k.trunkR, k.trunkR * 0.6, k.canY - 1);
    [[0, 0, 0, 0.86], [0.42, -0.22, 0.2, 0.6], [-0.4, -0.12, -0.3, 0.62], [0.05, 0.42, -0.1, 0.62]].forEach(([x, y, z, s], i) => {
      const g = puff(k.canR * s, k.canH / k.canR, 40 + i);
      g.translate(x * k.canR, k.canY + y * k.canH, z * k.canR);
      parts.push(softNormals(paint(g, '#2f5f26', '#74a53c', lo, hi), k.canY - 1, 0.6));
    });
  } else {
    trunk(k.trunkR * 1.35, k.trunkR * 0.8, 5.4);
    trunk(0.6, 0.3, 6, 0, 0, 0.1, 0.85, 4.6); trunk(0.6, 0.3, 6, 0, 0, 0.3, -0.8, 4.4);
    trunk(0.5, 0.26, 6, 0, 0, 0.85, 0.1, 4.7); trunk(0.5, 0.26, 6, 0, 0, -0.8, -0.1, 4.9); trunk(0.6, 0.3, 6, 0, 0, 0, 0.1, 5);
    const R = rng(9);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, q = Math.sqrt((i + 0.4) / 15), y = (1 - q * q) * 0.55 - 0.12 + (R() - 0.5) * 0.3;
      const g = puff(k.canR * (0.36 + R() * 0.08), 0.72, 70 + i);
      g.translate(Math.cos(a) * q * k.canR * 0.68, k.canY + y * k.canH, Math.sin(a) * q * k.canR * 0.68);
      parts.push(softNormals(paint(g, '#345a1d', '#93a93a', lo + 1, hi), k.canY - 2, 0.55));
    }
  }
  parts.forEach((g) => g.attributes.normal || g.computeVertexNormals());
  return mergeGeometries(parts);
}

export function buildTrees(course, terrain, uniforms) {
  const group = new THREE.Group(), kinds = course.def.treeKinds;
  const all = course.trees.map((t) => ({ kind: t.kind, x: t.x, z: t.z, s: t.s }));
  // Backdrop woods beyond the boundary: scenery only, no ball can reach them.
  const [bx0, bx1, bd0, bd1] = course.def.bounds, R = rng(77);
  for (let i = 0; i < 300; i++) {
    const side = R(), u = R(), far = 24 + R() * R() * 190;
    let x, d;
    if (side < 0.36) { x = bx0 - far; d = bd0 + u * (bd1 - bd0 + 90); } else if (side < 0.7) { x = bx1 + far; d = bd0 + u * (bd1 - bd0 + 90); } else { x = bx0 - 60 + u * (bx1 - bx0 + 120); d = bd1 + 12 + far; }
    all.push({ kind: R() < 0.7 ? 'pine' : 'round', x, z: -d, s: 1.1 + R() * 0.8 });
  }
  for (const kind of Object.keys(kinds)) {
    const list = all.filter((t) => t.kind === kind);
    if (!list.length) continue;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uT = uniforms.time; s.uniforms.uWind = uniforms.wind;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform vec2 uWind;')
        .replace('#include <project_vertex>', `
        vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.);
        float bend = max(0., transformed.y - 2.) * .006;
        float w = length(uWind);
        wp.xz += uWind * bend * (.55 + .45 * sin(uT * (1.1 + w * .12) + wp.x * .13 + wp.z * .17));
        wp.xyz += normal * sin(uT * 3.1 + wp.x * 1.7 + wp.y * 2.3) * .012 * w * step(2., transformed.y);
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`);
      // Anything leafy that ends up right by the lens dissolves instead of filling the screen.
      s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float nd = length(vViewPosition);
        if (nd < 9.) { float dz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (dz > smoothstep(3.5, 9., nd)) discard; }`);
    };
    const m = new THREE.InstancedMesh(treeGeo(kind, kinds[kind]), mat, list.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((t, i) => {
      o.position.set(t.x, terrain.meshHeight(t.x, t.z) - 0.15, t.z);
      o.rotation.y = (t.x * 12.9898 + t.z * 78.233) % 6.28;
      o.scale.setScalar(t.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      const v = 0.86 + (((t.x * 7.1 + t.z * 3.3) % 1) + 1) % 1 * 0.3;
      m.setColorAt(i, c.setRGB(v * 1.02, v, v * 0.92));
    });
    m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
    group.add(m);
  }
  return group;
}

export function buildPin(uniforms) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, PIN_H, 8), new THREE.MeshLambertMaterial({ color: 0xfff6e0, emissive: 0x55503f }));
  pole.position.y = PIN_H / 2;
  const fg = new THREE.PlaneGeometry(0.72, 0.46, 12, 5);
  fg.translate(0.36, 0, 0);
  const fm = new THREE.MeshLambertMaterial({ color: 0xf0482c, side: THREE.DoubleSide, emissive: 0x7a1c0c });
  fm.onBeforeCompile = (s) => {
    s.uniforms.uT = uniforms.time; s.uniforms.uWind = uniforms.wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform vec2 uWind;')
      .replace('#include <begin_vertex>', `vec3 transformed = position; float w = length(uWind), k = position.x / .72;
        transformed.y -= k * k * .34 * (1. - smoothstep(.5, 5., w));
        transformed.z += sin(position.x * 9. - uT * (3. + w * 1.7) + position.y * 1.5) * .085 * k * (.4 + min(w, 7.) * .12);
        transformed.x *= 1. - .3 * (1. - smoothstep(.5, 5., w));`);
  };
  const flag = new THREE.Mesh(fg, fm);
  flag.position.y = PIN_H - 0.25;
  const top = new THREE.Group();
  top.add(pole, flag);
  g.add(top);
  // The cup: a real recess, seen through an opening cut in the green.
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(CUP, CUP, 0.13, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0x23301f, side: THREE.BackSide }));
  wall.position.y = -0.085;
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(CUP * 0.975, CUP * 0.975, 0.014, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0xf7f3e6, side: THREE.BackSide }));
  lip.position.y = -0.012;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(CUP, 24), new THREE.MeshBasicMaterial({ color: 0x0f170e }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.145;
  const hg = new THREE.RingGeometry(1, 1.16, 40); hg.rotateX(-Math.PI / 2);
  const halo = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: 0xfffaf0, transparent: true, depthWrite: false }));
  halo.position.y = 0.008; halo.renderOrder = 3;
  g.add(wall, lip, floor, halo);
  return { group: g, top, flag, halo };
}

/** A club with no golfer: it draws back with your thumb and swings on your tap. */
export function buildClub() {
  const root = new THREE.Group(), swing = new THREE.Group();
  root.add(swing);
  const steel = new THREE.MeshLambertMaterial({ color: 0xdfe6e8, emissive: 0x3a4448 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x17352b, emissive: 0x07120e });
  const coral = new THREE.MeshLambertMaterial({ color: 0xf0583a, emissive: 0x501708 });
  const bronze = new THREE.MeshLambertMaterial({ color: 0xc58a45, emissive: 0x3a2410 });
  const teal = new THREE.MeshLambertMaterial({ color: 0x2f7f86, emissive: 0x0c2a2d });
  const gold = new THREE.MeshLambertMaterial({ color: 0xf2b632, emissive: 0x4a3508 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.006, 1, 8), steel);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0115, 0.27, 10), dark);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.024, 10), coral);
  grip.position.y = -0.12; band.position.y = -0.264;
  swing.add(shaft, grip, band);
  const heads = {}, fits = {};
  const add = (id, g, L, bx, back, accent) => { g.position.set(0, -L, 0); g.visible = false; heads[id] = g; fits[id] = { L, bx, back, accent }; swing.add(g); };
  // Woods get smaller and change colour from driver to hybrid.
  const wood = (id, r, L, accent) => {
    const g = new THREE.Group(), s = new THREE.SphereGeometry(r, 20, 12); s.scale(1.08, 0.5, 1);
    const crown = new THREE.Mesh(s, dark), stripe = new THREE.Mesh(new THREE.BoxGeometry(r * 0.26, 0.004, r * 1.5), accent), face = new THREE.Mesh(new THREE.BoxGeometry(r * 1.6, r * 0.72, 0.006), accent);
    stripe.position.y = r * 0.5; face.position.z = -r * 0.86; g.add(crown, stripe, face);
    g.children.forEach((c) => (c.position.x += r * 0.55)); add(id, g, L, r * 0.55, r + 0.032, accent);
  };
  wood('driver', 0.068, 1.1, coral); wood('wood', 0.052, 1.05, teal); wood('hybrid', 0.041, 1.0, gold);
  // Irons get shorter, taller and more laid back; wedges turn bronze.
  ['i5', 'i6', 'i7', 'i8', 'i9', 'pw', 'gw', 'sw', 'lw', 'chip'].forEach((id, i) => {
    const w = id === 'chip' ? 0.066 : 0.076 + i * 0.0022, h = id === 'chip' ? 0.04 : 0.05 + i * 0.0045, sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(w * 0.86, -0.004); sh.quadraticCurveTo(w * 1.12, h * 0.5, w * 0.88, h); sh.lineTo(0.006, h * 0.5); sh.closePath();
    const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 });
    eg.rotateX(id === 'chip' ? 0.35 : 0.3 + i * 0.07); eg.translate(-0.004, -0.024, 0);
    const g = new THREE.Group(), mat = i > 4 ? bronze : steel; g.add(new THREE.Mesh(eg, mat));
    const hosel = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.05, 8), mat); hosel.position.y = 0.016; g.add(hosel);
    add(id, g, id === 'chip' ? 0.84 : 0.97 - i * 0.013, 0.036, 0.055, i > 4 ? gold : coral);
  });
  const pt = new THREE.Group(), pb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.036), dark), pl = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.002, 0.036), coral);
  pl.position.y = 0.013; pt.add(pb, pl); pt.children.forEach((c) => (c.position.x += 0.045)); add('putter', pt, 0.9, 0.045, 0.05, coral);
  // A small tag names the club, so neighbouring irons are never confused.
  const tc = document.createElement('canvas'); tc.width = tc.height = 128;
  const tex = new THREE.CanvasTexture(tc); tex.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, depthTest: false }));
  tag.scale.setScalar(0.17); tag.position.y = -0.36; tag.renderOrder = 9; swing.add(tag);
  const drawTag = (text) => {
    const x = tc.getContext('2d'); x.clearRect(0, 0, 128, 128);
    x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fillStyle = '#f6eedb'; x.fill(); x.lineWidth = 8; x.strokeStyle = '#17352b'; x.stroke();
    x.fillStyle = '#17352b'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${text.length > 1 ? 54 : 74}px Bric, system-ui, sans-serif`; x.fillText(text, 64, 69); tex.needsUpdate = true;
  };
  const api = {
    root, swing, id: '', fit: fits.driver,
    set(id, text) {
      drawTag(text); tag.visible = id !== 'putter';
      if (heads[api.id]) heads[api.id].visible = false;
      heads[id].visible = true; api.id = id; api.fit = fits[id];
      shaft.scale.y = fits[id].L; shaft.position.y = -fits[id].L / 2; band.material = fits[id].accent;
    },
  };
  api.set('driver', 'D');
  return api;
}
