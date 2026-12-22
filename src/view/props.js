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
