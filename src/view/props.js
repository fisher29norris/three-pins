import * as THREE from 'three';
import { PIN_H, CUP } from '../sim/ball.js';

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
  const halo = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: 0xfffaf0, toneMapped: false, transparent: true, depthWrite: false }));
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
    g.children.forEach((c) => (c.position.x += r * 0.55)); add(id, g, L, r * 0.55, r + 0.21, accent);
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
    add(id, g, id === 'chip' ? 0.84 : 0.97 - i * 0.013, 0.036, 0.1, i > 4 ? gold : coral);
  });
  const pt = new THREE.Group(), pb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.036), dark), pl = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.002, 0.036), coral);
  pl.position.y = 0.013; pt.add(pb, pl); pt.children.forEach((c) => (c.position.x += 0.045)); add('putter', pt, 0.9, 0.045, 0.05, coral);
  // A small tag names the club, so neighbouring irons are never confused.
  const tc = document.createElement('canvas'); tc.width = tc.height = 128;
  const tex = new THREE.CanvasTexture(tc); tex.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, depthTest: false, toneMapped: false }));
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
