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
  const L = 1.02;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.005, L, 8), steel);
  shaft.position.y = -L / 2;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0105, 0.27, 10), dark);
  grip.position.y = -0.12;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.018, 10), coral);
  band.position.y = -0.262;
  const heads = {};
  const wood = new THREE.SphereGeometry(0.058, 18, 12);
  wood.scale(1.0, 0.5, 1.0);
  heads.wood = new THREE.Group();
  heads.wood.add(new THREE.Mesh(wood, dark));
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.044, 0.006), coral); face.position.set(0, 0.004, -0.05); heads.wood.add(face);
  heads.wood.position.set(0.035, -L - 0.004, 0);
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.078, -0.004); sh.quadraticCurveTo(0.092, 0.03, 0.074, 0.056); sh.lineTo(0.006, 0.03); sh.closePath();
  const ig = new THREE.ExtrudeGeometry(sh, { depth: 0.013, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 });
  ig.rotateX(0.35); heads.iron = new THREE.Mesh(ig, steel); heads.iron.position.set(-0.004, -L - 0.03, 0);
  heads.putter = new THREE.Group();
  heads.putter.add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.036), dark));
  const pl = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.002, 0.036), coral); pl.position.y = 0.013; heads.putter.add(pl);
  heads.putter.position.set(0.045, -L - 0.004, 0);
  swing.add(shaft, grip, band, heads.wood, heads.iron, heads.putter);
  return {
    root, swing,
    set(kind) { for (const k in heads) heads[k].visible = k === kind; },
    headX: { wood: 0.035, iron: 0.036, putter: 0.045 }, L,
  };
}
